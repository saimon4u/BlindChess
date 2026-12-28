/* Blindfold — pure chess board-vision helpers (no DOM, no dependencies). */
(function (global) {
  'use strict';

  const FILES = 'abcdefgh';
  const RANKS = '12345678';
  const ALL_SQUARES = [];
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) ALL_SQUARES.push(FILES[f] + RANKS[r]);

  const PIECE_NAMES = {
    k: 'King', q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight', p: 'Pawn'
  };
  const PIECE_LETTERS = { k: 'K', q: 'Q', r: 'R', b: 'B', n: 'N', p: 'P' };
  const PIECE_ORDER = ['n', 'b', 'r', 'q', 'k', 'p'];

  const KNIGHT_JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const KING_STEPS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const BISHOP_DIRS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const ROOK_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const QUEEN_DIRS = BISHOP_DIRS.concat(ROOK_DIRS);

  function parseSquare(sq) {
    if (typeof sq !== 'string') return null;
    const s = sq.trim().toLowerCase();
    if (!/^[a-h][1-8]$/.test(s)) return null;
    return { f: FILES.indexOf(s[0]), r: Number(s[1]) - 1, sq: s };
  }

  function normalizeSquare(input) {
    const p = parseSquare(input);
    return p ? p.sq : null;
  }

  function toSquare(f, r) {
    if (f < 0 || f > 7 || r < 0 || r > 7) return null;
    return FILES[f] + RANKS[r];
  }

  /** True for a light square. a1 is dark, h1 is light. */
  function isLight(sq) {
    const p = parseSquare(sq);
    if (!p) return null;
    return (p.f + p.r) % 2 === 1;
  }

  function squareColor(sq) {
    const light = isLight(sq);
    return light === null ? null : light ? 'light' : 'dark';
  }

  function squareAria(sq) {
    const p = parseSquare(sq);
    if (!p) return '';
    return `${p.sq}, ${isLight(p.sq) ? 'light' : 'dark'} square`;
  }

  function shuffle(arr, rng) {
    const a = arr.slice();
    const rand = rng || Math.random;
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pick(arr, rng) {
    return arr[Math.floor((rng || Math.random)() * arr.length)];
  }

  /** All squares a piece can move to / cover on an otherwise empty board. */
  function pieceMoves(type, from, color) {
    const p = parseSquare(from);
    if (!p || !PIECE_LETTERS[type]) return [];
    const out = [];
    const add = (f, r) => { const s = toSquare(f, r); if (s) out.push(s); };
    const slide = (dirs) => {
      for (const [df, dr] of dirs) {
        let f = p.f + df, r = p.r + dr;
        while (f >= 0 && f < 8 && r >= 0 && r < 8) { out.push(FILES[f] + RANKS[r]); f += df; r += dr; }
      }
    };

    if (type === 'n') {
      for (const [df, dr] of KNIGHT_JUMPS) add(p.f + df, p.r + dr);
    } else if (type === 'k') {
      for (const [df, dr] of KING_STEPS) add(p.f + df, p.r + dr);
    } else if (type === 'b') {
      slide(BISHOP_DIRS);
    } else if (type === 'r') {
      slide(ROOK_DIRS);
    } else if (type === 'q') {
      slide(QUEEN_DIRS);
    } else if (type === 'p') {
      // Vision drill on an empty board: pushes + diagonal captures.
      const dir = color === 'b' ? -1 : 1;
      const startRank = color === 'b' ? 6 : 1;
      const promotionRank = color === 'b' ? 0 : 7;
      add(p.f, p.r + dir);
      if (p.r === startRank && p.r + dir >= 0 && p.r + dir < 8) add(p.f, p.r + 2 * dir);
      if (p.r !== promotionRank) {
        add(p.f - 1, p.r + dir);
        add(p.f + 1, p.r + dir);
      }
    }
    // Stable board order (rank 8 → 1, file a → h) for readable lists.
    const order = new Map(ALL_SQUARES.map((s, i) => [s, i]));
    return out.filter((s, i, a) => a.indexOf(s) === i).sort((a, b) => order.get(a) - order.get(b));
  }

  function pieceLabel(type, color) {
    return `${color === 'b' ? 'Black' : 'White'} ${PIECE_NAMES[type].toLowerCase()}`;
  }

  function pieceFile(type, color) {
    return `${color === 'b' ? 'b' : 'w'}${PIECE_LETTERS[type]}`;
  }

  /** Short chess-style notation for the prompt, e.g. "♞e4" or "♙e2". */
  function pieceGlyph(type, color) {
    const glyphs = {
      w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
      b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
    };
    return glyphs[color === 'b' ? 'b' : 'w'][type] || '';
  }

  function isDiagonal(a, b) {
    const pa = parseSquare(a), pb = parseSquare(b);
    if (!pa || !pb || pa.sq === pb.sq) return false;
    return Math.abs(pa.f - pb.f) === Math.abs(pa.r - pb.r);
  }

  // ---- Random question generators -----------------------------------------

  function randomSquare(rng) { return pick(ALL_SQUARES, rng); }

  /** Two random distinct squares, optionally drawn from a pool. */
  function randomPair(rng, pool) {
    const p = pool || ALL_SQUARES;
    let a = pick(p, rng), b = pick(p, rng), guard = 0;
    while (b === a && guard++ < 40) b = pick(p, rng);
    return [a, b];
  }

  function generateDiagonalQuestion(rng) {
    const rand = rng || Math.random;
    const wantDiagonal = rand() < 0.5;
    if (wantDiagonal) {
      let a, b, guard = 0;
      do {
        a = randomSquare(rand);
        const pa = parseSquare(a);
        const dirs = shuffle(BISHOP_DIRS, rand);
        // Prefer a diagonal with at least two steps available, then fall back.
        let chosen = null;
        for (const [df, dr] of dirs) {
          const f2 = pa.f + df, r2 = pa.r + dr;
          if (!toSquare(f2, r2)) continue;
          if (!chosen || rand() < 0.5) chosen = [df, dr];
        }
        if (!chosen) { guard++; continue; }
        const maxSteps = Math.min(
          chosen[0] > 0 ? 7 - pa.f : pa.f,
          chosen[1] > 0 ? 7 - pa.r : pa.r
        );
        const steps = 1 + Math.floor(rand() * maxSteps);
        b = toSquare(pa.f + chosen[0] * steps, pa.r + chosen[1] * steps);
      } while ((!a || !b || !isDiagonal(a, b)) && guard++ < 30);
      return { a, b, answer: true };
    }

    // Not on a diagonal: half the time pick a sneaky same-colour pair.
    let a, b, guard = 0;
    do {
      const sameColor = rand() < 0.72;
      a = randomSquare(rand);
      if (sameColor) {
        const pool = ALL_SQUARES.filter(s => isLight(s) === isLight(a) && s !== a && !isDiagonal(a, s));
        b = pick(pool, rand);
      } else {
        b = randomSquare(rand);
      }
    } while ((!b || a === b || isDiagonal(a, b)) && guard++ < 40);
    if (!a || !b || isDiagonal(a, b)) { a = 'a1'; b = 'c4'; } // deterministic safe fallback
    return { a, b, answer: false };
  }

  const KNIGHT_DIST = (function () {
    const dist = {};
    const moves = {};
    for (const s of ALL_SQUARES) moves[s] = pieceMoves('n', s);
    for (const s of ALL_SQUARES) {
      dist[s] = { [s]: 0 };
      const q = [s];
      while (q.length) {
        const cur = q.shift();
        for (const nx of moves[cur]) {
          if (dist[s][nx] === undefined) { dist[s][nx] = dist[s][cur] + 1; q.push(nx); }
        }
      }
    }
    return dist;
  })();

  function knightDistance(a, b) {
    const pa = normalizeSquare(a), pb = normalizeSquare(b);
    if (!pa || !pb) return null;
    return KNIGHT_DIST[pa][pb];
  }

  /** Is there a legal move of this piece from → to on an empty board? */
  function isPieceMove(type, color, from, to) {
    return pieceMoves(type, from, color).includes(to);
  }

  /**
   * Generate a track-the-piece path: start square + a sequence of legal
   * destination squares. Avoids revisiting squares when alternatives exist.
   */
  function generateTrack(opts, rng) {
    const rand = rng || Math.random;
    const o = opts || {};
    const type = o.piece && o.piece !== 'any' ? o.piece : pick(['n', 'b', 'r', 'q'], rand);
    const steps = Math.max(1, o.steps || 3);
    let start, path = null;
    for (let attempt = 0; attempt < 80 && !path; attempt++) {
      start = randomSquare(rand);
      if (type === 'p') start = toSquare(parseSquare(start).f, 1 + Math.floor(rand() * 6));
      let cur = start;
      const visited = new Set([start]);
      const seq = [];
      let ok = true;
      for (let i = 0; i < steps; i++) {
        let options = pieceMoves(type, cur, 'w').filter(s => !visited.has(s));
        if (!options.length) options = pieceMoves(type, cur, 'w').filter(s => s !== cur);
        if (!options.length) { ok = false; break; }
        // For sliders, avoid always taking tiny steps; all destinations remain legal.
        const next = pick(options, rand);
        seq.push(next);
        visited.add(next);
        cur = next;
      }
      if (ok && seq.length === steps) path = seq;
    }
    if (!path) {
      // Pathological fallback: a knight walk never gets stuck for long.
      const t = ['n', 'b', 'r', 'q'].includes(type) ? type : 'n';
      start = 'b1'; let cur = start; path = [];
      for (let i = 0; i < steps; i++) {
        const opts2 = pieceMoves(t, cur, 'w').filter(s => !path.includes(s) && s !== start);
        const nx = opts2.length ? pick(opts2, rand) : pick(pieceMoves(t, cur, 'w'), rand);
        path.push(nx); cur = nx;
      }
      return { piece: t, start, steps: path, final: path[path.length - 1] };
    }
    return { piece: type, start, steps: path, final: path[path.length - 1] };
  }

  const TRACK_LENGTHS = {
    short: { label: 'Short', min: 2, max: 3, hint: '2–3 moves' },
    medium: { label: 'Medium', min: 3, max: 5, hint: '3–5 moves' },
    long: { label: 'Long', min: 5, max: 7, hint: '5–7 moves' }
  };

  function describeStep(df, dr) {
    const af = Math.abs(df), ar = Math.abs(dr);
    const ns = dr > 0 ? 'north' : 'south';
    const ew = df > 0 ? 'east' : 'west';
    let text;
    if (af && ar) {
      if (af === ar) text = `${af} ${ns}${ew}`;
      else text = `${ar} ${ns}, ${af} ${ew}`;
    } else if (ar) {
      text = `${ar} ${ns}`;
    } else {
      text = `${af} ${ew}`;
    }
    return text;
  }

  /**
   * A direction-based move sequence for Track the Piece: start square plus
   * legal steps described with directions ("3 northeast", "2 north, 1 east").
   * The landing square is never shown in the prompt.
   */
  function generateMoveSequence(pieceChoice, steps, rng) {
    const rand = rng || Math.random;
    const type = pieceChoice && pieceChoice !== 'any' ? pieceChoice : pick(['n', 'b', 'r', 'q'], rand);
    const wanted = Math.max(1, steps);
    for (let attempt = 0; attempt < 120; attempt++) {
      const start = randomSquare(rand);
      let cur = start;
      const visited = new Set([start]);
      const path = [];
      let ok = true;
      for (let i = 0; i < wanted; i++) {
        let options = pieceMoves(type, cur, 'w').filter(s => !visited.has(s));
        if (!options.length) options = pieceMoves(type, cur, 'w').filter(s => s !== cur);
        if (!options.length) { ok = false; break; }
        const next = pick(options, rand);
        const a = parseSquare(cur), b = parseSquare(next);
        const df = b.f - a.f, dr = b.r - a.r;
        path.push({ from: cur, to: next, df, dr, text: describeStep(df, dr) });
        visited.add(next);
        cur = next;
      }
      if (ok && path.length === wanted) return { piece: type, start, path, final: cur };
    }
    // Practically unreachable fallback: a fixed knight hop on the central board.
    const chain = ['d4', 'f5', 'h6', 'g4', 'e5', 'c4', 'b6', 'd7', 'f8'];
    const path = [];
    for (let i = 0; i < wanted; i++) {
      const from = chain[i % chain.length], to = chain[(i + 1) % chain.length];
      const a = parseSquare(from), b = parseSquare(to);
      path.push({ from, to, df: b.f - a.f, dr: b.r - a.r, text: describeStep(b.f - a.f, b.r - a.r) });
    }
    return { piece: 'n', start: chain[0], path, final: path[path.length - 1].to };
  }

  /**
   * A small random position for memory training. Every piece has a unique
   * colour + type combination so questions are unambiguous.
   */
  function generatePosition(count, rng) {
    const rand = rng || Math.random;
    const combos = [];
    for (const c of ['w', 'b']) for (const t of PIECE_ORDER) combos.push({ color: c, type: t });
    const chosen = shuffle(combos, rand).slice(0, count);
    const squares = shuffle(ALL_SQUARES, rand).slice(0, count);
    const pieces = chosen.map((combo, i) => {
      let sq = squares[i];
      if (combo.type === 'p' && ['1', '8'].includes(sq[1])) {
        // Pawns don't belong on the back ranks; swap with a free middle square if needed.
        const free = ALL_SQUARES.filter(s => !squares.includes(s) && !['1', '8'].includes(s[1]));
        sq = free.length ? pick(free, rand) : shuffle(ALL_SQUARES.filter(s => !['1', '8'].includes(s[1])), rand)[0];
        squares[i] = sq;
      }
      return { color: combo.color, type: combo.type, square: sq };
    });
    // Guard against duplicate squares produced by the pawn swap.
    const seen = new Set();
    const middle = shuffle(ALL_SQUARES.filter(s => !['1', '8'].includes(s[1])), rand);
    let mi = 0;
    for (const p of pieces) {
      if (seen.has(p.square)) {
        while (middle[mi] && seen.has(middle[mi])) mi++;
        p.square = middle[mi++];
      }
      seen.add(p.square);
    }
    return pieces;
  }

  global.BFChess = {
    FILES, RANKS, ALL_SQUARES, PIECE_NAMES, PIECE_LETTERS, PIECE_ORDER,
    KNIGHT_JUMPS, KING_STEPS, BISHOP_DIRS, ROOK_DIRS, TRACK_LENGTHS,
    parseSquare, normalizeSquare, toSquare, isLight, squareColor, squareAria,
    shuffle, pick, pieceMoves, pieceLabel, pieceFile, pieceGlyph,
    isDiagonal, randomSquare, randomPair, generateDiagonalQuestion,
    knightDistance, isPieceMove, generateTrack, generateMoveSequence, generatePosition
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.BFChess;
})(typeof window !== 'undefined' ? window : globalThis);
