/* Blindfold — app shell, pages, settings, data tools and routing. */
(function (global) {
  'use strict';

  const C = global.BFChess;
  const S = global.BFStore;
  const state = S.getState();
  const MODE_ORDER = ['color', 'find', 'name', 'diagonals', 'moves', 'track', 'memory'];

  const MODES = {
    color: {
      id: 'color', name: 'Square Color', short: 'Color', category: 'Board sense', level: 'Foundation',
      icon: 'sun', tint: 'amber', preview: 'color', board: false,
      desc: 'Name the colour of a square the instant you see its coordinate.',
      lead: 'A square name appears — is it light or dark? No board, no counting pieces. Just you and the 64 squares.',
      how: [
        'Read the coordinate, for example <strong>e4</strong>.',
        'Choose <strong>Light</strong> or <strong>Dark</strong> — or press <kbd>L</kbd> / <kbd>D</kbd>.',
        'A wrong answer shows the formula, so the rule sticks.'
      ],
      tip: '<strong>Anchor:</strong> a1 is dark. Number files a–h as 1–8: file + rank odd means light. e4 → 5 + 4 = 9 → light.',
      sessionTip: 'File number + rank: odd = light, even = dark. a1 is dark.',
      keys: [{ keys: ['L'], label: 'Light' }, { keys: ['D'], label: 'Dark' }]
    },
    find: {
      id: 'find', name: 'Find the Square', short: 'Find', category: 'Board sense', level: 'Foundation',
      icon: 'target', tint: 'green', preview: 'find', board: true, boardRequired: true,
      desc: 'A coordinate appears. Find it on the board — labels optional.',
      lead: 'The app calls a square and you tap it on the board. Hide the coordinates or flip to Black\'s view to make it an honest test.',
      how: [
        'A coordinate appears above the board, for example <strong>c6</strong>.',
        'Tap that square as quickly as you can. A misclick shows the answer.',
        'Use the display bar to hide coordinates and flip between White and Black.'
      ],
      tip: '<strong>Make it honest:</strong> turn coordinates off as soon as you can. When you no longer need the labels, try a round from Black\'s side.',
      sessionTip: 'Use the display bar: hide coordinates, then flip to Black\'s view for a real test.',
      keys: [{ keys: ['Arrows'], label: 'Move' }, { keys: ['Enter'], label: 'Select' }]
    },
    name: {
      id: 'name', name: 'Name the Square', short: 'Name', category: 'Board sense', level: 'Foundation',
      icon: 'pen', tint: 'blue', preview: 'name', board: true, boardRequired: true,
      desc: 'One square lights up. Write its coordinate before you can blink.',
      lead: 'A single square glows on the board. Type its name in chess notation — no multiple choice, no hints, no board labels if you are brave.',
      how: [
        'One square lights up on the board.',
        'Type its coordinate, for example <strong>e4</strong>. Valid answers check themselves.',
        'Hide the coordinates and flip the board to train every angle.'
      ],
      tip: '<strong>Read from a corner:</strong> file first, then rank. Say it out loud while you type — sound anchors memory.',
      sessionTip: 'Read from the nearest corner: file first, then rank. Say it out loud while you type.',
      keys: [{ keys: ['a–h'], label: 'File' }, { keys: ['1–8'], label: 'Rank' }]
    },
    diagonals: {
      id: 'diagonals', name: 'Diagonal Sense', short: 'Diagonals', category: 'Board sense', level: 'Core',
      icon: 'trending', tint: 'violet', preview: 'diagonals', board: false,
      desc: 'Do two squares share a diagonal? Train your bishop brain.',
      lead: 'Two squares appear. Decide whether a bishop could travel between them in one move — the heart of diagonal vision.',
      how: [
        'Read both coordinates carefully.',
        'Choose <strong>Yes</strong> if they share a diagonal, or <strong>No</strong> if they do not — keys <kbd>Y</kbd> / <kbd>N</kbd>.',
        'The explanation tells you whether colour or distance gave it away.'
      ],
      tip: '<strong>Same colour is not enough.</strong> Squares share a diagonal only when the file gap equals the rank gap. c1 and h6: both gaps are 5 — yes.',
      sessionTip: 'Same colour is necessary, but not enough. Check that the file gap equals the rank gap.',
      keys: [{ keys: ['Y'], label: 'Yes' }, { keys: ['N'], label: 'No' }]
    },
    moves: {
      id: 'moves', name: 'Piece Moves', short: 'Moves', category: 'Piece vision', level: 'Core',
      icon: 'knight', tint: 'teal', preview: 'moves', board: true, boardRequired: true,
      desc: 'Place any piece, then mark every square it can reach.',
      lead: 'Choose a piece and a square. Then select every square it covers — a knight\'s eight jumps, a bishop\'s long diagonals, a queen\'s whole reach.',
      how: [
        'Pick a piece and let the app place it — or place it yourself on any square.',
        'Tap every square that piece can move to on an empty board.',
        'Finish and the full route appears in chess notation. Any wrong tap costs a clean round.'
      ],
      tip: '<strong>Knight sweep:</strong> check the eight jumps in a fixed order so you never miss one. <strong>Sliders:</strong> follow every ray all the way to the edge.',
      sessionTip: 'Sliders: trace each ray to the edge. Knights: sweep the board in one fixed order.',
      keys: [{ keys: ['Arrows'], label: 'Move' }, { keys: ['Enter'], label: 'Select' }]
    },
    track: {
      id: 'track', name: 'Track the Piece', short: 'Track', category: 'Blind calculation', level: 'Advanced',
      icon: 'route', tint: 'berry', preview: 'track', board: true,
      desc: 'Follow a piece move by move. Where does it land?',
      lead: 'A piece starts on a square and makes a series of moves. Follow each one in your head and name the square where it finally lands.',
      how: [
        'A piece starts on a named square.',
        'Read each move — direction and distance — and track it mentally. North is toward rank 8; east is toward the h-file.',
        'Type the final square. The whole route is revealed so you can check your mental map.'
      ],
      tip: '<strong>One axis at a time.</strong> Move the file first, then the rank. For a knight jump like "2 north, 1 east", make the two-square move, then the one-square move.',
      sessionTip: 'North = toward rank 8, east = toward the h-file. Move one axis at a time.',
      keys: [{ keys: ['a–h'], label: 'File' }, { keys: ['1–8'], label: 'Rank' }]
    },
    memory: {
      id: 'memory', name: 'Position Memory', short: 'Memory', category: 'Blind recall', level: 'Advanced',
      icon: 'layers', tint: 'amber', preview: 'memory', board: true,
      desc: 'Study a small position, let the board go white, then recall it.',
      lead: 'Pieces appear for a few seconds. Then the board turns blank. Hold the picture in your mind and answer from memory.',
      how: [
        'Study the position while the countdown runs — or press "I\'m ready" early.',
        'The board covers itself white. Type the square where the named piece stood.',
        'The position reappears for a moment so you can check your mental picture.'
      ],
      tip: '<strong>Anchor, then hang pieces off it.</strong> Fix two or three pieces in your mind first; connect the rest by file, rank or colour.',
      sessionTip: 'Anchor two or three pieces first, then hang the rest off them by file, rank or colour.',
      keys: [{ keys: ['a–h'], label: 'File' }, { keys: ['1–8'], label: 'Rank' }]
    }
  };

  const TIME_PRESETS = [
    { label: 'Untimed', value: 'untimed' },
    { label: '1:00', value: 60 },
    { label: '3:00', value: 180 },
    { label: '5:00', value: 300 },
    { label: '10:00', value: 600 }
  ];

  // ---- Tiny DOM & formatting helpers --------------------------------------
  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function icon(name, cls) {
    return `<svg class="icon${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  }
  function pieceImg(color, type, cls, alt) {
    return `<img class="${cls || 'piece'}" src="assets/pieces/${color}${C.PIECE_LETTERS[type]}.svg" alt="${esc(alt || '')}" draggable="false">`;
  }
  function modeIcon(modeId, cls) {
    const m = MODES[modeId];
    const inner = m.icon === 'knight'
      ? '<img src="assets/pieces/wN.svg" alt="" aria-hidden="true">'
      : icon(m.icon);
    return `<span class="mode-icon ${cls || ''} tint-${m.tint}" aria-hidden="true">${inner}</span>`;
  }
  function formatPct(n) {
    if (n === null || n === undefined) return '—';
    const rounded = Math.round(n * 10) / 10;
    return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)}%`;
  }
  function modeAccuracy(m) { return m && m.attempts ? Math.round((m.correct / m.attempts) * 1000) / 10 : null; }
  function formatWhen(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    const now = new Date();
    const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    if (S.dayKey(d) === S.dayKey(now)) return `Today, ${time}`;
    if (S.dayKey(d) === S.dayKey(S.addDays(now, -1))) return `Yesterday, ${time}`;
    return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${time}`;
  }
  function accuracyClass(acc) {
    if (acc === null) return '';
    return acc >= 90 ? 'good' : acc >= 70 ? 'mid' : 'low';
  }
  function randInt(min, max) { return min + Math.floor(Math.random() * (max - min + 1)); }

  // ---- Sound: tiny synthesised tones, no audio files -----------------------
  const Sound = (function () {
    let ctx = null;
    function ensure() {
      if (!state.settings.sound) return null;
      try {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return null;
        if (!ctx) ctx = new AC();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        return ctx;
      } catch (e) { return null; }
    }
    function note(c, freq, start, dur, type, gain) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(gain || 0.045, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(g); g.connect(c.destination);
      osc.start(start); osc.stop(start + dur + 0.02);
    }
    function play(kind) {
      if (!state.settings.sound) return;
      const c = ensure();
      if (!c) return;
      try {
        const t = c.currentTime + 0.01;
        if (kind === 'correct') { note(c, 660, t, 0.09, 'sine', 0.04); note(c, 880, t + 0.07, 0.12, 'sine', 0.035); }
        else if (kind === 'wrong') { note(c, 196, t, 0.14, 'triangle', 0.045); note(c, 155, t + 0.09, 0.16, 'triangle', 0.035); }
        else if (kind === 'tap') { note(c, 540, t, 0.045, 'sine', 0.025); }
        else if (kind === 'finish') {
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => note(c, f, t + i * 0.085, 0.22, 'sine', 0.04));
        }
      } catch (e) { /* audio is a nicety, never break the drill */ }
    }
    return { play, ensure };
  })();

  // ---- Toast & modal --------------------------------------------------------
  let activeModal = null;
  let modalReturnFocus = null;
  let pendingImport = null;

  function toast(message, opts) {
    const root = $('#toastRoot');
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.innerHTML = `${icon((opts && opts.icon) || 'check')}<span>${esc(message)}</span>`;
    root.appendChild(el);
    while (root.children.length > 3) root.removeChild(root.firstElementChild);
    global.setTimeout(() => {
      el.classList.add('is-leaving');
      global.setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    }, (opts && opts.duration) || 2600);
  }

  function openModal(html, opts) {
    const root = $('#modalRoot');
    if (!activeModal) modalReturnFocus = document.activeElement;
    activeModal = (opts && opts.type) || 'modal';
    root.innerHTML = `<div class="modal-backdrop" data-action="modal-backdrop"></div>${html}`;
    root.classList.add('is-open');
    document.body.classList.add('modal-open');
    global.requestAnimationFrame(() => {
      const target = root.querySelector('[data-autofocus]') || root.querySelector('.modal-card button, .modal-card a, .modal-card input');
      if (target && target.focus) target.focus({ preventScroll: true });
    });
  }

  function closeModal() {
    if (!activeModal) return;
    $('#modalRoot').innerHTML = '';
    $('#modalRoot').classList.remove('is-open');
    document.body.classList.remove('modal-open');
    activeModal = null;
    pendingImport = null;
    if (modalReturnFocus && document.contains(modalReturnFocus) && modalReturnFocus.focus) {
      try { modalReturnFocus.focus({ preventScroll: true }); } catch (e) {}
    }
    modalReturnFocus = null;
  }

  function hasModal() { return !!activeModal; }

  // ---- Header, theme, sound -------------------------------------------------
  function applyTheme() {
    const theme = state.settings.theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0f1613' : '#f4f1ea');
  }

  function updateHeaderUI() {
    applyTheme();
    const soundBtn = $('#soundToggle');
    const themeBtn = $('#themeToggle');
    if (soundBtn) {
      const on = !!state.settings.sound;
      soundBtn.innerHTML = icon(on ? 'volume' : 'volume-x');
      soundBtn.setAttribute('aria-pressed', String(on));
      soundBtn.setAttribute('aria-label', on ? 'Sound on — click to mute' : 'Sound off — click to unmute');
      soundBtn.title = on ? 'Sound on' : 'Sound off';
    }
    if (themeBtn) {
      const dark = state.settings.theme === 'dark';
      themeBtn.innerHTML = icon(dark ? 'sun' : 'moon');
      themeBtn.setAttribute('aria-pressed', String(dark));
      themeBtn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
      themeBtn.title = dark ? 'Light mode' : 'Dark mode';
    }
    syncSettingsModal();
  }

  function syncSettingsModal() {
    if (activeModal !== 'settings') return;
    const root = $('#modalRoot');
    if (!root) return;
    root.querySelectorAll('[data-action="set-theme"]').forEach(b => b.classList.toggle('is-active', b.dataset.value === state.settings.theme));
    root.querySelectorAll('[data-action="set-sound"]').forEach(b => b.classList.toggle('is-active', (b.dataset.value === 'on') === !!state.settings.sound));
    root.querySelectorAll('[data-action="set-goal"]').forEach(b => b.classList.toggle('is-active', Number(b.dataset.value) === Number(state.settings.dailyGoal)));
    const soundBtn = $('#soundToggle');
    if (soundBtn) { soundBtn.setAttribute('aria-pressed', String(!!state.settings.sound)); }
  }

  function setTheme(theme) {
    state.settings.theme = theme === 'dark' ? 'dark' : 'light';
    S.updateSettings({ theme: state.settings.theme });
    updateHeaderUI();
  }

  function toggleSound() {
    const next = !state.settings.sound;
    S.updateSettings({ sound: next });
    updateHeaderUI();
    if (next) Sound.play('tap');
  }

  function openSettingsModal() {
    const themes = [['light', 'Light', 'sun'], ['dark', 'Dark', 'moon']];
    const goals = [30, 60, 100, 150];
    openModal(`
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="settingsTitle">
        <div class="modal-head">
          <div><span class="eyebrow no-rule">Preferences</span><h2 id="settingsTitle">Make it yours</h2></div>
          <button class="icon-btn modal-close" type="button" data-action="close-modal" aria-label="Close settings">${icon('x')}</button>
        </div>
        <div class="settings-group">
          <div class="settings-label"><strong>Appearance</strong><span>Easy on the eyes, day or night.</span></div>
          <div class="seg" role="group" aria-label="Theme">
            ${themes.map(([v, l, ic]) => `<button type="button" data-action="set-theme" data-value="${v}" class="${state.settings.theme === v ? 'is-active' : ''}">${icon(ic)}${l}</button>`).join('')}
          </div>
        </div>
        <div class="settings-group">
          <div class="settings-label"><strong>Sound</strong><span>Soft feedback tones as you answer.</span></div>
          <div class="seg" role="group" aria-label="Sound">
            <button type="button" data-action="set-sound" data-value="on" class="${state.settings.sound ? 'is-active' : ''}">${icon('volume')}On</button>
            <button type="button" data-action="set-sound" data-value="off" class="${!state.settings.sound ? 'is-active' : ''}">${icon('volume-x')}Off</button>
          </div>
        </div>
        <div class="settings-group">
          <div class="settings-label"><strong>Daily goal</strong><span>Correct answers per day. Small and steady wins.</span></div>
          <div class="seg" role="group" aria-label="Daily goal">
            ${goals.map(g => `<button type="button" data-action="set-goal" data-value="${g}" class="${Number(state.settings.dailyGoal) === g ? 'is-active' : ''}">${g}</button>`).join('')}
          </div>
        </div>
        <div class="settings-note">${icon('shield')}<span>Everything is stored locally in this browser. Use <strong>Progress → Export</strong> to back up your stats or move them to another device.</span></div>
        <div class="modal-actions">
          <a class="btn btn-secondary" href="#/progress" data-action="close-modal">Progress &amp; data</a>
          <button class="btn btn-primary" type="button" data-action="close-modal" data-autofocus>Done</button>
        </div>
      </div>`, { type: 'settings' });
  }

  // ---- Mini boards & mode previews -----------------------------------------
  /**
   * spec: { pieces: {e4:{color:'w',type:'n'}}, highlights: {e4:'hl'|'hl-green'},
   *         marks: {d4:'dot'|'dot-amber'|'x'}, badges: {c6:'3'} }
   */
  function miniBoard(spec) {
    const s = spec || {};
    const pieces = s.pieces || {}, highlights = s.highlights || {}, marks = s.marks || {}, badges = s.badges || {};
    let html = '<div class="mini-board" aria-hidden="true">';
    for (let r = 7; r >= 0; r--) {
      for (let f = 0; f < 8; f++) {
        const sq = C.FILES[f] + C.RANKS[r];
        const cls = ['mini-sq', C.isLight(sq) ? 'light' : 'dark'];
        if (highlights[sq]) cls.push('is-' + highlights[sq]);
        if (marks[sq]) cls.push('is-' + marks[sq]);
        let inner = '';
        if (pieces[sq]) inner += pieceImg(pieces[sq].color, pieces[sq].type, '', '');
        if (badges[sq]) inner += `<span class="mini-badge">${esc(badges[sq])}</span>`;
        html += `<span class="${cls.join(' ')}">${inner}</span>`;
      }
    }
    return html + '</div>';
  }

  function modePreview(modeId) {
    const m = MODES[modeId];
    if (modeId === 'color') {
      return `<div class="preview-card">
        <div class="preview-color-coord">e4</div>
        <div class="preview-color-options">
          <span class="p-light">${icon('sun')} Light</span>
          <span class="p-dark">${icon('moon')} Dark</span>
        </div>
        <div class="preview-label"><span>Light or dark?</span><strong>5 + 4 = 9 → light</strong></div>
        <span class="preview-float pf-top">${icon('sparkles')} No board needed</span>
      </div>`;
    }
    if (modeId === 'find') {
      return `<div class="preview-card">
        ${miniBoard({ highlights: { c6: 'hl' } })}
        <div class="preview-label"><span>Tap the square</span><strong>c6</strong></div>
        <span class="preview-float pf-top">${icon('target')} Find c6</span>
        <span class="preview-float pf-bottom">${icon('eye-off')} Hide coordinates</span>
      </div>`;
    }
    if (modeId === 'name') {
      return `<div class="preview-card">
        ${miniBoard({ highlights: { f5: 'hl' } })}
        <div class="preview-label"><span>Type its coordinate</span><strong>f5</strong></div>
        <span class="preview-float pf-top">${icon('pen')} Name the square</span>
      </div>`;
    }
    if (modeId === 'diagonals') {
      const highs = {};
      ['b1', 'c2', 'd3', 'e4', 'f5', 'g6', 'h7'].forEach((sq, i) => { highs[sq] = i === 0 || i === 6 ? 'hl-green' : 'hl'; });
      return `<div class="preview-card">
        ${miniBoard({ highlights: highs })}
        <div class="preview-label"><span>b1 and h7</span><strong>Same diagonal ✓</strong></div>
        <span class="preview-float pf-bottom">${icon('trending')} File gap = rank gap</span>
      </div>`;
    }
    if (modeId === 'moves') {
      const marks = { b3: 'dot', b5: 'dot', c2: 'dot', c6: 'dot', e2: 'dot', e6: 'dot', f3: 'dot', f5: 'dot' };
      return `<div class="preview-card">
        ${miniBoard({ pieces: { d4: { color: 'w', type: 'n' } }, marks })}
        <div class="preview-label"><span>Knight on d4</span><strong>8 destinations</strong></div>
        <span class="preview-float pf-top">${icon('route')} Select every square</span>
      </div>`;
    }
    if (modeId === 'track') {
      return `<div class="preview-card">
        <div class="preview-steps">
          <div class="preview-step-row"><span class="preview-step-chip">♗ starts on c1</span></div>
          <div class="preview-step-row"><span class="preview-step-arrow">→</span><span class="preview-step-chip">2 northeast</span></div>
          <div class="preview-step-row"><span class="preview-step-arrow">→</span><span class="preview-step-chip">3 northwest</span></div>
          <div class="preview-step-row"><span class="preview-step-arrow">→</span><span class="preview-step-chip">1 southeast</span><span class="preview-step-arrow">→</span><span class="preview-step-chip">?</span></div>
        </div>
        <div class="preview-label"><span>Follow every move</span><strong>Type the final square</strong></div>
        <span class="preview-float pf-top">${icon('route')} Track the piece</span>
      </div>`;
    }
    return `<div class="preview-card">
      ${miniBoard({ pieces: { c3: { color: 'b', type: 'k' }, f6: { color: 'w', type: 'q' }, b6: { color: 'w', type: 'n' }, g2: { color: 'b', type: 'r' } } })}
      <div class="preview-label"><span>Study for 8 seconds</span><strong>Board goes white</strong></div>
      <span class="preview-float pf-top">${icon('layers')} Where was the white queen?</span>
    </div>`;
  }

  // ---- Suggestions ----------------------------------------------------------
  function modeLastPlayed(id) {
    const t = S.modeStats(id).lastPlayedAt;
    return t ? new Date(t).getTime() : 0;
  }

  function suggestMode() {
    const played = MODE_ORDER.filter(id => S.modeStats(id).attempts > 0);
    const unplayed = MODE_ORDER.filter(id => S.modeStats(id).attempts === 0);
    if (!played.length) {
      const m = MODES.color;
      return { id: 'color', reason: 'Start here', note: `${m.name} is the foundation for everything else. Learn the 64 squares first — no board required.` };
    }
    const weakest = played
      .filter(id => S.modeStats(id).attempts >= 5)
      .map(id => ({ id, acc: modeAccuracy(S.modeStats(id)) }))
      .sort((a, b) => a.acc - b.acc)[0];
    if (weakest && weakest.acc < 86) {
      const m = MODES[weakest.id];
      return { id: weakest.id, reason: 'Sharpen your weakest skill', note: `Your accuracy in ${m.name} is ${formatPct(weakest.acc)}. One short session will lift it.` };
    }
    if (unplayed.length) {
      const m = MODES[unplayed[0]];
      return { id: m.id, reason: 'Try something new', note: `${m.name} adds a fresh angle to your board vision. ${m.desc}` };
    }
    const least = played.slice().sort((a, b) => modeLastPlayed(a) - modeLastPlayed(b))[0];
    const m = MODES[least];
    return { id: least, reason: 'Keep every skill warm', note: `It has been a while since ${m.name}. A few focused minutes keeps the picture sharp.` };
  }

  // ---- Dashboard view -------------------------------------------------------
  function goalRing(pct, correct, goal) {
    const r = 52, c = 2 * Math.PI * r;
    const offset = c * (1 - Math.min(1, pct / 100));
    return `<div class="goal-ring${pct >= 100 ? ' is-met' : ''}" role="img" aria-label="${correct} of ${goal} correct answers today">
      <svg viewBox="0 0 126 126" aria-hidden="true">
        <circle class="ring-bg" cx="63" cy="63" r="${r}"></circle>
        <circle class="ring-fg" cx="63" cy="63" r="${r}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"></circle>
      </svg>
      <div class="goal-ring-center"><strong>${correct}</strong><span>of ${goal} today</span></div>
    </div>`;
  }

  function dashboardView() {
    const ov = S.overview();
    const sug = suggestMode();
    const sugMode = MODES[sug.id];
    const days = S.recentDays(7);
    const maxAttempts = Math.max(1, ...days.map(d => d.attempts));
    const weekAttempts = days.reduce((a, d) => a + d.attempts, 0);
    const activeDays = days.filter(d => d.attempts > 0).length;
    const goalTitle = ov.goalMet ? 'Daily goal complete' : ov.today.correct > 0 ? 'You\'re on your way' : 'A fresh start today';
    const goalText = ov.goalMet
      ? 'You have hit today\'s target. Anything else is a bonus.'
      : ov.today.attempts > 0
        ? `${ov.goal - ov.today.correct} more correct answer${ov.goal - ov.today.correct === 1 ? '' : 's'} to hit today's goal.`
        : `${ov.goal} correct answers is today's target. A three-minute drill gets you moving.`;

    const heroPieces = { d4: { color: 'w', type: 'n' }, g8: { color: 'b', type: 'k' } };
    const heroMarks = { b3: 'dot', b5: 'dot', c2: 'dot', c6: 'dot', e2: 'dot', e6: 'dot', f3: 'dot', f5: 'dot' };

    return `<div class="view-enter">
      <section class="hero">
        <div class="hero-copy">
          <span class="eyebrow">Blindfold chess training</span>
          <h1>Train your mind to <span class="hl">see the board</span>.</h1>
          <p class="hero-lead">Blindfold chess is not a party trick — it is a trainable skill. Build the board in your head with short, focused drills for square sense, piece vision, tracking and memory.</p>
          <div class="hero-actions">
            <a class="btn btn-primary btn-lg" href="#/train">${icon('sparkles')} Start training</a>
            <a class="btn btn-secondary btn-lg" href="#/guide">${icon('book')} Read the guide</a>
          </div>
          <div class="hero-meta">
            <span>${icon('grid')} 7 focused drills</span>
            <span>${icon('stopwatch')} Custom time controls</span>
            <span>${icon('shield')} Free · private · offline-ready</span>
          </div>
        </div>
        <div class="hero-art" aria-hidden="true">
          <div class="hero-blob"></div>
          <div class="hero-ring"></div>
          <div class="hero-board">${miniBoard({ pieces: heroPieces, marks: heroMarks })}</div>
          <div class="float-card fc-1">
            <span class="fc-icon">${icon('sun')}</span>
            <span><span class="fc-coord">e4</span><small>light square</small></span>
          </div>
          <div class="float-card fc-2">
            <span class="fc-icon green">${icon('target')}</span>
            <span>c6<small>find it in 1.2s</small></span>
          </div>
          <div class="float-card fc-3">
            <span class="fc-icon">${icon('route')}</span>
            <span>f3 → e5<small>track the piece</small></span>
          </div>
        </div>
      </section>

      <section class="today-grid" aria-label="Today's training">
        <article class="dash-card card">
          <div class="card-kicker">${icon('target')} Today's goal</div>
          <div class="goal-body">
            ${goalRing(ov.goalPct, ov.today.correct, ov.goal)}
            <div class="goal-info">
              <strong>${goalTitle}</strong>
              <p>${goalText}</p>
            </div>
          </div>
          <div class="goal-footer">${icon('flame')} <span><strong>${ov.dayStreak}-day streak</strong> · ${ov.today.attempts} answered today</span></div>
        </article>

        <article class="dash-card card next-card">
          <div class="card-kicker">${icon('sparkles')} Suggested next · ${esc(sug.reason)}</div>
          <div class="next-top">
            <span class="next-icon">${sugMode.icon === 'knight' ? '<img src="assets/pieces/wN.svg" alt="">' : icon(sugMode.icon)}</span>
            <h2>${esc(sugMode.name)}</h2>
          </div>
          <p>${esc(sug.note)}</p>
          <div class="next-actions">
            <a class="btn" href="#/train/${sug.id}">${icon('play')} Start session</a>
            <a class="next-link" href="#/train">Browse all drills</a>
          </div>
        </article>

        <article class="dash-card card week-card">
          <div class="card-kicker">${icon('calendar')} This week</div>
          <div class="week-bars" role="img" aria-label="Answers per day over the last seven days">
            ${days.map(d => {
              const pct = d.attempts ? Math.max(8, Math.round((d.attempts / maxAttempts) * 100)) : 0;
              const narrow = d.date.toLocaleDateString(undefined, { weekday: 'narrow' });
              return `<div class="week-col${d.isToday ? ' is-today' : ''}${d.attempts ? '' : ' is-zero'}" title="${esc(d.shortDate)}: ${d.attempts} answered, ${d.correct} correct">
                <div class="week-track"><div class="week-bar" style="height:${pct}%"></div></div>
                <span class="day-label">${esc(narrow)}</span>
              </div>`;
            }).join('')}
          </div>
          <div class="week-summary"><span><strong>${weekAttempts}</strong> answered</span><span><strong>${activeDays}</strong> active day${activeDays === 1 ? '' : 's'}</span></div>
        </article>
      </section>

      <section class="numbers-strip" aria-label="All-time numbers">
        <div class="number-item">
          <span class="num-label">${icon('target')} Accuracy</span>
          <strong>${formatPct(ov.accuracy)}</strong>
          <small>${ov.attempts ? `${ov.correct} correct of ${ov.attempts}` : 'No answers yet'}</small>
        </div>
        <div class="number-item">
          <span class="num-label">${icon('check')} Correct answers</span>
          <strong>${ov.correct}</strong>
          <small>${ov.sessions} session${ov.sessions === 1 ? '' : 's'} completed</small>
        </div>
        <div class="number-item">
          <span class="num-label">${icon('clock')} Time trained</span>
          <strong>${S.formatDuration(ov.seconds, { compact: true })}</strong>
          <small>Focused minutes add up</small>
        </div>
        <div class="number-item">
          <span class="num-label">${icon('flame')} Best streak</span>
          <strong>${ov.bestStreak}</strong>
          <small>Correct answers in a row</small>
        </div>
      </section>

      <section class="method">
        <div class="method-head">
          <span class="eyebrow">The training path</span>
          <h2>From “where is e4?” to a board in your head.</h2>
          <p>Blindfold skill is built in layers. Each drill isolates one layer so you can strengthen it on purpose — then combine them.</p>
        </div>
        <div class="method-grid">
          <div class="method-step">
            <span class="method-num">1</span>
            <h3>See the squares</h3>
            <p>Every square needs a name, a colour and a place. Start with colours, then find and name squares with the coordinates hidden.</p>
            <a class="step-link" href="#/train/color">Start with Square Color ${icon('arrow-right')}</a>
          </div>
          <div class="method-step">
            <span class="method-num">2</span>
            <h3>See the lines</h3>
            <p>Bishops live on colours, knights jump in L-shapes, rooks own files and ranks. Map every piece from any square without looking.</p>
            <a class="step-link" href="#/train/moves">Explore Piece Moves ${icon('arrow-right')}</a>
          </div>
          <div class="method-step">
            <span class="method-num">3</span>
            <h3>Hold &amp; track</h3>
            <p>Follow a piece through several moves, then memorise a small position and reconstruct it after the board goes white.</p>
            <a class="step-link" href="#/train/memory">Train Position Memory ${icon('arrow-right')}</a>
          </div>
        </div>
      </section>
    </div>`;
  }

  // ---- Training library view ------------------------------------------------
  function libraryView() {
    const cards = MODE_ORDER.map((id, i) => {
      const m = MODES[id];
      const ms = S.modeStats(id);
      const acc = modeAccuracy(ms);
      const meta = ms.attempts
        ? `<span class="mode-progress">${icon('award')}<span><strong>${formatPct(acc)}</strong> accuracy · ${ms.attempts} answered</span></span>`
        : `<span class="mode-progress">Not tried yet · ${esc(m.level)}</span>`;
      return `<a class="mode-card tint-${m.tint}" href="#/train/${id}">
        <div class="mode-card-top">
          ${modeIcon(id)}
          <span class="mode-cat">${esc(m.category)}<br>Drill ${String(i + 1).padStart(2, '0')}</span>
        </div>
        <h2>${esc(m.name)}</h2>
        <p>${esc(m.desc)}</p>
        <div class="mode-card-foot">
          ${meta}
          <span class="mode-go">${icon('arrow-right')}</span>
        </div>
      </a>`;
    }).join('');

    return `<div class="view-enter">
      <header class="page-head">
        <div>
          <span class="eyebrow">Training library</span>
          <h1>Seven drills. One sharper board.</h1>
          <p>Every drill isolates a different piece of blindfold vision. Pick one, set your clock, and hide the board whenever you are ready.</p>
        </div>
      </header>
      <div class="library-grid">${cards}</div>
      <div class="callout">
        <span class="callout-icon">${icon('bulb')}</span>
        <div class="callout-text">
          <strong>New to blindfold training?</strong>
          <span>The four-week guide shows you which drills to practise, in what order, and the rules worth memorising.</span>
        </div>
        <a class="btn btn-secondary" href="#/guide">${icon('book')} Read the guide</a>
      </div>
    </div>`;
  }

  // ---- Progress view --------------------------------------------------------
  function activityChart(days) {
    const max = Math.max(1, ...days.map(d => d.attempts));
    const plotH = 150;
    return `<div class="chart-scroll">
      <div class="bar-chart" style="min-width:${Math.max(440, days.length * 42)}px" role="img" aria-label="Answers and correct answers per day over the last ${days.length} days">
        ${days.map(d => {
          const h = d.attempts ? Math.max(6, Math.round((d.attempts / max) * plotH)) : 4;
          const pct = d.attempts ? Math.round((d.correct / d.attempts) * 100) : 0;
          const label = d.isToday ? 'Today' : d.shortDate;
          return `<div class="bar-col${d.isToday ? ' is-today' : ''}${d.attempts ? '' : ' is-zero'}">
            <div class="bar-total" style="height:${h}px">
              <div class="bar-fill" style="height:${pct}%"></div>
              <span class="bar-tip">${esc(d.shortDate)}: ${d.attempts} answered, ${d.correct} correct</span>
            </div>
            <span class="bar-x">${esc(label)}</span>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  }

  function progressView() {
    const ov = S.overview();
    const days14 = S.recentDays(14);
    const week = days14.slice(-7);
    const sug = suggestMode();
    const sugMode = MODES[sug.id];
    const weekActive = week.filter(d => d.attempts > 0).length;
    const weekAttempts = week.reduce((a, d) => a + d.attempts, 0);

    const statCards = [
      { icon: 'target', label: 'Accuracy', value: formatPct(ov.accuracy), sub: ov.attempts ? `${ov.correct} of ${ov.attempts} correct` : 'No answers yet' },
      { icon: 'check', label: 'Correct answers', value: ov.correct, sub: `${ov.sessions} session${ov.sessions === 1 ? '' : 's'}` },
      { icon: 'clock', label: 'Time trained', value: S.formatDuration(ov.seconds, { compact: true }), sub: 'Active drill time' },
      { icon: 'flame', label: 'Best streak', value: ov.bestStreak, sub: 'Correct in a row' },
      { icon: 'calendar', label: 'Day streak', value: ov.dayStreak, sub: ov.today.attempts ? 'Active today' : (ov.dayStreak ? 'Practise to extend' : 'Starts with one drill') },
      { icon: 'layers', label: 'Sessions', value: ov.sessions, sub: 'Saved on this device' }
    ].map((c, i) => `<div class="stat-card">
        <div class="stat-top"><span class="stat-icon">${icon(c.icon)}</span><span class="stat-index">${String(i + 1).padStart(2, '0')}</span></div>
        <span class="stat-label">${c.label}</span>
        <strong>${c.value}</strong>
        <small>${c.sub}</small>
      </div>`).join('');

    let streakCopy;
    if (!ov.attempts) streakCopy = 'Your first session starts the streak. Ten focused minutes is plenty.';
    else if (ov.today.attempts && ov.dayStreak > 1) streakCopy = `You have practised ${ov.dayStreak} days in a row. Small daily sessions beat weekend marathons.`;
    else if (ov.today.attempts) streakCopy = 'Day one is in the books. Come back tomorrow to make it two.';
    else if (ov.dayStreak > 0) streakCopy = 'You practised yesterday. A quick drill today keeps the chain alive.';
    else streakCopy = 'Every streak starts with a single drill. Pick one and begin.';

    const skills = MODE_ORDER.map(id => {
      const m = MODES[id];
      const ms = S.modeStats(id);
      const acc = modeAccuracy(ms);
      const cls = ['skill-card', 'tint-' + m.tint];
      if (!ms.attempts) cls.push('is-empty');
      else if (ms.attempts >= 5 && acc < 80) cls.push('is-weak');
      const meta = ms.attempts
        ? `${ms.correct}/${ms.attempts} correct · best streak ${ms.bestStreak} · ${ms.sessions} session${ms.sessions === 1 ? '' : 's'}`
        : 'Not practised yet — give it a try';
      return `<a class="${cls.join(' ')}" href="#/train/${id}">
        ${modeIcon(id, 'mode-icon-sm')}
        <div class="skill-main">
          <div class="skill-title-row"><strong>${esc(m.name)}</strong><span>${ms.attempts ? formatPct(acc) : '—'}</span></div>
          <div class="skill-meta">${meta}</div>
          <div class="skill-bar"><span style="width:${acc || 0}%"></span></div>
        </div>
        <span class="skill-go">${icon('chevron-right')}</span>
      </a>`;
    }).join('');

    const hist = state.stats.history.slice(0, 12);
    const historyHTML = hist.length ? `<div class="table-wrap">
      <table class="history-table">
        <thead><tr><th>Drill</th><th>Result</th><th>Accuracy</th><th>Duration</th><th>Time control</th><th>When</th></tr></thead>
        <tbody>
          ${hist.map(h => {
            const m = MODES[h.mode] || MODES.color;
            const acc = h.attempts ? Math.round((h.correct / h.attempts) * 1000) / 10 : 0;
            return `<tr>
              <td><span class="history-mode">${modeIcon(h.mode, 'mode-icon-sm')}${esc(m.name)}</span></td>
              <td><span class="history-score">${h.correct}/${h.attempts}</span></td>
              <td><span class="history-acc ${accuracyClass(acc)}">${formatPct(acc)}</span></td>
              <td>${S.formatDuration(h.seconds)}</td>
              <td>${esc(h.timeLabel)}</td>
              <td><span class="history-date">${esc(formatWhen(h.at))}</span></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>` : `<div class="empty-state">
        <span class="mode-icon tint-green">${icon('chart')}</span>
        <strong>No sessions yet</strong>
        <p>Finish a drill and it will show up here with your score, accuracy and time.</p>
        <a class="btn btn-primary btn-sm" href="#/train">${icon('play')} Choose a drill</a>
      </div>`;

    return `<div class="view-enter">
      <header class="page-head">
        <div>
          <span class="eyebrow">Your progress</span>
          <h1>Proof of the work.</h1>
          <p>Every answer is saved locally in this browser. Watch accuracy climb, see which skills are strong, and keep your streak alive.</p>
        </div>
      </header>

      <section class="stats-grid" aria-label="Overall statistics">${statCards}</section>

      <section class="progress-grid">
        <article class="card chart-card">
          <div class="chart-head">
            <div><span class="eyebrow no-rule">Last 14 days</span><h2>Practice rhythm</h2></div>
            <div class="chart-legend">
              <span><i class="legend-dot amber"></i>Today</span>
              <span><i class="legend-dot"></i>Correct</span>
              <span><i class="legend-dot track"></i>Bar height = answers</span>
            </div>
          </div>
          ${activityChart(days14)}
        </article>

        <article class="card consistency-card">
          <div class="consistency-top">
            <span class="consistency-flame">${icon('flame')}</span>
            <div>
              <strong>${ov.dayStreak}-day streak</strong>
              <span>${ov.dayStreak === 1 ? 'One day down' : ov.dayStreak > 1 ? 'Days in a row' : 'Start today'}</span>
            </div>
          </div>
          <p>${streakCopy}</p>
          <div class="week-dots" aria-label="Active days in the last seven days">
            ${week.map(d => `<span class="week-dot${d.attempts ? ' is-active' : ''}${d.isToday ? ' is-today' : ''}" title="${esc(d.shortDate)}: ${d.attempts} answered"><i></i>${esc(d.date.toLocaleDateString(undefined, { weekday: 'narrow' }))}</span>`).join('')}
          </div>
          <div class="consistency-meta">
            <span><strong>${weekActive}/7</strong> active days</span>
            <span><strong>${weekAttempts}</strong> answered this week</span>
          </div>
          <a class="btn btn-primary" href="#/train/${sug.id}">${icon('play')} Start ${esc(sugMode.name)}</a>
        </article>
      </section>

      <div class="sub-head">
        <div><h2>Skill breakdown</h2><p>Accuracy per drill, all time. Amber bars mark a skill worth revisiting.</p></div>
      </div>
      <section class="skills-grid">${skills}</section>

      <div class="sub-head">
        <div><h2>Recent sessions</h2><p>${hist.length ? `Showing the latest ${hist.length} of ${state.stats.history.length} saved session${state.stats.history.length === 1 ? '' : 's'}.` : 'Your finished sessions will be listed here.'}</p></div>
      </div>
      <section class="card history-card">${historyHTML}</section>

      <section class="data-card" aria-label="Backup and reset">
        <div class="data-text">
          <strong>${icon('shield')} Your data, your rules</strong>
          <p>Progress lives in this browser's local storage — no account, no server. Export a backup before switching devices or clearing site data; import it to pick up where you left off.</p>
        </div>
        <div class="data-actions">
          <button class="btn btn-secondary btn-sm" type="button" data-action="export-data">${icon('download')} Export backup</button>
          <button class="btn btn-secondary btn-sm" type="button" data-action="import-data">${icon('upload')} Import backup</button>
          <button class="btn btn-danger-ghost btn-sm" type="button" data-action="reset-stats">${icon('trash')} Reset progress</button>
        </div>
      </section>
    </div>`;
  }

  // ---- Guide view -----------------------------------------------------------
  function guideView() {
    const routine = [
      ['2 min', 'color', 'Square Color', 'Warm up the colour rule'],
      ['2 min', 'find', 'Find the Square', 'Coordinates hidden'],
      ['1 min', 'name', 'Name the Square', 'Flip sides halfway'],
      ['2 min', 'diagonals', 'Diagonal Sense', 'Trust colour, check distance'],
      ['2 min', 'moves', 'Piece Moves', 'Start with the knight'],
      ['1 min', 'track', 'Track the Piece', 'Or Position Memory']
    ];
    return `<div class="view-enter">
      <header class="guide-hero">
        <span class="eyebrow">The method</span>
        <h1>How to train blindfold chess.</h1>
        <p>Blindfold chess is the art of holding the board in your head. It is not a gift you are born with — it is a set of small mental maps you build through repetition. The drills in Blindfold follow the classic progression coaches use: know the squares, see the lines, track movement, then hold a position.</p>
      </header>

      <div class="guide-layout">
        <div class="guide-main">
          <section class="guide-block">
            <span class="eyebrow no-rule">A four-week path</span>
            <h2>Build the skill in layers</h2>
            <p>Move on when a drill feels almost automatic, not when the calendar says so. You can always come back and add the board-hiding controls.</p>
            <div class="plan-grid">
              <article class="plan-card">
                <span class="plan-week">Week 1</span>
                <h3>Know every square</h3>
                <p>Square Color, Find the Square and Name the Square. Aim for under two seconds per square with coordinates hidden. Twenty colours right in a row is a good checkpoint.</p>
                <div class="plan-links"><a href="#/train/color">Color</a><a href="#/train/find">Find</a><a href="#/train/name">Name</a></div>
              </article>
              <article class="plan-card">
                <span class="plan-week">Week 2</span>
                <h3>See the lines</h3>
                <p>Diagonal Sense makes bishop geometry automatic. Piece Moves builds knight and slider maps from any square — and makes you list every destination, not just the easy ones.</p>
                <div class="plan-links"><a href="#/train/diagonals">Diagonals</a><a href="#/train/moves">Piece Moves</a></div>
              </article>
              <article class="plan-card">
                <span class="plan-week">Week 3</span>
                <h3>Follow movement</h3>
                <p>Track the Piece chains moves across the board using direction and distance. Follow each move in your head, then check the numbered route on the board.</p>
                <div class="plan-links"><a href="#/train/track">Track the Piece</a><a href="#/train/moves">Piece Moves</a></div>
              </article>
              <article class="plan-card">
                <span class="plan-week">Week 4</span>
                <h3>Hold the picture</h3>
                <p>Position Memory asks you to study a small position, cover the board and recall where a named piece stood. Use harder settings and more pieces as it clicks.</p>
                <div class="plan-links"><a href="#/train/memory">Position Memory</a><a href="#/train/track">Track the Piece</a></div>
              </article>
            </div>
          </section>

          <section class="guide-block">
            <span class="eyebrow no-rule">Rules worth memorising</span>
            <h2>Three shortcuts for the mental board</h2>
            <p>You do not need to memorise 64 separate facts. A handful of rules and landmarks regenerate the whole board.</p>
            <div class="formula-grid">
              <div class="formula-card">
                <span class="formula-tag">Rule 01 · Colour</span>
                <strong>File + rank tells you the colour</strong>
                <p><code>a1</code> is dark. Number files a–h as 1–8: if file + rank is odd, the square is light; if even, dark. <code>e4</code> → 5 + 4 = 9 → light.</p>
              </div>
              <div class="formula-card">
                <span class="formula-tag">Rule 02 · Knights</span>
                <strong>Every knight move changes colour</strong>
                <p>A knight always lands on the opposite colour. Use it as a free check: if your destination has the same colour as the start, it cannot be a knight move.</p>
              </div>
              <div class="formula-card">
                <span class="formula-tag">Rule 03 · Diagonals</span>
                <strong>Equal file gap and rank gap</strong>
                <p>Two squares share a diagonal only when <code>|Δfile| = |Δrank|</code>. Same colour is necessary but not enough — c1 and h6 both move 5 files and 5 ranks, so yes.</p>
              </div>
            </div>
          </section>

          <section class="guide-block">
            <span class="eyebrow no-rule">Make every rep count</span>
            <h2>Habits that speed up visualisation</h2>
            <ul class="tip-list">
              <li>${icon('check')}<span><strong>Hide the coordinates as soon as you can.</strong> Then flip to Black's view. If you can still read the board off the labels, you are training the labels, not your memory.</span></li>
              <li>${icon('check')}<span><strong>Say it out loud.</strong> “e4, light.” Naming the square while you answer strengthens the verbal map that blindfold chess depends on.</span></li>
              <li>${icon('check')}<span><strong>Little and often.</strong> Ten focused minutes every day beats an hour once a week. Use a 3–5 minute timer and stop while you are still sharp.</span></li>
              <li>${icon('check')}<span><strong>Anchor first, count second.</strong> Use a1, h1, a8, h8 and the centre as landmarks. Count files and ranks from the nearest one instead of starting from zero.</span></li>
              <li>${icon('check')}<span><strong>Let the board go white.</strong> In colour, diagonals and tracking drills the board is optional — hide it and solve with your mind's eye. In Position Memory the board covers itself.</span></li>
              <li>${icon('check')}<span><strong>Pause on mistakes.</strong> A wrong answer shows the reason. Spend two seconds picturing it before the next question arrives.</span></li>
            </ul>
          </section>

          <section class="guide-block">
            <span class="eyebrow no-rule">Using the trainer</span>
            <h2>Board, coordinates and time controls</h2>
            <ul class="tip-list">
              <li>${icon('eye-off')}<span><strong>Board toggle:</strong> covers the board white. In drills that need the board (Find, Name, Piece Moves) hiding it pauses the session until you reveal it again; in colour, diagonal and tracking drills you can keep playing with the board covered.</span></li>
              <li>${icon('hash')}<span><strong>Coordinates toggle:</strong> hides the file and rank labels around the board so you cannot read answers from the edge.</span></li>
              <li>${icon('flip')}<span><strong>Flip:</strong> switches between White's and Black's view. Try a whole round from each side — most players are surprised by how much harder Black's view feels at first.</span></li>
              <li>${icon('stopwatch')}<span><strong>Time control:</strong> choose a preset, go untimed, or enter any custom time from 10 seconds to 60 minutes. Each drill remembers its own settings.</span></li>
            </ul>
          </section>
        </div>

        <aside class="guide-aside">
          <section class="routine-card">
            <span class="eyebrow no-rule">Daily routine</span>
            <h2>Ten focused minutes</h2>
            <p>A balanced warm-up that touches every stage of blindfold vision.</p>
            <ol class="routine-list">
              ${routine.map(([time, id, name, note]) => `<li>
                <span class="routine-time">${time}</span>
                <div><a href="#/train/${id}">${name}</a><small>${note}</small></div>
              </li>`).join('')}
            </ol>
            <a class="btn btn-primary btn-block" href="#/train/color">${icon('play')} Start the warm-up</a>
          </section>
          <div class="aside-quote">
            <blockquote>“Do not try to see the whole board at once. Learn to see one square clearly, then two, then a line.”</blockquote>
            <cite>The blindfold training principle</cite>
          </div>
        </aside>
      </div>
    </div>`;
  }

  // ---- Data tools -----------------------------------------------------------
  function exportData() {
    try {
      const payload = S.exportData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `blindfold-backup-${S.todayKey()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      global.setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast('Backup downloaded', { icon: 'download' });
    } catch (e) {
      toast('Could not create the backup', { icon: 'x' });
    }
  }

  function openImportConfirm(obj, filename) {
    const data = obj && obj.data ? obj.data : obj;
    const st = data && data.stats ? data.stats : {};
    const attempts = Number(st.attempts) || 0;
    const sessions = Number(st.sessions) || 0;
    pendingImport = obj;
    openModal(`
      <div class="modal-card modal-sm" role="dialog" aria-modal="true" aria-labelledby="importTitle">
        <div class="modal-icon green">${icon('upload')}</div>
        <div class="modal-head"><div><span class="eyebrow no-rule">Import backup</span><h2 id="importTitle">Replace your progress?</h2></div></div>
        <p><strong>${esc(filename)}</strong> contains ${attempts} answer${attempts === 1 ? '' : 's'} across ${sessions} session${sessions === 1 ? '' : 's'}. Importing replaces your current stats, preferences and display settings.</p>
        <div class="modal-actions">
          <button class="btn btn-secondary" type="button" data-action="close-modal">Cancel</button>
          <button class="btn btn-primary" type="button" data-action="confirm-import" data-autofocus>${icon('upload')} Import &amp; replace</button>
        </div>
      </div>`, { type: 'import' });
  }

  function confirmImport() {
    if (!pendingImport) { closeModal(); return; }
    const ok = S.importData(pendingImport);
    closeModal();
    if (!ok) { toast('That backup file is not valid', { icon: 'x' }); return; }
    updateHeaderUI();
    navigateTo('#/progress', true);
    toast('Backup restored — welcome back!', { icon: 'check' });
  }

  function openResetModal() {
    openModal(`
      <div class="modal-card modal-sm" role="dialog" aria-modal="true" aria-labelledby="resetTitle">
        <div class="modal-icon danger">${icon('trash')}</div>
        <div class="modal-head"><div><span class="eyebrow no-rule">Reset progress</span><h2 id="resetTitle">Clear all stats?</h2></div></div>
        <p>This removes every saved answer, session history and streak from this browser. Your settings, time controls and drill preferences stay. This cannot be undone — export a backup first if you might want it later.</p>
        <div class="modal-actions">
          <button class="btn btn-secondary" type="button" data-action="close-modal">Keep my stats</button>
          <button class="btn btn-danger" type="button" data-action="confirm-reset-stats">${icon('trash')} Reset everything</button>
        </div>
      </div>`, { type: 'reset' });
  }

  // ---- Router ---------------------------------------------------------------
  let currentView = { name: 'dashboard' };

  function parseRoute() {
    const raw = (global.location.hash || '').replace(/^#\/?/, '');
    const parts = raw.split('?')[0].split('/').filter(Boolean).map(p => {
      try { return decodeURIComponent(p); } catch (e) { return p; }
    });
    if (!parts.length) return { name: 'dashboard' };
    if (parts[0] === 'train') {
      if (parts[1] && MODES[parts[1]]) return { name: 'session', mode: parts[1] };
      return { name: 'library' };
    }
    if (parts[0] === 'progress') return { name: 'progress' };
    if (parts[0] === 'guide') return { name: 'guide' };
    return { name: 'dashboard' };
  }

  function updateNav(navKey) {
    document.querySelectorAll('[data-nav]').forEach(a => {
      a.classList.toggle('is-active', a.dataset.nav === navKey);
      if (a.dataset.nav === navKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  function renderStaticView(route) {
    const app = $('#app');
    if (route.name === 'train') route = { name: 'library' };
    let html, title;
    if (route.name === 'library') { html = libraryView(); title = 'Training Library — Blindfold'; }
    else if (route.name === 'progress') { html = progressView(); title = 'Progress — Blindfold'; }
    else if (route.name === 'guide') { html = guideView(); title = 'Training Guide — Blindfold'; }
    else { html = dashboardView(); title = 'Blindfold — Blind Chess Trainer'; }
    app.innerHTML = html;
    document.title = title;
    if (route.name === 'progress') {
      // On narrow screens the 14-day chart scrolls sideways; start at the most recent days.
      const chart = app.querySelector('.chart-scroll');
      if (chart && chart.scrollWidth > chart.clientWidth + 4) chart.scrollLeft = chart.scrollWidth;
    }
  }

  function handleRoute() {
    closeModal();
    const route = parseRoute();
    const trainer = global.BFTrainer;
    if (trainer && trainer.hasSession()) {
      const keep = route.name === 'session' && route.mode === trainer.sessionMode();
      if (!keep) trainer.leaveSession();
    }
    currentView = route;
    updateNav((route.name === 'session' || route.name === 'library') ? 'train' : route.name === 'dashboard' ? 'home' : route.name);
    if (route.name === 'session') {
      if (trainer) trainer.enterSession(route.mode);
    } else {
      renderStaticView(route);
      const app = $('#app');
      global.scrollTo(0, 0);
      try { app.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  let navigating = false;
  function navigateTo(hash, replace) {
    if (navigating) return;
    if (replace && global.history && global.history.replaceState) {
      global.history.replaceState(null, '', hash);
      handleRoute();
      return;
    }
    if (global.location.hash === hash) { handleRoute(); return; }
    navigating = true;
    global.location.hash = hash;
  }

  // ---- Global events --------------------------------------------------------
  function onDocumentClick(e) {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action;
    switch (action) {
      case 'modal-backdrop':
        if (e.target === el) closeModal();
        return;
      case 'close-modal':
        closeModal();
        return;
      case 'set-theme': setTheme(el.dataset.value); return;
      case 'set-sound': {
        const next = el.dataset.value === 'on';
        S.updateSettings({ sound: next });
        updateHeaderUI();
        if (next) Sound.play('tap');
        return;
      }
      case 'set-goal': {
        const goal = Number(el.dataset.value);
        if ([30, 60, 100, 150].includes(goal)) {
          S.updateSettings({ dailyGoal: goal });
          updateHeaderUI();
          if (currentView.name === 'dashboard' || currentView.name === 'progress') renderStaticView(currentView);
        }
        return;
      }
      case 'export-data': exportData(); return;
      case 'import-data': { const f = $('#importFile'); if (f) { f.value = ''; f.click(); } return; }
      case 'reset-stats': openResetModal(); return;
      case 'confirm-reset-stats': {
        S.resetStats();
        closeModal();
        toast('Progress reset — fresh start', { icon: 'refresh' });
        navigateTo('#/progress', true);
        return;
      }
      case 'confirm-import': confirmImport(); return;
      case 'confirm-end-session': {
        closeModal();
        if (global.BFTrainer) global.BFTrainer.confirmEnd();
        return;
      }
      default:
        if (global.BFTrainer && global.BFTrainer.handleAction) global.BFTrainer.handleAction(action, el, e);
    }
  }

  function onDocumentKeydown(e) {
    if (e.key === 'Escape' && activeModal) {
      e.preventDefault();
      closeModal();
      return;
    }
    if (global.BFTrainer && global.BFTrainer.handleKeydown) global.BFTrainer.handleKeydown(e);
  }

  function onImportFile(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast('That file is too large to be a Blindfold backup', { icon: 'x' }); return; }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(String(reader.result));
        const data = obj && obj.app === 'blindfold' && obj.data ? obj.data : obj;
        if (!data || typeof data !== 'object' || (!data.stats && !data.settings)) throw new Error('bad shape');
        openImportConfirm(obj, file.name);
      } catch (err) {
        toast('That file is not a valid Blindfold backup', { icon: 'x' });
      }
    };
    reader.onerror = () => toast('Could not read that file', { icon: 'x' });
    reader.readAsText(file);
  }

  function onHashChange() {
    navigating = false;
    handleRoute();
  }

  function init() {
    const soundBtn = $('#soundToggle');
    const themeBtn = $('#themeToggle');
    const settingsBtn = $('#settingsBtn');
    if (soundBtn) soundBtn.addEventListener('click', toggleSound);
    if (themeBtn) themeBtn.addEventListener('click', () => setTheme(state.settings.theme === 'dark' ? 'light' : 'dark'));
    if (settingsBtn) settingsBtn.addEventListener('click', openSettingsModal);
    const fileInput = $('#importFile');
    if (fileInput) fileInput.addEventListener('change', onImportFile);
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('keydown', onDocumentKeydown);
    global.addEventListener('hashchange', onHashChange);
    global.addEventListener('beforeunload', e => {
      if (global.BFTrainer && global.BFTrainer.isInProgress()) { e.preventDefault(); e.returnValue = ''; }
    });
    updateHeaderUI();
    handleRoute();
    registerServiceWorker();
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    const local = global.location.hostname === 'localhost' || global.location.hostname === '127.0.0.1';
    if (global.location.protocol !== 'https:' && !local) return;
    global.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  // ---- Public shell API (used by trainer.js) --------------------------------
  global.BFUI = {
    C, S, state, MODES, MODE_ORDER, TIME_PRESETS, Sound,
    $, esc, icon, pieceImg, modeIcon, formatPct, formatWhen, modeAccuracy, accuracyClass, randInt,
    toast, openModal, closeModal, hasModal, activeModalType: () => activeModal,
    updateHeaderUI, openSettingsModal, miniBoard, modePreview, suggestMode,
    handleRoute, navigateTo, init,
    currentView: () => currentView,
    refreshAfterImport() { updateHeaderUI(); handleRoute(); }
  };

  // ---- Boot -----------------------------------------------------------------
  S.load();
  // Deferred scripts run while readyState is still "interactive" and before
  // DOMContentLoaded, so wait for it to make sure trainer.js has also loaded.
  if (document.readyState === 'complete') init();
  else document.addEventListener('DOMContentLoaded', init);
})(window);
