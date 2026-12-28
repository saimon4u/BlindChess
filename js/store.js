/* Blindfold — local persistence, settings and progress statistics. */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'blindfold.v1';
  const EXPORT_VERSION = 1;
  const MODE_IDS = ['color', 'find', 'name', 'diagonals', 'moves', 'track', 'memory'];

  function defaultTime(seconds) {
    return { type: 'timed', seconds: seconds };
  }

  function defaultPrefs() {
    return {
      color: { time: defaultTime(180) },
      find: { time: defaultTime(180) },
      name: { time: defaultTime(180) },
      diagonals: { time: defaultTime(180) },
      moves: { time: defaultTime(300), piece: 'any', placement: 'random' },
      track: { time: defaultTime(300), piece: 'any', length: 'medium' },
      memory: { time: defaultTime(300), pieces: 6, study: 8 }
    };
  }

  function defaultState() {
    return {
      version: 1,
      settings: {
        theme: 'light',
        boardVisible: true,
        coordsVisible: true,
        flipped: false,
        sound: true,
        dailyGoal: 60
      },
      prefs: defaultPrefs(),
      stats: emptyStats()
    };
  }

  function emptyStats() {
    return {
      attempts: 0,
      correct: 0,
      seconds: 0,
      sessions: 0,
      bestStreak: 0,
      days: {},
      modes: {},
      history: []
    };
  }

  function emptyMode() {
    return {
      attempts: 0, correct: 0, seconds: 0, sessions: 0,
      bestScore: 0, bestStreak: 0, bestAccuracy: null, lastPlayedAt: null
    };
  }

  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function num(v, fallback) { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : (fallback || 0); }

  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  /** Merge loaded data over defaults defensively so older / hand-edited saves work. */
  function sanitize(raw) {
    const base = defaultState();
    if (!isObj(raw)) return base;
    if (isObj(raw.settings)) {
      const s = raw.settings;
      if (s.theme === 'dark' || s.theme === 'light') base.settings.theme = s.theme;
      ['boardVisible', 'coordsVisible', 'flipped', 'sound'].forEach(k => { if (typeof s[k] === 'boolean') base.settings[k] = s[k]; });
      if ([30, 60, 100, 150].includes(Number(s.dailyGoal))) base.settings.dailyGoal = Number(s.dailyGoal);
    }
    if (isObj(raw.prefs)) {
      MODE_IDS.forEach(id => {
        const rp = raw.prefs[id];
        if (!isObj(rp)) return;
        const dp = base.prefs[id];
        if (isObj(rp.time)) {
          const type = rp.time.type === 'untimed' ? 'untimed' : 'timed';
          const seconds = Math.min(3600, Math.max(10, Math.round(num(rp.time.seconds, dp.time.seconds))));
          dp.time = { type: type, seconds: seconds };
        }
        if (id === 'moves') {
          if (['any', 'n', 'b', 'r', 'q', 'k', 'p'].includes(rp.piece)) dp.piece = rp.piece;
          if (['random', 'manual'].includes(rp.placement)) dp.placement = rp.placement;
        }
        if (id === 'track') {
          if (['any', 'n', 'b', 'r', 'q'].includes(rp.piece)) dp.piece = rp.piece;
          if (['short', 'medium', 'long'].includes(rp.length)) dp.length = rp.length;
        }
        if (id === 'memory') {
          if ([4, 6, 8].includes(Number(rp.pieces))) dp.pieces = Number(rp.pieces);
          if ([5, 8, 12].includes(Number(rp.study))) dp.study = Number(rp.study);
        }
      });
    }
    if (isObj(raw.stats)) {
      const rs = raw.stats, st = base.stats;
      st.attempts = num(rs.attempts); st.correct = Math.min(st.attempts, num(rs.correct));
      st.seconds = num(rs.seconds); st.sessions = num(rs.sessions); st.bestStreak = num(rs.bestStreak);
      if (isObj(rs.days)) {
        Object.keys(rs.days).forEach(k => {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !isObj(rs.days[k])) return;
          const d = rs.days[k];
          st.days[k] = { attempts: num(d.attempts), correct: Math.min(num(d.attempts), num(d.correct)), seconds: num(d.seconds), sessions: num(d.sessions) };
        });
      }
      if (isObj(rs.modes)) {
        Object.keys(rs.modes).forEach(k => {
          if (!MODE_IDS.includes(k) || !isObj(rs.modes[k])) return;
          const m = rs.modes[k];
          st.modes[k] = {
            attempts: num(m.attempts), correct: Math.min(num(m.attempts), num(m.correct)),
            seconds: num(m.seconds), sessions: num(m.sessions), bestScore: num(m.bestScore),
            bestStreak: num(m.bestStreak),
            bestAccuracy: m.bestAccuracy === null || m.bestAccuracy === undefined ? null : Math.min(100, num(m.bestAccuracy)),
            lastPlayedAt: typeof m.lastPlayedAt === 'string' ? m.lastPlayedAt : null
          };
        });
      }
      if (Array.isArray(rs.history)) {
        st.history = rs.history.filter(isObj).slice(0, 80).map(h => ({
          id: String(h.id || Math.random().toString(36).slice(2)),
          mode: MODE_IDS.includes(h.mode) ? h.mode : 'color',
          at: typeof h.at === 'string' ? h.at : new Date().toISOString(),
          seconds: num(h.seconds), attempts: num(h.attempts), correct: num(h.correct),
          score: num(h.score), accuracy: Math.min(100, num(h.accuracy)),
          bestStreak: num(h.bestStreak), timeLabel: String(h.timeLabel || 'Untimed')
        }));
      }
    }
    return base;
  }

  let state = defaultState();
  let available = true;

  function load() {
    let next;
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      next = raw ? sanitize(JSON.parse(raw)) : defaultState();
    } catch (err) {
      console.warn('Blindfold: could not read saved data, starting fresh.', err);
      next = defaultState();
    }
    // Mutate in place so references captured before load() (e.g. BFUI.state) stay valid.
    Object.keys(state).forEach(k => { delete state[k]; });
    Object.assign(state, next);
    return state;
  }

  function persist() {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      available = true;
      return true;
    } catch (err) {
      console.warn('Blindfold: localStorage is unavailable; progress will not persist.', err);
      available = false;
      return false;
    }
  }

  function getState() { return state; }
  function isAvailable() { return available; }

  function updateSettings(patch) {
    Object.assign(state.settings, patch);
    persist();
    return state.settings;
  }

  function updatePref(mode, patch) {
    if (!state.prefs[mode]) return;
    Object.assign(state.prefs[mode], patch);
    persist();
    return state.prefs[mode];
  }

  // ---- Dates (local timezone) ---------------------------------------------

  function pad2(n) { return String(n).padStart(2, '0'); }
  function dayKey(d) {
    const dt = d instanceof Date ? d : new Date(d);
    return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
  }
  function todayKey() { return dayKey(new Date()); }
  function addDays(date, delta) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + delta);
    return d;
  }

  function formatDuration(seconds, opts) {
    const s = Math.max(0, Math.round(seconds));
    const o = opts || {};
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    if (o.compact) {
      if (h > 0) return `${h}h ${m}m`;
      if (m > 0) return `${m}m ${sec}s`;
      return `${sec}s`;
    }
    if (h > 0) return `${h}:${pad2(m)}:${pad2(sec)}`;
    return `${pad2(m)}:${pad2(sec)}`;
  }

  function timeLabel(time) {
    if (!time || time.type === 'untimed') return 'Untimed';
    return formatDuration(time.seconds);
  }

  // ---- Recording -----------------------------------------------------------

  /**
   * Save one finished session.
   * result: { mode, startedAt, endedAt, durationSec, attempts, correct,
   *           score, bestStreak, timeLabel, timeType }
   */
  function recordSession(result) {
    const attempts = Math.max(0, Math.round(result.attempts || 0));
    if (!attempts) return null;
    const correct = Math.min(attempts, Math.max(0, Math.round(result.correct || 0)));
    const seconds = Math.max(0, Math.round(result.durationSec || 0));
    const accuracy = attempts ? Math.round((correct / attempts) * 1000) / 10 : 0;
    const now = new Date();
    const key = dayKey(now);
    const modeId = MODE_IDS.includes(result.mode) ? result.mode : 'color';
    const st = state.stats;

    st.attempts += attempts; st.correct += correct; st.seconds += seconds; st.sessions += 1;
    st.bestStreak = Math.max(st.bestStreak || 0, Math.round(result.bestStreak || 0));

    const day = st.days[key] || (st.days[key] = { attempts: 0, correct: 0, seconds: 0, sessions: 0 });
    day.attempts += attempts; day.correct += correct; day.seconds += seconds; day.sessions += 1;

    const mode = st.modes[modeId] || (st.modes[modeId] = emptyMode());
    mode.attempts += attempts; mode.correct += correct; mode.seconds += seconds; mode.sessions += 1;
    mode.bestScore = Math.max(mode.bestScore || 0, correct);
    mode.bestStreak = Math.max(mode.bestStreak || 0, Math.round(result.bestStreak || 0));
    const minAttempts = modeId === 'memory' ? 3 : 5;
    if (attempts >= minAttempts) mode.bestAccuracy = Math.max(mode.bestAccuracy === null ? 0 : mode.bestAccuracy, accuracy);
    mode.lastPlayedAt = now.toISOString();

    const entry = {
      id: `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      mode: modeId, at: now.toISOString(), seconds, attempts, correct,
      score: correct, accuracy, bestStreak: Math.round(result.bestStreak || 0),
      timeLabel: result.timeLabel || 'Untimed'
    };
    st.history.unshift(entry);
    if (st.history.length > 80) st.history.length = 80;
    persist();
    return entry;
  }

  function resetStats() {
    state.stats = emptyStats();
    persist();
  }

  function exportData() {
    return {
      app: 'blindfold',
      version: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      data: clone({ settings: state.settings, prefs: state.prefs, stats: state.stats })
    };
  }

  /** Import a previously exported JSON object. Returns true on success. */
  function importData(obj) {
    let data = obj;
    if (isObj(obj) && obj.app === 'blindfold' && isObj(obj.data)) data = obj.data;
    if (!isObj(data) || (!isObj(data.stats) && !isObj(data.settings))) return false;
    const clean = sanitize(data);
    state.settings = clean.settings;
    state.prefs = clean.prefs;
    state.stats = clean.stats;
    persist();
    return true;
  }

  // ---- Derived statistics --------------------------------------------------

  function dayStreak(referenceDate) {
    const ref = referenceDate || new Date();
    let cursor = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
    if (!(state.stats.days[dayKey(cursor)] && state.stats.days[dayKey(cursor)].attempts > 0)) {
      cursor = addDays(cursor, -1);
    }
    let streak = 0;
    while (state.stats.days[dayKey(cursor)] && state.stats.days[dayKey(cursor)].attempts > 0) {
      streak++;
      cursor = addDays(cursor, -1);
    }
    return streak;
  }

  function overview() {
    const st = state.stats;
    const today = st.days[todayKey()] || { attempts: 0, correct: 0, seconds: 0, sessions: 0 };
    const goal = state.settings.dailyGoal || 60;
    return {
      attempts: st.attempts, correct: st.correct, seconds: st.seconds, sessions: st.sessions,
      accuracy: st.attempts ? Math.round((st.correct / st.attempts) * 1000) / 10 : null,
      bestStreak: st.bestStreak || 0,
      dayStreak: dayStreak(),
      today,
      goal,
      goalPct: Math.min(100, Math.round((today.correct / goal) * 100)),
      goalMet: today.correct >= goal
    };
  }

  /** Last n calendar days, oldest first. */
  function recentDays(n) {
    const out = [];
    const now = new Date();
    for (let i = n - 1; i >= 0; i--) {
      const d = addDays(now, -i);
      const key = dayKey(d);
      const rec = state.stats.days[key] || { attempts: 0, correct: 0, seconds: 0, sessions: 0 };
      out.push({
        key, date: d, attempts: rec.attempts, correct: rec.correct, seconds: rec.seconds, sessions: rec.sessions,
        label: d.toLocaleDateString(undefined, { weekday: 'short' }),
        shortDate: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        isToday: i === 0
      });
    }
    return out;
  }

  function modeStats(modeId) {
    return state.stats.modes[modeId] || emptyMode();
  }

  global.BFStore = {
    STORAGE_KEY, MODE_IDS,
    load, persist, getState, isAvailable, updateSettings, updatePref,
    recordSession, resetStats, exportData, importData,
    overview, recentDays, modeStats, dayStreak,
    dayKey, todayKey, addDays, formatDuration, timeLabel, emptyMode
  };
})(typeof window !== 'undefined' ? window : globalThis);
