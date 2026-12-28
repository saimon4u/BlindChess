/* Blindfold — trainer engine: sessions, clocks, drills, board rendering. */
(function (global) {
  'use strict';

  const UI = global.BFUI;
  const C = UI.C, S = UI.S, state = UI.state;
  const { MODES, MODE_ORDER, icon, esc, formatPct, randInt, Sound } = UI;

  const TYPING_MODES = ['name', 'track', 'memory'];
  const BOARD_REQUIRED = ['find', 'name', 'moves'];
  const TIME_VALUES = [60, 180, 300, 600];
  const PIECE_OPTIONS_MOVES = [
    ['any', 'Any piece'], ['n', 'Knight'], ['b', 'Bishop'], ['r', 'Rook'], ['q', 'Queen'], ['k', 'King'], ['p', 'Pawn']
  ];
  const PIECE_OPTIONS_TRACK = [
    ['any', 'Any piece'], ['n', 'Knight'], ['b', 'Bishop'], ['r', 'Rook'], ['q', 'Queen']
  ];

  let session = null;
  let currentMode = null;
  const ui = { timeInvalid: false, boardCursor: 'a1' };

  const $ = UI.$;
  const has = (arr, v) => arr.indexOf(v) !== -1;
  function prefersReduced() {
    return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function scrollToStage() {
    const el = $('#stageCard');
    if (!el) { global.scrollTo(0, 0); return; }
    const header = $('#siteHeader');
    const offset = (header ? header.offsetHeight : 64) + 12;
    const top = Math.max(0, el.getBoundingClientRect().top + global.scrollY - offset);
    try { global.scrollTo({ top, behavior: prefersReduced() ? 'auto' : 'smooth' }); } catch (e) { global.scrollTo(0, top); }
  }

  // ---- Small shared helpers -----------------------------------------------
  function pad2(n) { return String(n).padStart(2, '0'); }
  function formatClock(total) {
    const s = Math.max(0, Math.floor(total));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return h > 0 ? `${h}:${pad2(m)}:${pad2(sec)}` : `${pad2(m)}:${pad2(sec)}`;
  }
  function coordinateFromTyped(raw) {
    const s = String(raw || '').toLowerCase();
    if (/^[a-h][1-8]$/.test(s)) return s;
    if (/^[1-8][a-h]$/.test(s)) return s[1] + s[0];
    return null;
  }
  function sanitizeTyped(raw) {
    return String(raw || '').toLowerCase().replace(/[^a-h1-8]/g, '').slice(0, 2);
  }
  function pctOf(correct, attempts) { return attempts ? Math.round((correct / attempts) * 1000) / 10 : 0; }
  function getPref(mode) { return state.prefs[mode]; }
  function isTypingMode(mode) { return has(TYPING_MODES, mode); }
  function nicerList(items) {
    if (!items.length) return '';
    if (items.length === 1) return items[0];
    if (items.length === 2) return `${items[0]} and ${items[1]}`;
    return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
  }
  function plural(n, one, many) { return `${n} ${n === 1 ? one : (many || one + 's')}`; }

  function fbBanner(correct, title, sub) {
    return `<div class="feedback-banner${correct ? '' : ' is-wrong'}" role="status">` +
      `<span class="fb-icon">${icon(correct ? 'check' : 'x')}</span>` +
      `<div class="fb-body"><strong>${title}</strong>${sub ? `<span>${sub}</span>` : ''}</div></div>`;
  }

  // ---- Feedback auto-advance timer (pause-aware) --------------------------
  function stopNextTimer() {
    if (!session) return;
    if (session.nextTimer) { clearTimeout(session.nextTimer); session.nextTimer = null; }
    session.nextRemaining = null;
  }
  function scheduleNext(delay) {
    const s = session;
    if (!s) return;
    stopNextTimer();
    s.nextRemaining = delay;
    s.nextAt = performance.now() + delay;
    s.nextTimer = global.setTimeout(() => {
      if (!session) return;
      session.nextTimer = null;
      session.nextRemaining = null;
      if (session.phase === 'active') beginRound();
    }, delay);
  }
  function pauseNextTimer() {
    const s = session;
    if (s && s.nextTimer) {
      s.nextRemaining = Math.max(0, s.nextAt - performance.now());
      clearTimeout(s.nextTimer);
      s.nextTimer = null;
    }
  }
  function resumeNextTimer() {
    const s = session;
    if (s && s.nextRemaining !== null && s.nextRemaining !== undefined && !s.nextTimer) {
      scheduleNext(s.nextRemaining);
    }
  }
  function clearFlashTimer() {
    if (session && session.flashTimer) { clearTimeout(session.flashTimer); session.flashTimer = null; }
  }

  // ---- Clock & main tick ---------------------------------------------------
  function stopTick() {
    if (session && session.tickHandle) { clearInterval(session.tickHandle); session.tickHandle = null; }
  }
  function startTick() {
    stopTick();
    session.lastTs = performance.now();
    session.tickHandle = setInterval(tick, 100);
    updateClock(true);
  }
  function tick() {
    const s = session;
    if (!s) return;
    const now = performance.now();
    let dt = (now - s.lastTs) / 1000;
    s.lastTs = now;
    if (s.phase !== 'active') return;
    if (dt < 0) dt = 0;
    if (dt > 2) dt = 2;
    s.elapsed += dt;
    if (s.time.type === 'timed') s.remaining = Math.max(0, s.remaining - dt);
    if (s.mode === 'memory' && s.round && s.round.state === 'study') {
      s.round.studyRemaining -= dt;
      updateStudyChip();
      if (s.round.studyRemaining <= 0) {
        s.round.studyRemaining = 0;
        memoryToRecall();
        return;
      }
    }
    updateClock();
    if (s.time.type === 'timed' && s.remaining <= 0) finishSession('time');
  }
  function updateClock(force) {
    const s = session;
    if (!s) return;
    const timed = s.time.type === 'timed';
    const whole = timed ? Math.ceil(Math.max(0, s.remaining)) : Math.floor(s.elapsed);
    const text = formatClock(whole);
    const low = timed && s.remaining <= 10.5 && (s.phase === 'active' || s.phase === 'paused');
    if (force || s._clockText !== text) {
      s._clockText = text;
      const chip = $('#timerChipText'), hud = $('#hudTime');
      if (chip) chip.textContent = text;
      if (hud) hud.textContent = text;
    }
    const chipBox = $('#timerChip'), hudTime = $('#hudTime'), bar = $('#hudBar');
    if (chipBox) chipBox.classList.toggle('is-low', low);
    if (hudTime) hudTime.classList.toggle('is-low', low);
    if (bar) {
      bar.classList.toggle('is-low', low);
      if (timed) {
        const fill = $('#hudBarFill');
        if (fill) fill.style.width = `${Math.max(0, Math.min(100, (s.remaining / s.time.seconds) * 100))}%`;
      }
    }
  }
  function updateStudyChip() {
    const rd = session && session.round;
    if (!rd || rd.state !== 'study') return;
    const txt = $('#studyChipText'), chip = $('#studyChip');
    const secs = Math.max(0, Math.ceil(rd.studyRemaining));
    if (txt) txt.textContent = secs > 0 ? `${secs}s` : '0s';
    if (chip) chip.classList.toggle('is-low', secs <= 3);
  }

  function updateHUD() {
    const s = session;
    if (!s) return;
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('hudAttempts', s.attempts);
    set('hudCorrect', s.correct);
    set('hudAccuracy', s.attempts ? formatPct(pctOf(s.correct, s.attempts)) : '—');
    set('hudStreak', s.streak);
    set('hudBest', s.bestStreak);
    if (s.mode === 'moves') set('hudClean', s.clean || 0);
    const paused = s.phase === 'paused';
    const hudPause = $('#hudPauseBtn');
    if (hudPause) hudPause.innerHTML = paused ? `${icon('play')} Resume` : `${icon('pause')} Pause`;
    const topPause = $('#topPauseBtn');
    if (topPause) {
      topPause.innerHTML = icon(paused ? 'play' : 'pause');
      topPause.setAttribute('aria-label', paused ? 'Resume session' : 'Pause session');
      topPause.title = paused ? 'Resume (P)' : 'Pause (P)';
    }
    const chip = $('#timerChip');
    if (chip && paused) chip.classList.remove('is-low');
  }

  /** Update attempts/correct/streak and play the matching tone. */
  function applyResult(correct) {
    const s = session;
    s.attempts++;
    if (correct) {
      s.correct++;
      s.streak++;
      if (s.streak > s.bestStreak) s.bestStreak = s.streak;
    } else {
      s.streak = 0;
    }
    Sound.play(correct ? 'correct' : 'wrong');
    updateHUD();
    return correct;
  }

  // ---- Board, display bar and covers --------------------------------------
  function boardShown() {
    const s = session;
    if (!s) return !!state.settings.boardVisible;
    if (s.mode === 'memory') {
      const st = s.round && s.round.state;
      return st === 'study' || st === 'feedback';
    }
    return !!state.settings.boardVisible;
  }

  function displayBarHTML() {
    const s = session;
    const shown = boardShown();
    const coords = !!state.settings.coordsVisible;
    const flipped = !!state.settings.flipped;
    const locked = s.mode === 'memory';
    const boardTitle = locked
      ? 'Position Memory controls the board: visible while studying, covered while recalling'
      : (shown ? 'Hide the board — it turns plain white' : 'Show the board');
    return `<div class="display-bar"><div class="display-toggles" role="group" aria-label="Board display">
      <button type="button" class="disp-btn" data-action="toggle-board" aria-pressed="${shown}"${locked ? ' disabled' : ''} title="${boardTitle}">${icon(shown ? 'eye' : 'eye-off')}<span>${shown ? 'Board on' : 'Board hidden'}</span></button>
      <button type="button" class="disp-btn" data-action="toggle-coords" aria-pressed="${coords}" title="Show or hide the file and rank labels">${icon('hash')}<span>${coords ? 'Coords on' : 'Coords off'}</span></button>
      <button type="button" class="disp-btn" data-action="toggle-flip" aria-pressed="${flipped}" title="Flip between White's and Black's view of the board">${icon('flip')}<span>${flipped ? 'Black view' : 'White view'}</span></button>
    </div></div>`;
  }

  /** Everything that should be drawn on the board for the current round. */
  function boardModel() {
    const s = session, m = s.mode, rd = s.round || {};
    const pieces = {}, highlights = {}, marks = {}, tags = {};
    let clickable = false;
    if (m === 'find') {
      clickable = rd.state === 'answering';
      if (rd.state === 'feedback') {
        highlights[rd.target] = 'correct';
        if (rd.chosen && rd.chosen !== rd.target) highlights[rd.chosen] = 'wrong';
      }
    } else if (m === 'name') {
      if (rd.target) highlights[rd.target] = rd.state === 'feedback' ? 'correct' : 'target';
    } else if (m === 'moves') {
      clickable = rd.state === 'answering';
      if (rd.from) { pieces[rd.from] = { color: 'w', type: rd.type }; tags[rd.from] = 'START'; }
      const found = rd.found || new Set();
      if (rd.state === 'answering') {
        found.forEach(sq => { highlights[sq] = 'correct'; marks[sq] = { kind: 'dot' }; });
        if (rd.flashSq) highlights[rd.flashSq] = 'flash-wrong';
      } else {
        (rd.targets || []).forEach(sq => {
          if (rd.skipped) { highlights[sq] = 'target'; marks[sq] = { kind: 'dot', missed: true }; }
          else if (found.has(sq)) { highlights[sq] = 'correct'; marks[sq] = { kind: 'dot' }; }
          else { highlights[sq] = 'soft'; marks[sq] = { kind: 'dot', missed: true }; }
        });
      }
    } else if (m === 'track') {
      const seq = rd.seq;
      if (seq) {
        tags[seq.start] = 'START';
        if (rd.state === 'answering') {
          pieces[seq.start] = { color: 'w', type: seq.piece };
        } else {
          const final = seq.final;
          if (rd.value && rd.value !== final) highlights[rd.value] = 'wrong';
          highlights[final] = rd.value === final ? 'correct' : 'target';
          pieces[final] = { color: 'w', type: seq.piece };
          seq.path.forEach((st, i) => {
            marks[st.to] = { kind: 'step', label: String(i + 1), final: i === seq.path.length - 1 };
          });
        }
      }
    } else if (m === 'memory') {
      (rd.pieces || []).forEach(p => { pieces[p.square] = { color: p.color, type: p.type }; });
      if (rd.state === 'feedback' && rd.target) highlights[rd.target.square] = 'correct';
    }
    return { pieces, highlights, marks, tags, clickable };
  }

  function boardZoneInner() {
    const s = session;
    const flipped = !!state.settings.flipped;
    const coords = !!state.settings.coordsVisible;
    const model = boardModel();
    const clickable = model.clickable && boardShown();
    const cursor = ui.boardCursor;
    let rows = '';
    for (let row = 0; row < 8; row++) {
      let cells = '';
      for (let col = 0; col < 8; col++) {
        const r = flipped ? row : 7 - row;
        const f = flipped ? 7 - col : col;
        const sq = C.FILES[f] + C.RANKS[r];
        const piece = model.pieces[sq];
        const hl = model.highlights[sq];
        const mark = model.marks[sq];
        const tag = model.tags[sq];
        const cls = ['sq', C.isLight(sq) ? 'light' : 'dark'];
        if (piece) cls.push('has-piece');
        if (hl) cls.push('is-' + hl);
        cls.push(clickable ? 'can-click' : 'is-static');
        let label = C.squareAria(sq);
        if (piece) label += ', ' + C.pieceLabel(piece.type, piece.color);
        if (mark && mark.kind === 'step') label += `, move ${mark.label}`;
        if (hl === 'target' || hl === 'correct') label += ', highlighted';
        let inner = '';
        if (piece) inner += `<img class="piece" src="assets/pieces/${piece.color}${C.PIECE_LETTERS[piece.type]}.svg" alt="" draggable="false">`;
        if (mark && mark.kind === 'dot') inner += `<span class="sq-mark dot${mark.missed ? ' is-missed' : ''}"></span>`;
        if (mark && mark.kind === 'step') inner += `<span class="sq-mark step${mark.final ? ' is-final' : ''}">${esc(mark.label)}</span>`;
        if (tag) inner += `<span class="sq-mark start-tag">${esc(tag)}</span>`;
        if (clickable) {
          cells += `<button type="button" class="${cls.join(' ')}" role="gridcell" data-action="square" data-square="${sq}" tabindex="${sq === cursor ? '0' : '-1'}" aria-label="${esc(label)}">${inner}</button>`;
        } else {
          cells += `<div class="${cls.join(' ')}" role="gridcell" data-square="${sq}" aria-label="${esc(label)}">${inner}</div>`;
        }
      }
      rows += `<div class="board-row" role="row">${cells}</div>`;
    }
    const ranks = [], files = [];
    for (let i = 0; i < 8; i++) ranks.push(`<span>${flipped ? i + 1 : 8 - i}</span>`);
    for (let i = 0; i < 8; i++) files.push(`<span>${flipped ? C.FILES[7 - i] : C.FILES[i]}</span>`);
    let cover = '';
    if (!boardShown()) {
      cover = s.mode === 'memory'
        ? `<div class="board-cover is-locked"><div class="cover-icon">${icon('layers')}</div><strong>Board hidden</strong><span>Hold the position in your mind and answer from memory.</span></div>`
        : `<div class="board-cover"><div class="cover-icon">${icon('eye-off')}</div><strong>Board hidden</strong><span>Follow the moves in your head — reveal the board whenever you want.</span><button class="btn btn-primary btn-sm cover-reveal" type="button" data-action="toggle-board">${icon('eye')} Reveal board</button></div>`;
    }
    return `<div class="board-shell${coords ? '' : ' no-coords'}">
        <div class="board-ranks" aria-hidden="true">${ranks.join('')}</div>
        <div class="board-grid" role="grid" aria-label="Chess board"${boardShown() ? '' : ' aria-hidden="true"'}>${rows}</div>
        <div class="board-files" aria-hidden="true">${files.join('')}</div>
      </div>${cover}`;
  }

  function boardSlotHTML() {
    return `${displayBarHTML()}<div class="board-zone" id="boardZone">${boardZoneInner()}</div>`;
  }
  function updateBoardSlot() {
    const slot = $('#boardSlot');
    if (slot && session) slot.innerHTML = boardSlotHTML();
  }
  function updateBoardZone() {
    const zone = $('#boardZone');
    if (zone && session) zone.innerHTML = boardZoneInner();
  }

  function toggleBoard() {
    if (!session || (session.phase !== 'active' && session.phase !== 'paused')) {
      S.updateSettings({ boardVisible: !state.settings.boardVisible });
      return;
    }
    if (session.mode === 'memory' || !has(['find', 'name', 'moves', 'track'], session.mode)) return;
    const next = !state.settings.boardVisible;
    S.updateSettings({ boardVisible: next });
    if (!next && BOARD_REQUIRED.includes(session.mode) && session.phase === 'active') pauseSession('board');
    updateBoardSlot();
    updateOverlay();
  }
  function toggleCoords() {
    S.updateSettings({ coordsVisible: !state.settings.coordsVisible });
    if (session && (session.phase === 'active' || session.phase === 'paused')) updateBoardSlot();
  }
  function toggleFlip() {
    S.updateSettings({ flipped: !state.settings.flipped });
    if (session && (session.phase === 'active' || session.phase === 'paused')) updateBoardSlot();
  }

  // ---- Pause overlay --------------------------------------------------------
  function updateOverlay() {
    const ov = $('#stageOverlay');
    if (!ov || !session) return;
    if (session.phase !== 'paused') { ov.hidden = true; ov.innerHTML = ''; return; }
    const boardReason = session.pauseReason === 'board';
    ov.hidden = false;
    ov.innerHTML = `
      <span class="overlay-icon">${icon(boardReason ? 'eye-off' : 'pause')}</span>
      <h2>${boardReason ? 'Board hidden' : 'Paused'}</h2>
      <p>${boardReason ? 'This drill needs the board. Reveal it to keep going — the clock is paused while it is hidden.' : 'The clock is stopped. Take a breath — your session, answers and streak are waiting.'}</p>
      <div class="overlay-actions">
        <button class="btn btn-primary btn-lg" type="button" data-action="resume-session">${icon('play')} ${boardReason ? 'Show board &amp; resume' : 'Resume session'}</button>
        <button class="btn btn-secondary btn-lg" type="button" data-action="request-end">${icon('stop')} End session</button>
      </div>`;
    if (session._focusOverlay) {
      session._focusOverlay = false;
      const btn = ov.querySelector('[data-action="resume-session"]');
      if (btn) { try { btn.focus({ preventScroll: true }); } catch (e) {} }
    }
  }
  function pauseSession(reason) {
    const s = session;
    if (!s || s.phase !== 'active') return;
    s.phase = 'paused';
    s.pauseReason = reason || 'user';
    s._focusOverlay = s.pauseReason !== 'board';
    pauseNextTimer();
    const active = document.activeElement;
    if (active && active.blur && active !== document.body) { try { active.blur(); } catch (e) {} }
    updateOverlay();
    updateHUD();
    updateClock(true);
  }
  function focusAnswer() {
    const s = session;
    if (!s || !isTypingMode(s.mode) || !s.round) return;
    if (s.mode === 'memory' && s.round.state === 'study') return;
    const input = $('#answerInput');
    if (input && !input.readOnly) { try { input.focus({ preventScroll: true }); } catch (e) {} }
  }

  /** On narrow screens the keyboard pushes the board out of view; bring the feedback banner back. */
  function scrollFeedbackIntoView() {
    const s = session;
    if (!s || s.phase !== 'active') return;
    const small = global.matchMedia && global.matchMedia('(max-width: 900px)').matches;
    if (!small) return;
    const qa = $('#quizArea');
    if (!qa) return;
    const top = Math.max(0, qa.getBoundingClientRect().top + global.scrollY - 76);
    try { global.scrollTo({ top, behavior: 'smooth' }); } catch (e) { global.scrollTo(0, top); }
  }
  function resumeSession() {
    const s = session;
    if (!s || s.phase !== 'paused') return;
    if (s.pauseReason === 'board' && BOARD_REQUIRED.includes(s.mode)) S.updateSettings({ boardVisible: true });
    s.phase = 'active';
    s.pauseReason = null;
    s.lastTs = performance.now();
    updateOverlay();
    updateBoardSlot();
    updateHUD();
    updateClock(true);
    resumeNextTimer();
    focusAnswer();
  }

  // ---- Intro + setup --------------------------------------------------------
  function setupOptionsHTML(mode) {
    const p = getPref(mode);
    const optButtons = (key, opts, label, cls) => `<div class="seg${cls ? ' ' + cls : ''}" role="group" aria-label="${esc(label)}">` +
      opts.map(([v, l]) => `<button type="button" data-action="set-opt" data-key="${key}" data-value="${v}" class="${String(p[key]) === String(v) ? 'is-active' : ''}">${esc(l)}</button>`).join('') + '</div>';
    if (mode === 'moves') {
      return `<div class="setup-group">
          <div class="group-label">Piece</div>
          ${optButtons('piece', PIECE_OPTIONS_MOVES, 'Piece', 'seg-wrap')}
        </div>
        <div class="setup-group">
          <div class="group-label">Placement</div>
          ${optButtons('placement', [['random', 'Random'], ['manual', 'I place it']], 'Placement', 'seg-2')}
          <p class="group-hint">Random drops the piece anywhere. “I place it” lets you choose the square on the board each round.</p>
        </div>`;
    }
    if (mode === 'track') {
      return `<div class="setup-group">
          <div class="group-label">Piece</div>
          ${optButtons('piece', PIECE_OPTIONS_TRACK, 'Piece', 'seg-wrap')}
        </div>
        <div class="setup-group">
          <div class="group-label">Route length <small>how many moves</small></div>
          ${optButtons('length', [['short', 'Short'], ['medium', 'Medium'], ['long', 'Long']], 'Route length', 'seg-3')}
          <p class="group-hint">Short = 2–3 moves · Medium = 3–5 moves · Long = 5–7 moves.</p>
        </div>`;
    }
    if (mode === 'memory') {
      return `<div class="setup-group">
          <div class="group-label">Pieces on the board</div>
          ${optButtons('pieces', [[4, '4 pieces'], [6, '6 pieces'], [8, '8 pieces']], 'Number of pieces', 'seg-3')}
        </div>
        <div class="setup-group">
          <div class="group-label">Study time</div>
          ${optButtons('study', [[5, '5 sec'], [8, '8 sec'], [12, '12 sec']], 'Study time', 'seg-3')}
          <p class="group-hint">You can always press “I’m ready” before the countdown ends.</p>
        </div>`;
    }
    const hints = {
      color: 'No extra settings. You only need the board in your head.',
      find: 'No extra settings. The display bar above the board lets you hide coordinates and flip sides once you start.',
      name: 'No extra settings. The answer box accepts coordinates like e4 or 4e.',
      diagonals: 'No extra settings. You only need the board in your head.'
    };
    return `<div class="setup-group"><div class="group-label">No extra settings</div><p class="group-hint">${hints[mode] || ''}</p></div>`;
  }

  function renderIntro() {
    const mode = currentMode, m = MODES[mode];
    const idx = MODE_ORDER.indexOf(mode) + 1;
    const secs = Math.max(0, Math.round(Number(getPref(mode).time.seconds) || 0));
    const setupHTML = `
      <aside class="side-card setup-card" aria-label="Session setup">
        <div class="side-heading">
          <span class="eyebrow">Set up your session</span>
          <h2>Choose your clock</h2>
          <p>Pick a preset, go untimed or enter any time you like. Your choices are remembered next time.</p>
        </div>
        <div class="setup-group">
          <div class="group-label">Time control <small id="timeKind"></small></div>
          <div class="seg seg-wrap" role="group" aria-label="Time control">
            ${UI.TIME_PRESETS.map(p => `<button type="button" data-action="set-time" data-value="${p.value}">${p.label}</button>`).join('')}
          </div>
          <div class="time-custom">
            <label>Min <input id="timeMin" type="number" inputmode="numeric" min="0" max="60" step="1" value="${Math.floor(secs / 60)}" aria-label="Custom minutes"></label>
            <label>Sec <input id="timeSec" type="number" inputmode="numeric" min="0" max="59" step="1" value="${secs % 60}" aria-label="Custom seconds"></label>
            <span class="custom-total" id="customTotal" aria-live="polite"></span>
          </div>
          <p class="field-error" id="timeError" role="alert" hidden></p>
        </div>
        ${setupOptionsHTML(mode)}
        <button class="btn btn-primary btn-lg btn-block setup-start" type="button" data-action="start-session" id="startBtn">${icon('play')} Start session</button>
        <p class="setup-note">${icon('shield')}<span>Answered questions are saved when you finish or leave. Pause any time, or end early and keep your progress so far.</span></p>
      </aside>`;
    $('#app').innerHTML = `<div class="session-page view-enter">
      <nav class="session-crumb" aria-label="Breadcrumb">
        <a class="back-link" href="#/train">${icon('arrow-left')} All drills</a>
        <span class="crumb-sep">/</span><span class="crumb-current">${esc(m.name)}</span>
      </nav>
      <div class="session-layout" id="sessionLayout">
        <section class="stage-card" id="stageCard" aria-label="${esc(m.name)} introduction">
          <div class="intro-grid">
            <div class="intro-copy">
              <div class="intro-badge-row">${UI.modeIcon(mode, 'mode-icon-sm')}<span class="intro-step-label">Drill ${pad2(idx)} · ${esc(m.category)} · ${esc(m.level)}</span></div>
              <h1 class="intro-title">${esc(m.name)}</h1>
              <p class="intro-lead">${esc(m.lead)}</p>
              <ol class="how-list">${m.how.map((h, i) => `<li><span class="how-num">${i + 1}</span><span>${h}</span></li>`).join('')}</ol>
              <div class="intro-tip">${icon('bulb')}<span>${m.tip}</span></div>
              <div class="intro-keys">${m.keys.map(k => `<span>${k.keys.map(x => `<kbd>${esc(x)}</kbd>`).join(' ')} ${esc(k.label)}</span>`).join('')}</div>
            </div>
            <div class="intro-preview">${UI.modePreview(mode)}</div>
          </div>
        </section>
        <div class="side-col" id="sideCol">${setupHTML}</div>
      </div>
    </div>`;
    document.title = `${m.name} — Blindfold`;
    ui.timeInvalid = false;
    syncSetupUI();
  }

  function syncSetupUI() {
    if (!currentMode || session) return;
    const p = getPref(currentMode), t = p.time;
    const activeEl = document.activeElement;
    document.querySelectorAll('#sideCol [data-action="set-time"]').forEach(b => {
      const v = b.dataset.value;
      const on = v === 'untimed' ? t.type === 'untimed' : (t.type === 'timed' && Number(t.seconds) === Number(v));
      b.classList.toggle('is-active', on);
    });
    document.querySelectorAll('#sideCol [data-action="set-opt"]').forEach(b => {
      b.classList.toggle('is-active', String(p[b.dataset.key]) === b.dataset.value);
    });
    const minEl = $('#timeMin'), secEl = $('#timeSec');
    if (minEl && secEl && activeEl !== minEl && activeEl !== secEl) {
      const secs = Math.max(0, Math.round(Number(t.seconds) || 0));
      minEl.value = String(Math.floor(secs / 60));
      secEl.value = String(secs % 60);
    }
    let secs = Math.max(0, Math.round(Number(t.seconds) || 0));
    if (minEl && secEl && (activeEl === minEl || activeEl === secEl)) {
      const m = minEl.value === '' ? 0 : Number(minEl.value), s = secEl.value === '' ? 0 : Number(secEl.value);
      secs = (Number.isFinite(m) ? m : 0) * 60 + (Number.isFinite(s) ? s : 0);
    }
    const total = $('#customTotal');
    if (total) {
      const custom = t.type === 'timed' && !TIME_VALUES.includes(Number(t.seconds));
      total.textContent = ui.timeInvalid ? '—' : (custom ? `Custom · ${formatClock(secs)}` : formatClock(secs));
      total.style.opacity = (t.type === 'untimed' || ui.timeInvalid) ? '0.65' : '';
    }
    const kind = $('#timeKind');
    if (kind) {
      if (ui.timeInvalid) kind.textContent = 'Check the custom time';
      else if (t.type === 'untimed') kind.textContent = 'No clock';
      else if (TIME_VALUES.includes(Number(t.seconds))) kind.textContent = `${formatClock(t.seconds)} on the clock`;
      else kind.textContent = `${formatClock(t.seconds)} custom`;
    }
    const err = $('#timeError');
    if (err) {
      err.hidden = !ui.timeInvalid;
      err.textContent = ui.timeInvalid ? 'Enter a custom time between 10 seconds and 60 minutes (seconds 0–59).' : '';
    }
    const startBtn = $('#startBtn');
    if (startBtn) startBtn.disabled = ui.timeInvalid;
  }

  function handleTimeInput(e) {
    const id = e.target && e.target.id;
    if ((id !== 'timeMin' && id !== 'timeSec') || session || !currentMode) return;
    const minEl = $('#timeMin'), secEl = $('#timeSec');
    if (!minEl || !secEl) return;
    const m = minEl.value === '' ? 0 : Number(minEl.value);
    const s = secEl.value === '' ? 0 : Number(secEl.value);
    const valid = Number.isInteger(m) && Number.isInteger(s) && m >= 0 && s >= 0 && s <= 59 && m <= 60;
    const totalSecs = valid ? m * 60 + s : 0;
    const ok = valid && totalSecs >= 10 && totalSecs <= 3600;
    ui.timeInvalid = !ok;
    if (ok) S.updatePref(currentMode, { time: { type: 'timed', seconds: totalSecs } });
    syncSetupUI();
  }

  function setTimePreset(value) {
    if (!currentMode || session) return;
    const pref = getPref(currentMode);
    if (value === 'untimed') {
      S.updatePref(currentMode, { time: { type: 'untimed', seconds: pref.time.seconds } });
    } else {
      const secs = Number(value);
      if (!TIME_VALUES.includes(secs)) return;
      S.updatePref(currentMode, { time: { type: 'timed', seconds: secs } });
    }
    ui.timeInvalid = false;
    const ae = document.activeElement;
    if (ae && (ae.id === 'timeMin' || ae.id === 'timeSec')) ae.blur();
    syncSetupUI();
  }

  function setOption(key, value) {
    if (!currentMode || session) return;
    const mode = currentMode;
    let val = value;
    if (mode === 'moves') {
      if (key === 'piece' && !has(['any', 'n', 'b', 'r', 'q', 'k', 'p'], value)) return;
      if (key === 'placement' && !has(['random', 'manual'], value)) return;
    } else if (mode === 'track') {
      if (key === 'piece' && !has(['any', 'n', 'b', 'r', 'q'], value)) return;
      if (key === 'length' && !has(['short', 'medium', 'long'], value)) return;
    } else if (mode === 'memory') {
      if (key !== 'pieces' && key !== 'study') return;
      val = Number(value);
    } else return;
    S.updatePref(mode, { [key]: val });
    syncSetupUI();
  }

  // ---- Starting and rendering an active session ---------------------------
  function hudHTML() {
    const s = session, timed = s.time.type === 'timed';
    const control = timed ? formatClock(s.time.seconds) : 'Untimed';
    return `<aside class="side-card hud-card" aria-label="Session statistics">
      <div class="hud-timer">
        <div class="hud-time-label"><span id="hudTimeLabel">${timed ? 'Time left' : 'Elapsed'}</span><span>${esc(control)}</span></div>
        <div class="hud-time" id="hudTime">${formatClock(timed ? s.time.seconds : 0)}</div>
        <div class="hud-bar${timed ? '' : ' is-untimed'}" id="hudBar"><span id="hudBarFill"></span></div>
        <div class="hud-meta">
          <span>Attempted <strong id="hudAttempts">0</strong></span>
          ${s.mode === 'moves'
            ? '<span>Clean rounds <strong id="hudClean">0</strong></span>'
            : `<span>${timed ? 'Timed' : 'Untimed'} drill</span>`}
        </div>
      </div>
      <div class="hud-grid">
        <div class="hud-stat"><span>Correct</span><strong id="hudCorrect">0</strong></div>
        <div class="hud-stat"><span>Accuracy</span><strong id="hudAccuracy">—</strong></div>
        <div class="hud-stat"><span>Streak</span><strong id="hudStreak">0</strong></div>
        <div class="hud-stat"><span>Best streak</span><strong id="hudBest">0</strong></div>
      </div>
      <div class="hud-actions">
        <button class="btn btn-secondary" type="button" data-action="toggle-pause" id="hudPauseBtn">${icon('pause')} Pause</button>
        <button class="btn btn-secondary" type="button" data-action="request-end">${icon('stop')} End</button>
      </div>
      <div class="hud-tip">${icon('bulb')}<span>${MODES[s.mode].sessionTip}</span></div>
      <div class="hud-shortcuts">${shortcutsHTML(s.mode)}<span><kbd>P</kbd> Pause</span></div>
    </aside>`;
  }

  function shortcutsHTML(mode) {
    if (mode === 'color') return '<span><kbd>L</kbd> Light</span><span><kbd>D</kbd> Dark</span>';
    if (mode === 'diagonals') return '<span><kbd>Y</kbd> Yes</span><span><kbd>N</kbd> No</span>';
    if (mode === 'find' || mode === 'moves') return '<span><kbd>↑ ↓ ← →</kbd> Move</span><span><kbd>Enter</kbd> Select</span>';
    if (mode === 'memory') return '<span><kbd>Enter</kbd> Check / ready</span>';
    return '<span><kbd>Enter</kbd> Check</span>';
  }

  function bodySkeleton(mode) {
    if (isTypingMode(mode)) {
      return `<div class="quiz-wrap typing-quiz" id="quizWrap">
        <div id="quizArea"></div>
        <div id="boardSlot"></div>
        <div class="response-area" id="responseArea">
          <div class="ready-row" id="memoryReadyRow" hidden>
            <button class="btn btn-primary btn-lg" type="button" data-action="memory-ready">${icon('check')} I’m ready</button>
            <p>Or keep studying — the board hides when the countdown runs out.</p>
          </div>
          <form class="answer-form" id="answerForm" autocomplete="off" novalidate>
            <div class="answer-row">
              <input class="answer-input" id="answerInput" type="text" inputmode="text" maxlength="2" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="Square coordinate" placeholder="e4">
              <button class="btn btn-primary" id="answerSubmit" type="submit">Check</button>
            </div>
            <div class="inline-error" id="answerError" role="alert"></div>
          </form>
        </div>
        <div class="answer-meta">
          <span class="answer-hint" id="answerHint"></span>
          <button class="skip-btn" type="button" data-action="skip-answer" id="skipBtn">${icon('eye-off')} Show answer</button>
          <button class="skip-btn" type="button" data-action="next-round" id="nextBtn" hidden>Next ${icon('arrow-right')}</button>
        </div>
      </div>`;
    }
    if (mode === 'find') return '<div class="quiz-wrap" id="quizWrap"><div id="quizArea"></div><div id="boardSlot"></div></div>';
    if (mode === 'moves') return '<div class="quiz-wrap moves-quiz" id="quizWrap"><div id="quizArea"></div><div id="boardSlot"></div></div>';
    return '<div id="stageBodyInner"></div>';
  }

  function renderActive() {
    const s = session, m = MODES[s.mode], mode = s.mode;
    const initial = formatClock(s.time.type === 'timed' ? s.time.seconds : 0);
    $('#sessionLayout').classList.remove('is-done');
    $('#sessionLayout').innerHTML = `
      <section class="stage-card" id="stageCard" aria-label="${esc(m.name)} session">
        <header class="stage-top" id="stageTop">
          <div class="stage-mode">${UI.modeIcon(mode, 'mode-icon-sm')}<div class="stage-mode-text"><h1>${esc(m.name)}</h1><span>${esc(m.category)}</span></div></div>
          <div class="stage-controls">
            <span class="timer-chip" id="timerChip" title="Time control: ${esc(s.time.type === 'timed' ? formatClock(s.time.seconds) : 'Untimed')}">${icon('clock')}<span id="timerChipText">${initial}</span></span>
            <button class="icon-btn stage-ctl" type="button" id="topPauseBtn" data-action="toggle-pause" aria-label="Pause session" title="Pause (P)">${icon('pause')}</button>
            <button class="icon-btn stage-ctl" type="button" data-action="request-end" aria-label="End session" title="End session">${icon('stop')}</button>
          </div>
        </header>
        <div class="stage-body" id="stageBody">${bodySkeleton(mode)}</div>
        <div class="stage-overlay" id="stageOverlay" hidden></div>
      </section>
      <div class="side-col" id="sideCol">${hudHTML()}</div>`;
    document.title = `${m.name} — Blindfold`;
    if (isTypingMode(mode)) bindTypingForm();
  }

  function startSession() {
    if (session || !currentMode || ui.timeInvalid) return;
    const mode = currentMode;
    const pref = JSON.parse(JSON.stringify(getPref(mode)));
    const secs = Math.max(10, Math.min(3600, Math.round(Number(pref.time.seconds) || 180)));
    const time = { type: pref.time.type === 'untimed' ? 'untimed' : 'timed', seconds: secs };
    if (BOARD_REQUIRED.includes(mode) && !state.settings.boardVisible) {
      S.updateSettings({ boardVisible: true });
      UI.toast('Board revealed — this drill needs it', { icon: 'eye' });
    }
    session = {
      mode, phase: 'active', prefs: pref, time,
      startedAt: Date.now(), elapsed: 0, remaining: time.type === 'timed' ? secs : 0,
      attempts: 0, correct: 0, streak: 0, bestStreak: 0, clean: 0,
      round: null, prevSq: null, prevFrom: null, movesSel: pref.piece || 'any',
      nextTimer: null, nextAt: 0, nextRemaining: null, tickHandle: null, lastTs: 0,
      flashTimer: null, pauseReason: null, _focusOverlay: false, _clockText: ''
    };
    ui.boardCursor = state.settings.flipped ? 'h8' : 'a1';
    renderActive();
    beginRound();
    startTick();
    updateOverlay();
    scrollToStage();
  }

  // ---- Typing form (persistent element across rounds) ----------------------
  function bindTypingForm() {
    const form = $('#answerForm'), input = $('#answerInput');
    if (form) form.addEventListener('submit', onAnswerSubmit);
    if (input) input.addEventListener('input', onAnswerInput);
  }

  function onAnswerInput(e) {
    if (!session || session.phase !== 'active' || !isTypingMode(session.mode)) return;
    const rd = session.round;
    if (!rd || (rd.state !== 'answering' && rd.state !== 'recall')) return;
    const input = e.target;
    const clean = sanitizeTyped(input.value);
    if (input.value !== clean) input.value = clean;
    const err = $('#answerError');
    if (err) err.textContent = '';
    const coord = coordinateFromTyped(clean);
    if (coord) answerTyped(coord);
  }

  function onAnswerSubmit(e) {
    if (e) e.preventDefault();
    if (!session || session.phase !== 'active' || !isTypingMode(session.mode)) return;
    const rd = session.round;
    if (!rd || (rd.state !== 'answering' && rd.state !== 'recall')) return;
    const input = $('#answerInput');
    const coord = coordinateFromTyped(input ? input.value : '');
    if (!coord) {
      const err = $('#answerError');
      if (err) err.textContent = 'Type a square like e4 — file a–h first, then rank 1–8.';
      if (input) {
        input.classList.remove('is-shaking');
        void input.offsetWidth;
        input.classList.add('is-shaking');
        try { input.focus({ preventScroll: true }); } catch (err2) {}
      }
      Sound.play('tap');
      return;
    }
    answerTyped(coord);
  }

  // ---- Round construction ---------------------------------------------------
  function freshSquare() {
    let sq = C.randomSquare(), guard = 0;
    while (sq === session.prevSq && guard++ < 20) sq = C.randomSquare();
    session.prevSq = sq;
    return sq;
  }
  function movesType() {
    const sel = (session && session.movesSel) || 'any';
    return sel === 'any' ? C.pick(['n', 'b', 'r', 'q', 'k', 'p']) : sel;
  }
  function movesStartSquare(type) {
    const pool = C.ALL_SQUARES.filter(x => { const r = Number(x[1]); return r >= 2 && r <= 6; });
    let sq, guard = 0;
    do { sq = type === 'p' ? C.pick(pool) : C.randomSquare(); } while (sq === session.prevFrom && guard++ < 12);
    session.prevFrom = sq;
    return sq;
  }
  function buildMovesRound() {
    const s = session;
    const type = movesType();
    const manual = s.prefs.placement === 'manual';
    const rd = {
      type, placed: !manual, from: null, targets: [], found: new Set(),
      wrongTaps: 0, clean: null, skipped: false, state: 'answering', pawnNote: '', flashSq: null
    };
    if (!manual) {
      rd.from = movesStartSquare(type);
      rd.targets = C.pieceMoves(type, rd.from, 'w');
    }
    return rd;
  }
  function buildRound(mode) {
    const s = session;
    if (mode === 'color') return { sq: freshSquare(), state: 'answering', value: null };
    if (mode === 'diagonals') {
      let q, guard = 0;
      do { q = C.generateDiagonalQuestion(); guard++; } while ((q.a === s.prevSq || q.b === s.prevSq) && guard < 12);
      s.prevSq = q.a;
      return { a: q.a, b: q.b, answer: q.answer, state: 'answering', value: null };
    }
    if (mode === 'find') return { target: freshSquare(), state: 'answering', chosen: null };
    if (mode === 'name') return { target: freshSquare(), state: 'answering', value: '' };
    if (mode === 'moves') return buildMovesRound();
    if (mode === 'track') {
      const len = C.TRACK_LENGTHS[s.prefs.length] || C.TRACK_LENGTHS.medium;
      const steps = randInt(len.min, len.max);
      return { seq: C.generateMoveSequence(s.prefs.piece, steps), state: 'answering', value: '' };
    }
    if (mode === 'memory') {
      const pieces = C.generatePosition(s.prefs.pieces || 6);
      return { pieces, target: C.pick(pieces), state: 'study', studyRemaining: Number(s.prefs.study) || 8, value: '' };
    }
    return {};
  }

  function beginRound() {
    const s = session;
    if (!s || s.phase !== 'active') return;
    stopNextTimer();
    clearFlashTimer();
    s.round = buildRound(s.mode);
    if (isTypingMode(s.mode)) renderTypingRound(); else renderRound();
    updateHUD();
  }

  function handleChoice(value) {
    const s = session;
    if (!s || s.phase !== 'active' || !s.round || s.round.state !== 'answering') return;
    const rd = s.round;
    if (s.mode === 'color') {
      rd.value = value;
      const correct = value === C.squareColor(rd.sq);
      rd.state = 'feedback';
      applyResult(correct);
      renderRound();
      scheduleNext(correct ? 700 : 1900);
    } else if (s.mode === 'diagonals') {
      rd.value = value;
      const correct = (value === 'yes') === rd.answer;
      rd.state = 'feedback';
      applyResult(correct);
      renderRound();
      scheduleNext(correct ? 750 : 2100);
    }
  }

  // ---- Choice drills: Square Color and Diagonal Sense ----------------------
  function renderRound() {
    const s = session;
    if (!s) return;
    if (s.mode === 'color') renderColorRound();
    else if (s.mode === 'diagonals') renderDiagRound();
    else if (s.mode === 'find') renderFindRound();
    else if (s.mode === 'moves') renderMovesRound();
  }

  function colorFormula(sq) {
    const p = C.parseSquare(sq);
    const fn = p.f + 1, rn = p.r + 1, sum = fn + rn;
    return `File ${sq[0]} is ${fn}, rank ${sq[1]} is ${rn}: ${fn} + ${rn} = ${sum} (${sum % 2 ? 'odd' : 'even'}) → ${C.squareColor(sq)}.`;
  }

  function renderColorRound() {
    const s = session, rd = s.round;
    const body = $('#stageBody');
    if (!body) return;
    const fb = rd.state === 'feedback';
    const col = C.squareColor(rd.sq);
    const btn = (value, label, ic, kbd) => {
      let cls = 'choice-btn ' + (value === 'light' ? 'choice-light' : 'choice-dark');
      let mark = '';
      if (fb) {
        if (value === col) { cls += ' is-correct'; mark = `<span class="choice-mark ok">${icon('check')}</span>`; }
        else if (value === rd.value) { cls += ' is-wrong'; mark = `<span class="choice-mark bad">${icon('x')}</span>`; }
        else cls += ' is-dim';
      }
      return `<button type="button" class="${cls}" data-action="answer-choice" data-value="${value}"${fb ? ' disabled' : ''}>${icon(ic)}<span>${label}</span><kbd>${kbd}</kbd>${mark}</button>`;
    };
    const correct = rd.value === col;
    const banner = fb ? fbBanner(correct,
      correct ? `Correct — ${rd.sq} is ${col}.` : `Not quite — ${rd.sq} is ${col}.`,
      `<span class="fb-formula">${colorFormula(rd.sq)}</span>`) : '';
    body.innerHTML = `<div class="quiz-wrap color-quiz" id="quizArea">
      <div class="prompt-block"><span class="question-label">Light or dark?</span><h2 class="prompt-title">What colour is <span class="coord-term">${rd.sq}</span>?</h2></div>
      <div class="coord-hero"><div class="coord-big" aria-hidden="true">${rd.sq}</div></div>
      <div class="choice-row">${btn('light', 'Light', 'sun', 'L')}${btn('dark', 'Dark', 'moon', 'D')}</div>
      ${banner}
    </div>`;
  }

  function countOf(n, word) { return `${n} ${word}${n === 1 ? '' : 's'}`; }
  function diagonalExplanation(a, b) {
    const pa = C.parseSquare(a), pb = C.parseSquare(b);
    const df = Math.abs(pa.f - pb.f), dr = Math.abs(pa.r - pb.r);
    const ca = C.squareColor(a), cb = C.squareColor(b);
    if (C.isDiagonal(a, b)) {
      return `Same diagonal: ${countOf(df, 'file')} and ${countOf(dr, 'rank')} apart, and both squares are ${ca}.`;
    }
    if (ca === cb) {
      return `Both are ${ca} squares, but the gaps differ — ${countOf(df, 'file')} versus ${countOf(dr, 'rank')}. Same colour alone is not enough.`;
    }
    return `${a} is ${ca} and ${b} is ${cb}. A bishop stays on one colour, so no diagonal connects them.`;
  }

  function renderDiagRound() {
    const s = session, rd = s.round;
    const body = $('#stageBody');
    if (!body) return;
    const fb = rd.state === 'feedback';
    const correctVal = rd.answer ? 'yes' : 'no';
    const btn = (value, label, ic, kbd) => {
      let cls = 'choice-btn neutral';
      let mark = '';
      if (fb) {
        if (value === correctVal) { cls += ' is-correct'; mark = `<span class="choice-mark ok">${icon('check')}</span>`; }
        else if (value === rd.value) { cls += ' is-wrong'; mark = `<span class="choice-mark bad">${icon('x')}</span>`; }
        else cls += ' is-dim';
      }
      return `<button type="button" class="${cls}" data-action="answer-choice" data-value="${value}"${fb ? ' disabled' : ''}>${icon(ic)}<span>${label}</span><kbd>${kbd}</kbd>${mark}</button>`;
    };
    const correct = (rd.value === 'yes') === rd.answer;
    const title = rd.answer
      ? (correct ? 'Correct — yes, they share a diagonal.' : 'Not quite — they do share a diagonal.')
      : (correct ? 'Correct — no, they are not on one diagonal.' : 'Not quite — they do not share a diagonal.');
    const banner = fb ? fbBanner(correct, title, diagonalExplanation(rd.a, rd.b)) : '';
    body.innerHTML = `<div class="quiz-wrap diag-quiz" id="quizArea">
      <div class="prompt-block"><span class="question-label">Diagonal sense</span><h2 class="prompt-title">Do these two squares share a diagonal?</h2><p class="prompt-sub">Could a bishop travel from one to the other in a single move on an empty board?</p></div>
      <div class="diag-coords"><span class="diag-tile">${rd.a}</span><span class="diag-and">and</span><span class="diag-tile">${rd.b}</span></div>
      <div class="choice-row diag-choices">${btn('yes', 'Yes', 'check', 'Y')}${btn('no', 'No', 'x', 'N')}</div>
      ${banner}
    </div>`;
  }

  // ---- Find the Square ------------------------------------------------------
  function renderFindRound() {
    const s = session, rd = s.round;
    const qa = $('#quizArea');
    if (!qa) return;
    const fb = rd.state === 'feedback';
    const correct = rd.chosen === rd.target;
    const coordsOn = !!state.settings.coordsVisible;
    const banner = fb ? fbBanner(correct,
      correct ? `Correct — that’s ${rd.target}.` : `Not quite — ${rd.target} is highlighted in green.`,
      correct
        ? `${rd.target} is a ${C.squareColor(rd.target)} square. ${coordsOn ? 'Now try hiding the coordinates.' : 'Coordinates hidden — nicely done.'}`
        : `You tapped ${rd.chosen}. ${rd.target} is a ${C.squareColor(rd.target)} square.`) : '';
    qa.innerHTML = `<div class="prompt-block">
        <span class="question-label">Find the square</span>
        <h2 class="prompt-title">Tap <span class="coord-term coord-inline">${rd.target}</span> on the board</h2>
        <p class="prompt-sub">${coordsOn ? 'Use the display bar to hide the coordinates or flip to Black’s view.' : 'Coordinates are hidden — read the board from memory.'}</p>
      </div>${banner}`;
    updateBoardSlot();
  }

  function handleSquare(sq) {
    const s = session;
    if (!s || s.phase !== 'active' || !s.round) return;
    const rd = s.round;
    if (s.mode === 'find') {
      if (rd.state !== 'answering') return;
      rd.chosen = sq;
      const correct = sq === rd.target;
      rd.state = 'feedback';
      applyResult(correct);
      renderFindRound();
      scheduleNext(correct ? 850 : 1900);
    } else if (s.mode === 'moves') {
      handleMovesSquare(sq);
    }
  }

  // ---- Piece Moves ----------------------------------------------------------
  function movesPieceInline(type) {
    return `<img class="inline-piece" src="assets/pieces/w${C.PIECE_LETTERS[type]}.svg" alt="" aria-hidden="true">`;
  }

  function movesNotationHTML(rd) {
    const dests = rd.targets.map(sq => `<span class="dest">${sq}</span>`).join('');
    return `<div class="notation-box">
      <div class="notation-head"><span>Chess notation · empty board</span><span>${esc(C.pieceLabel(rd.type, 'w'))}</span></div>
      <div class="notation-line"><img class="inline-piece notation-piece" src="assets/pieces/w${C.PIECE_LETTERS[rd.type]}.svg" alt="${esc(C.PIECE_NAMES[rd.type])}"><span class="origin">${rd.from}</span><span class="arrow">→</span>${dests}</div>
    </div>`;
  }

  function renderMovesRound() {
    const s = session, rd = s.round;
    const qa = $('#quizArea');
    if (!qa) return;
    const manual = s.prefs.placement === 'manual';
    const pieceName = C.PIECE_NAMES[rd.type].toLowerCase();
    const fb = rd.state === 'feedback';
    let promptHTML = '', note = '', skipBtn = '';
    if (!rd.placed) {
      promptHTML = `<div class="prompt-block"><span class="question-label">Place your piece</span><h2 class="prompt-title">Place the <span class="moves-piece">${movesPieceInline(rd.type)}white ${pieceName}</span> on any square</h2><p class="prompt-sub">Tap a square on the board to set it down. Then mark every square it can move to.</p></div>`;
      note = rd.pawnNote || 'The piece is yours to place: pick any square. Pawns go on ranks 2–6; every other piece can go anywhere.';
    } else if (rd.state === 'answering') {
      promptHTML = `<div class="prompt-block"><span class="question-label">Piece moves</span><h2 class="prompt-title">Where can the <span class="moves-piece">${movesPieceInline(rd.type)}${pieceName}</span> on <span class="coord-term">${rd.from}</span> move?</h2><p class="prompt-sub">Tap every square it can reach on an empty board.</p></div>`;
      note = rd.note || 'Tap each destination once. A wrong tap flashes red and costs a clean round.';
      skipBtn = `<button class="tool-btn" type="button" data-action="skip-answer" title="Reveal all destinations — counts as a missed round">${icon('eye-off')} Show answer</button>`;
    } else {
      const n = rd.targets.length;
      const missed = rd.targets.filter(t => !rd.found.has(t)).length;
      const banner = rd.skipped
        ? fbBanner(false, n === 1 ? 'Answer revealed — 1 destination' : `Answer revealed — ${n} destinations`, `The ${pieceName} on ${rd.from} can move to every square shown in amber.`)
        : rd.clean
          ? fbBanner(true, n === 1 ? 'Clean sweep — the one destination found' : `Clean sweep — all ${n} destinations found`, `The ${pieceName} on ${rd.from} reaches ${countOf(n, 'square')} on an empty board, with no wrong taps.`)
          : fbBanner(false, `All ${countOf(n, 'destination')} found — with a wrong tap`, `${missed ? `${countOf(missed, 'square')} went unmarked (amber). ` : ''}A clean round means every destination and no extra taps.`);
      promptHTML = banner + movesNotationHTML(rd);
      note = 'Green = found on your own. Amber = missed. The notation line lists every legal destination.';
    }
    const sel = session.movesSel || 'any';
    const selectHTML = `<div class="select-wrap"><select id="movesPiece" aria-label="Piece type">${PIECE_OPTIONS_MOVES.map(([v, l]) => `<option value="${v}"${sel === v ? ' selected' : ''}>${l}</option>`).join('')}</select>${icon('chevron-down')}</div>`;
    const actionBtn = manual
      ? `<button class="tool-btn${!rd.placed ? ' is-active' : ''}" type="button" data-action="moves-place" title="Choose a new piece and place it yourself">${icon('pin')} Place on board</button>`
      : `<button class="tool-btn" type="button" data-action="moves-shuffle" title="Deal a new piece and square (not counted)">${icon('shuffle')} Shuffle</button>`;
    const progress = rd.placed
      ? `<span class="moves-progress">Found <strong>${rd.found.size}</strong> / ${rd.targets.length}</span>`
      : '<span class="moves-progress">Placing…</span>';
    const nextHTML = fb ? `<div class="moves-next-row"><button class="btn btn-primary" type="button" data-action="next-round">Next piece ${icon('arrow-right')}</button></div>` : '';
    qa.innerHTML = `${promptHTML}
      <div class="moves-toolbar">${selectHTML}${actionBtn}${skipBtn}${progress}</div>
      <p class="moves-note">${note}</p>
      ${nextHTML}`;
    updateBoardSlot();
  }

  function flashMovesSquare(rd, sq) {
    rd.flashSq = sq;
    clearFlashTimer();
    updateBoardZone();
    session.flashTimer = global.setTimeout(() => {
      if (session && session.round === rd) { rd.flashSq = null; updateBoardZone(); }
    }, 540);
  }

  function handleMovesSquare(sq) {
    const s = session, rd = s.round;
    if (!rd || rd.state !== 'answering') return;
    if (!rd.placed) {
      if (rd.type === 'p' && Number(sq[1]) > 6) {
        rd.pawnNote = 'A white pawn cannot start on the 7th or 8th rank. Choose a square from rank 2 to 6.';
        Sound.play('wrong');
        renderMovesRound();
        flashMovesSquare(rd, sq);
        return;
      }
      rd.from = sq;
      rd.placed = true;
      rd.targets = C.pieceMoves(rd.type, sq, 'w');
      rd.found = new Set();
      rd.pawnNote = '';
      rd.note = '';
      ui.boardCursor = sq;
      Sound.play('tap');
      renderMovesRound();
      return;
    }
    if (sq === rd.from || rd.found.has(sq)) return;
    if (rd.targets.indexOf(sq) !== -1) {
      rd.found.add(sq);
      rd.flashSq = null;
      rd.note = '';
      ui.boardCursor = sq;
      if (rd.found.size === rd.targets.length) { finishMovesRound(true); return; }
      Sound.play('tap');
      renderMovesRound();
      return;
    }
    rd.wrongTaps++;
    rd.note = 'Not a destination — that square flashes red, and the round is no longer clean.';
    Sound.play('wrong');
    renderMovesRound();
    flashMovesSquare(rd, sq);
  }

  function finishMovesRound(foundAll) {
    const s = session, rd = s.round;
    const clean = !!foundAll && rd.wrongTaps === 0 && !rd.skipped;
    rd.state = 'feedback';
    rd.clean = clean;
    rd.flashSq = null;
    s.attempts++;
    if (clean) {
      s.correct++;
      s.clean++;
      s.streak++;
      if (s.streak > s.bestStreak) s.bestStreak = s.streak;
    } else {
      s.streak = 0;
    }
    Sound.play(clean ? 'correct' : 'wrong');
    updateHUD();
    renderMovesRound();
  }

  function revealMoves() {
    const s = session;
    if (!s || s.phase !== 'active' || s.mode !== 'moves' || !s.round) return;
    const rd = s.round;
    if (rd.state !== 'answering' || !rd.placed) return;
    rd.skipped = true;
    finishMovesRound(false);
  }

  /** Manual placement: start a fresh placing round with the selected piece. */
  function resetMovesPlacement() {
    const s = session;
    if (!s || s.mode !== 'moves') return;
    stopNextTimer();
    clearFlashTimer();
    s.round = {
      type: movesType(), placed: false, from: null, targets: [], found: new Set(),
      wrongTaps: 0, clean: null, skipped: false, state: 'answering', pawnNote: '', note: '', flashSq: null
    };
    renderMovesRound();
    updateHUD();
  }

  function handleMovesPieceChange(value) {
    const s = session;
    if (!s || s.phase !== 'active' || s.mode !== 'moves' || !s.round) return;
    if (!has(['any', 'n', 'b', 'r', 'q', 'k', 'p'], value)) return;
    s.movesSel = value;
    if (s.prefs.placement === 'manual') resetMovesPlacement();
    else beginRound();
  }

  // ---- Typing drills: Name the Square, Track the Piece, Position Memory ----
  function setTypingControls(opts) {
    const input = $('#answerInput'), form = $('#answerForm'), ready = $('#memoryReadyRow');
    const skip = $('#skipBtn'), next = $('#nextBtn'), hint = $('#answerHint'), err = $('#answerError');
    const submit = $('#answerSubmit');
    if (form) form.hidden = !!opts.formHidden;
    if (ready) ready.hidden = !opts.formHidden;
    if (input) {
      input.readOnly = !!opts.readOnly;
      input.classList.remove('is-shaking');
      input.classList.toggle('is-correct', opts.result === 'correct');
      input.classList.toggle('is-wrong', opts.result === 'wrong');
      input.placeholder = opts.placeholder || 'e4';
      input.setAttribute('aria-label', opts.inputLabel || 'Square coordinate');
    }
    if (submit) submit.disabled = !!opts.readOnly;
    if (skip) { skip.hidden = !!opts.skipHidden; if (opts.skipLabel) skip.innerHTML = `${icon('eye-off')} ${opts.skipLabel}`; }
    if (next) next.hidden = !opts.showNext;
    if (hint) hint.innerHTML = opts.hint || '';
    if (err) err.textContent = '';
  }

  function renderTypingRound() {
    if (!session) return;
    if (session.mode === 'name') renderNameRound();
    else if (session.mode === 'track') renderTrackRound();
    else if (session.mode === 'memory') renderMemoryRound();
  }

  function renderNameRound() {
    const s = session, rd = s.round;
    const qa = $('#quizArea');
    if (!qa) return;
    const fb = rd.state === 'feedback';
    const correct = rd.value === rd.target;
    const coordsOn = !!state.settings.coordsVisible;
    const targetNote = `${rd.target} is a ${C.squareColor(rd.target)} square.`;
    let banner = '';
    if (fb) {
      const sub = rd.skipped || !rd.value
        ? `Skipped — ${targetNote}`
        : correct
          ? `${targetNote}${coordsOn ? '' : ' Coordinates hidden, too.'}`
          : `You answered ${rd.value}. ${targetNote}`;
      banner = fbBanner(correct, rd.skipped ? `Answer revealed — ${rd.target}.` : correct ? `Correct — ${rd.target}.` : `Not quite — the square is ${rd.target}.`, sub);
    }
    qa.innerHTML = `<div class="prompt-block">
        <span class="question-label">Name the square</span>
        <h2 class="prompt-title">Which square is highlighted?</h2>
        <p class="prompt-sub">${coordsOn ? 'Type its coordinate in chess notation — e.g. e4. Valid answers check themselves.' : 'Coordinates are hidden. Type its coordinate in chess notation — valid answers check themselves.'}</p>
      </div>${banner}`;
    const input = $('#answerInput');
    if (input) input.value = fb ? (rd.value || '') : '';
    setTypingControls({
      formHidden: false, readOnly: fb, result: fb ? (correct ? 'correct' : 'wrong') : null, placeholder: 'e4',
      skipHidden: fb, skipLabel: 'Skip', showNext: fb,
      hint: 'Type the file (<kbd>a–h</kbd>) then the rank (<kbd>1–8</kbd>), or press <kbd>Enter</kbd> to check.'
    });
    if (fb && !rd.value && input) input.classList.remove('is-wrong');
    updateBoardSlot();
    if (!fb) focusAnswer();
  }

  function trackRouteText(seq) {
    return [seq.start].concat(seq.path.map(st => st.to)).join(' → ');
  }

  function renderTrackRound() {
    const s = session, rd = s.round, seq = rd.seq;
    const qa = $('#quizArea');
    if (!qa) return;
    const fb = rd.state === 'feedback';
    const correct = rd.value === seq.final;
    const pieceName = C.PIECE_NAMES[seq.piece].toLowerCase();
    const stepsHTML = `<div class="track-steps" aria-label="Moves to follow">
        <div class="track-start"><img class="inline-piece" src="assets/pieces/w${C.PIECE_LETTERS[seq.piece]}.svg" alt=""><span>Start</span><strong>${seq.start}</strong></div>
        ${seq.path.map((st, i) => `<div class="track-step${fb && i === seq.path.length - 1 ? ' is-final' : ''}"><span class="track-idx">${i + 1}</span><span class="track-dir">${esc(st.text)}</span></div>`).join('')}
      </div>`;
    const banner = fb ? fbBanner(correct,
      rd.skipped ? `Answer revealed — the ${pieceName} lands on ${seq.final}.` : correct ? `Correct — the ${pieceName} lands on ${seq.final}.` : `Not quite — it lands on ${seq.final}.`,
      `<span class="fb-formula">Route: ${trackRouteText(seq)}</span>${rd.value && !correct ? ` You answered ${rd.value}.` : ''}`) : '';
    qa.innerHTML = `<div class="prompt-block">
        <span class="question-label">Track the piece</span>
        <h2 class="prompt-title">Where does the ${pieceName} finish?</h2>
        <p class="prompt-sub">North is toward rank 8, east is toward the h-file. Follow every move from the start square.</p>
      </div>
      ${stepsHTML}${banner}`;
    const input = $('#answerInput');
    if (input) input.value = fb ? (rd.value || '') : '';
    setTypingControls({
      formHidden: false, readOnly: fb, result: fb ? (correct ? 'correct' : 'wrong') : null,
      placeholder: 'e4', inputLabel: 'Final square coordinate',
      skipHidden: fb, skipLabel: 'Show answer', showNext: fb,
      hint: 'Type the final square, e.g. <span class="hint-eg"><kbd>c6</kbd>.</span> Correct answers check themselves.'
    });
    if (fb && !rd.value && input) input.classList.remove('is-wrong');
    updateBoardSlot();
    if (!fb) focusAnswer();
  }

  function memoryPieceLabel(target) { return C.pieceLabel(target.type, target.color).toLowerCase(); }

  function renderMemoryRound() {
    const s = session, rd = s.round;
    const qa = $('#quizArea'), input = $('#answerInput');
    if (!qa) return;
    if (rd.state === 'study') {
      qa.innerHTML = `<div class="prompt-block">
          <span class="question-label">Memorise the position</span>
          <h2 class="prompt-title">Study the board</h2>
          <span class="study-chip" id="studyChip">${icon('clock')}<span id="studyChipText">${Math.max(0, Math.ceil(rd.studyRemaining))}s</span></span>
          <p class="prompt-sub">${plural(rd.pieces.length, 'piece')}, one colour each. When the board goes white you will be asked where one of them stood.</p>
        </div>`;
      if (input) input.value = '';
      setTypingControls({
        formHidden: true, readOnly: false, result: null, placeholder: 'e4',
        skipHidden: true, showNext: false,
        hint: 'Study the position. Press <kbd>Enter</kbd> or “I’m ready” when you have it.'
      });
      updateStudyChip();
      updateBoardSlot();
      return;
    }
    const fb = rd.state === 'feedback';
    const correct = rd.value === rd.target.square;
    const label = memoryPieceLabel(rd.target);
    const sq = rd.target.square;
    let banner = '';
    if (fb) {
      const sub = rd.skipped || !rd.value
        ? `Skipped — the ${label} was on ${sq}, a ${C.squareColor(sq)} square.`
        : correct
          ? `${sq} is a ${C.squareColor(sq)} square.`
          : `You answered ${rd.value}. The ${label} was on ${sq}, a ${C.squareColor(sq)} square.`;
      banner = fbBanner(correct, rd.skipped ? `Answer revealed — the ${label} was on ${sq}.` : correct ? `Correct — the ${label} was on ${sq}.` : `Not quite — the ${label} was on ${sq}.`, sub);
    }
    qa.innerHTML = `<div class="prompt-block">
        <span class="question-label">${fb ? (rd.skipped ? 'Answer revealed' : 'Position revealed') : 'Recall from memory'}</span>
        <h2 class="prompt-title">Where was the <span class="coord-term">${esc(label)}</span>?</h2>
        <p class="prompt-sub">${fb ? 'Check the highlighted square against the picture in your head.' : 'The board is hidden. Type the square the piece stood on.'}</p>
      </div>${banner}`;
    if (input) input.value = fb ? (rd.value || '') : '';
    setTypingControls({
      formHidden: false, readOnly: fb, result: fb ? (correct ? 'correct' : 'wrong') : null, placeholder: 'e4',
      skipHidden: fb, skipLabel: 'Show answer', showNext: fb,
      hint: fb ? 'The board stays up for a moment — take a good look.' : 'Type the square, e.g. <span class="hint-eg"><kbd>f6</kbd>.</span> Valid answers check themselves.'
    });
    if (fb && !rd.value && input) input.classList.remove('is-wrong');
    updateBoardSlot();
    if (!fb) focusAnswer();
  }

  function memoryToRecall() {
    const s = session;
    if (!s || s.phase !== 'active' || s.mode !== 'memory' || !s.round || s.round.state !== 'study') return;
    s.round.state = 'recall';
    s.round.studyRemaining = 0;
    Sound.play('tap');
    renderMemoryRound();
    updateHUD();
  }

  function answerTyped(coord) {
    const s = session, rd = s && s.round;
    if (!s || s.phase !== 'active' || !rd) return;
    if (s.mode === 'name') {
      if (rd.state !== 'answering') return;
      rd.value = coord;
      const correct = coord === rd.target;
      rd.state = 'feedback';
      applyResult(correct);
      renderNameRound();
      scheduleNext(correct ? 950 : 2000);
    } else if (s.mode === 'track') {
      if (rd.state !== 'answering') return;
      rd.value = coord;
      const correct = coord === rd.seq.final;
      rd.state = 'feedback';
      applyResult(correct);
      renderTrackRound();
      scheduleNext(correct ? 1050 : 2200);
    } else if (s.mode === 'memory') {
      if (rd.state !== 'recall') return;
      rd.value = coord;
      const correct = coord === rd.target.square;
      rd.state = 'feedback';
      applyResult(correct);
      renderMemoryRound();
      scheduleNext(correct ? 2800 : 3700);
    }
    scrollFeedbackIntoView();
  }

  function skipTyped() {
    const s = session, rd = s && s.round;
    if (!s || s.phase !== 'active' || !rd) return;
    if (s.mode === 'name' && rd.state === 'answering') {
      rd.value = ''; rd.skipped = true; rd.state = 'feedback';
      applyResult(false); renderNameRound(); scheduleNext(2400);
    } else if (s.mode === 'track' && rd.state === 'answering') {
      rd.value = ''; rd.skipped = true; rd.state = 'feedback';
      applyResult(false); renderTrackRound(); scheduleNext(3000);
    } else if (s.mode === 'memory' && rd.state === 'recall') {
      rd.value = ''; rd.skipped = true; rd.state = 'feedback';
      applyResult(false); renderMemoryRound(); scheduleNext(3400);
    }
    scrollFeedbackIntoView();
  }

  function memoryReady() {
    const s = session;
    if (!s || s.phase !== 'active' || s.mode !== 'memory' || !s.round) return;
    if (s.round.state === 'study') memoryToRecall();
  }

  // ---- Finishing, summary and leaving --------------------------------------
  function summaryTitle(s, accuracy) {
    if (!s.attempts) return s.endReason === 'time' ? 'Time’s up — ready for another?' : 'Session ended early.';
    if (s.endReason === 'time') return accuracy >= 75 ? 'Time’s up — strong finish.' : 'Time’s up — well played.';
    if (accuracy >= 92) return s.attempts >= 10 ? 'Sharp session.' : 'Clean and sharp.';
    if (accuracy >= 75) return 'Solid session.';
    if (accuracy >= 55) return 'Good reps logged.';
    return 'Every rep counts.';
  }

  function finishSession(reason, opts) {
    const s = session;
    if (!s || s.phase === 'done') return;
    s.phase = 'done';
    s.endReason = reason || 'ended';
    stopNextTimer();
    stopTick();
    clearFlashTimer();
    const acc = pctOf(s.correct, s.attempts);
    const duration = Math.max(0, Math.round(s.elapsed));
    const prev = S.modeStats(s.mode);
    const prevBest = { bestScore: prev.bestScore || 0, bestStreak: prev.bestStreak || 0, bestAccuracy: prev.bestAccuracy };
    let entry = null;
    if (s.attempts > 0) {
      entry = S.recordSession({
        mode: s.mode, startedAt: new Date(s.startedAt).toISOString(), endedAt: new Date().toISOString(),
        durationSec: duration, attempts: s.attempts, correct: s.correct, score: s.correct,
        bestStreak: s.bestStreak, timeLabel: S.timeLabel(s.time), timeType: s.time.type
      });
    }
    s.entry = entry;
    s.duration = duration;
    s.accuracy = acc;
    const badges = [];
    if (entry) {
      const minAttempts = s.mode === 'memory' ? 3 : 5;
      if (s.correct > prevBest.bestScore) badges.push(['trophy', `New best score · ${s.correct} correct`, 'pill-amber']);
      if (s.bestStreak > prevBest.bestStreak && s.bestStreak >= 3) badges.push(['flame', `New streak best · ${s.bestStreak}`, 'pill-amber']);
      if (s.attempts >= minAttempts && (prevBest.bestAccuracy === null || acc > prevBest.bestAccuracy) && acc > 0) badges.push(['award', `Best accuracy · ${formatPct(acc)}`, 'pill-green']);
      if (S.overview().goalMet) badges.push(['target', 'Daily goal complete', 'pill-green']);
    }
    s.badges = badges;
    if (opts && opts.silent) return;
    Sound.play('finish');
    renderSummary();
    scrollToStage();
  }

  function renderSummary() {
    const s = session;
    if (!s) return;
    const m = MODES[s.mode];
    const acc = s.accuracy;
    const hasAttempts = s.attempts > 0;
    const scoreText = hasAttempts ? formatPct(acc) : '—';
    const mins = S.formatDuration(s.duration, { compact: true });
    const lead = hasAttempts
      ? (s.endReason === 'time'
        ? `You answered ${plural(s.attempts, 'question')} in ${mins} and got ${s.correct} right.`
        : `You answered ${plural(s.attempts, 'question')} in ${mins} and got ${s.correct} right before ending the session.`)
      : 'No answers were recorded this time. Start another round whenever you are ready — even two minutes builds the picture.';
    const badgesHTML = s.badges && s.badges.length
      ? `<div class="summary-badges">${s.badges.map(([ic, text, cls]) => `<span class="pill ${cls}">${icon(ic)}${esc(text)}</span>`).join('')}</div>` : '';
    const extraNote = hasAttempts && s.mode === 'moves'
      ? `<p class="summary-note">Clean rounds: ${s.clean} of ${s.attempts} solved with no wrong taps.</p>` : '';
    const stage = $('#stageCard');
    if (!stage) return;
    $('#sessionLayout').classList.add('is-done');
    const side = $('#sideCol'); if (side) side.remove();
    stage.classList.add('is-done');
    stage.innerHTML = `<div class="summary">
      <span class="summary-icon">${icon(hasAttempts ? (acc >= 92 ? 'trophy' : 'check') : 'sparkles')}</span>
      <span class="eyebrow no-rule">Session complete · ${esc(m.name)}</span>
      <h1>${esc(summaryTitle(s, acc))}</h1>
      <p class="summary-lead">${esc(lead)}</p>
      ${hasAttempts ? `<div class="summary-score"><strong>${scoreText}</strong><span>accuracy</span></div>
        <div class="summary-grid">
          <div class="summary-stat"><span>Correct</span><strong>${s.correct}</strong></div>
          <div class="summary-stat"><span>Answered</span><strong>${s.attempts}</strong></div>
          <div class="summary-stat"><span>Best streak</span><strong>${s.bestStreak}</strong></div>
          <div class="summary-stat"><span>Time trained</span><strong>${S.formatDuration(s.duration, { compact: true })}</strong></div>
        </div>${extraNote}${badgesHTML}` : ''}
      <div class="summary-actions">
        <button class="btn btn-primary btn-lg" type="button" data-action="restart-session">${icon('refresh')} Train again</button>
        <a class="btn btn-secondary btn-lg" href="#/progress">${icon('chart')} View progress</a>
        <a class="btn btn-secondary btn-lg" href="#/train">${icon('grid')} All drills</a>
      </div>
    </div>`;
  }

  function requestEnd() {
    const s = session;
    if (!s || s.phase === 'done') return;
    const answered = s.attempts;
    UI.openModal(`
      <div class="modal-card modal-sm" role="dialog" aria-modal="true" aria-labelledby="endTitle">
        <div class="modal-icon amber">${icon('stop')}</div>
        <div class="modal-head"><div><span class="eyebrow no-rule">End session</span><h2 id="endTitle">Finish early?</h2></div></div>
        <p>${answered
          ? `You have answered <strong>${plural(answered, 'question')}</strong> with <strong>${s.correct} correct</strong>. Ending now saves your progress and shows your summary.`
          : 'You have not answered anything yet. Ending now will not save a session.'}</p>
        <div class="modal-actions">
          <button class="btn btn-secondary" type="button" data-action="close-modal" data-autofocus>Keep going</button>
          <button class="btn btn-primary" type="button" data-action="confirm-end-session">${icon('stop')} End &amp; see summary</button>
        </div>
      </div>`, { type: 'end' });
  }

  function confirmEnd() {
    const s = session;
    if (!s || s.phase === 'done') return;
    finishSession('ended');
  }

  function leaveSession() {
    const s = session;
    if (!s) return;
    if (s.phase === 'active' || s.phase === 'paused') {
      const had = s.attempts > 0;
      finishSession('left', { silent: true });
      session = null;
      if (had) UI.toast(`Session saved · ${s.correct}/${s.attempts} correct`, { icon: 'check' });
    } else {
      session = null;
    }
  }

  function restartSession() {
    const mode = session ? session.mode : currentMode;
    if (!mode) return;
    stopNextTimer();
    stopTick();
    clearFlashTimer();
    session = null;
    currentMode = mode;
    renderIntro();
    global.scrollTo(0, 0);
  }

  // ---- Keyboard shortcuts ---------------------------------------------------
  function moveBoardCursor(key) {
    const s = session;
    if (!s || !s.round) return;
    const cur = C.parseSquare(ui.boardCursor) || C.parseSquare('a1');
    const flip = !!state.settings.flipped;
    let df = 0, dr = 0;
    if (key === 'ArrowUp') dr = flip ? -1 : 1;
    else if (key === 'ArrowDown') dr = flip ? 1 : -1;
    else if (key === 'ArrowRight') df = flip ? -1 : 1;
    else if (key === 'ArrowLeft') df = flip ? 1 : -1;
    const next = C.toSquare(Math.max(0, Math.min(7, cur.f + df)), Math.max(0, Math.min(7, cur.r + dr)));
    if (!next) return;
    ui.boardCursor = next;
    updateBoardZone();
    const btn = document.querySelector(`#boardZone .sq[data-square="${next}"]`);
    if (btn && btn.focus) { try { btn.focus({ preventScroll: true }); } catch (e) {} }
  }

  function handleKeydown(e) {
    if (!session || UI.hasModal()) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const ae = document.activeElement;
    const tag = ae && ae.tagName ? ae.tagName.toLowerCase() : '';
    const inField = tag === 'input' || tag === 'textarea' || tag === 'select' || !!(ae && ae.isContentEditable);
    const onControl = tag === 'button' || tag === 'a';
    const s = session, rd = s.round, key = e.key;
    const lower = key.length === 1 ? key.toLowerCase() : key;
    if (inField) {
      // The answer field submits its own form on Enter. A focused select (moves toolbar) keeps its native keys.
      // While feedback is showing, the answer field is readOnly but keeps focus, so Enter advances the round here.
      if (tag === 'input' && ae.readOnly && rd && rd.state === 'feedback' && key === 'Enter') {
        e.preventDefault(); beginRound(); return;
      }
      if (s.mode === 'memory' && rd && rd.state === 'study' && key === 'Enter' && ae && ae.id !== 'answerInput') {
        e.preventDefault(); memoryReady();
      }
      return;
    }
    if (onControl && (key === 'Enter' || key === ' ')) return; // let the focused button or link act natively
    if (s.phase !== 'active') {
      if (s.phase === 'paused' && lower === 'p') { e.preventDefault(); resumeSession(); }
      return;
    }
    if (!rd) return;
    if (lower === 'p') { e.preventDefault(); pauseSession('user'); return; }
    if (s.mode === 'color') {
      if (rd.state === 'answering' && lower === 'l') { e.preventDefault(); handleChoice('light'); }
      else if (rd.state === 'answering' && lower === 'd') { e.preventDefault(); handleChoice('dark'); }
      return;
    }
    if (s.mode === 'diagonals') {
      if (rd.state === 'answering' && lower === 'y') { e.preventDefault(); handleChoice('yes'); }
      else if (rd.state === 'answering' && lower === 'n') { e.preventDefault(); handleChoice('no'); }
      return;
    }
    if (s.mode === 'memory' && rd.state === 'study' && key === 'Enter') { e.preventDefault(); memoryReady(); return; }
    if (isTypingMode(s.mode)) {
      if (rd.state === 'feedback' && key === 'Enter') { e.preventDefault(); beginRound(); return; }
      if ((rd.state === 'answering' || rd.state === 'recall') && /^[a-hA-H1-8]$/.test(key)) {
        const inp = $('#answerInput');
        if (inp && !inp.readOnly) { try { inp.focus({ preventScroll: true }); } catch (err) {} }
      }
      return;
    }
    if (s.mode === 'find' || s.mode === 'moves') {
      if (rd.state === 'feedback') {
        if (key === 'Enter' && s.mode === 'moves') { e.preventDefault(); beginRound(); }
        return;
      }
      if (!rd || rd.state !== 'answering' || !boardShown()) return;
      if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight') {
        e.preventDefault();
        moveBoardCursor(key);
      } else if (key === 'Enter') {
        e.preventDefault();
        handleSquare(ui.boardCursor);
      }
    }
  }

  // ---- Action dispatch (forwarded from app.js) ------------------------------
  function handleAction(action, el) {
    switch (action) {
      case 'start-session': startSession(); return;
      case 'set-time': setTimePreset(el.dataset.value); return;
      case 'set-opt': setOption(el.dataset.key, el.dataset.value); return;
      case 'toggle-board': toggleBoard(); return;
      case 'toggle-coords': toggleCoords(); return;
      case 'toggle-flip': toggleFlip(); return;
      case 'answer-choice': handleChoice(el.dataset.value); return;
      case 'square': handleSquare(el.dataset.square); return;
      case 'toggle-pause':
        if (session && session.phase === 'paused') resumeSession(); else pauseSession('user');
        return;
      case 'resume-session': resumeSession(); return;
      case 'request-end': requestEnd(); return;
      case 'restart-session': restartSession(); return;
      case 'next-round': if (session && session.phase === 'active') beginRound(); return;
      case 'skip-answer':
        if (session) { if (session.mode === 'moves') revealMoves(); else skipTyped(); }
        return;
      case 'memory-ready': memoryReady(); return;
      case 'moves-shuffle':
        if (session && session.phase === 'active' && session.mode === 'moves' && session.prefs.placement !== 'manual') beginRound();
        return;
      case 'moves-place':
        if (session && session.phase === 'active' && session.mode === 'moves' && session.prefs.placement === 'manual') resetMovesPlacement();
        return;
      default: return;
    }
  }

  // ---- Session entry, lifecycle and public API ------------------------------
  function enterSession(mode) {
    if (!MODES[mode]) mode = 'color';
    if (session && session.mode === mode && (session.phase === 'active' || session.phase === 'paused')) return;
    if (session) { stopNextTimer(); stopTick(); clearFlashTimer(); session = null; }
    currentMode = mode;
    renderIntro();
    global.scrollTo(0, 0);
    try { $('#app').focus({ preventScroll: true }); } catch (e) {}
  }

  function hasSession() { return !!session; }
  function sessionMode() { return session ? session.mode : null; }
  function isInProgress() { return !!(session && (session.phase === 'active' || session.phase === 'paused')); }

  global.BFTrainer = {
    enterSession, leaveSession, hasSession, sessionMode, isInProgress,
    confirmEnd, handleAction, handleKeydown
  };

  // Delegated listeners for setup inputs and the Piece Moves toolbar select.
  (function initTrainer() {
    const app = $('#app');
    if (!app) return;
    app.addEventListener('input', handleTimeInput);
    app.addEventListener('change', e => {
      if (e.target && e.target.id === 'movesPiece') handleMovesPieceChange(e.target.value);
    });
  })();
})(window);
