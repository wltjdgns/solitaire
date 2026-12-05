(function (root) {
  'use strict';
  // Cards are 0..51: suit = c / 13 (0 spade, 1 heart, 2 diamond, 3 club), rank = c % 13 + 1.
  // A tableau pile is { d: face-down cards, u: face-up run }; the last element of every array is the top.
  const suit = c => (c / 13) | 0;
  const rank = c => (c % 13) + 1;
  const red = c => suit(c) === 1 || suit(c) === 2;
  const fits = (c, onto) => rank(onto) === rank(c) + 1 && red(onto) !== red(c);
  const top = a => a[a.length - 1];

  const CODE_ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const SEED_SPACE = 32 ** 5;

  function rng(seed) {
    let a = (seed ^ 0x5bd1e995) >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function codeOf(seed, draw) {
    let s = '';
    for (let i = 0, v = seed; i < 5; i++, v = Math.floor(v / 32)) s = CODE_ABC[v % 32] + s;
    return draw + '-' + s;
  }

  function parseCode(code) {
    const m = /^([13])-([0-9A-Z]{5})$/.exec(String(code || '').toUpperCase());
    if (!m) return null;
    let seed = 0;
    for (const ch of m[2]) {
      const v = CODE_ABC.indexOf(ch);
      if (v < 0) return null;
      seed = seed * 32 + v;
    }
    return { draw: +m[1], seed };
  }

  function deal(seed, draw) {
    const deck = Array.from({ length: 52 }, (_, i) => i);
    const r = rng(seed);
    for (let i = 51; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const piles = Array.from({ length: 7 }, () => []);
    let k = 0;
    for (let row = 0; row < 7; row++) for (let p = row; p < 7; p++) piles[p].push(deck[k++]);
    return {
      draw,
      stock: deck.slice(k),
      waste: [],
      found: [0, 0, 0, 0],
      tab: piles.map(cards => ({ d: cards.slice(0, -1), u: [top(cards)] })),
    };
  }

  const flip = p => (p.u.length || !p.d.length ? p : { d: p.d.slice(0, -1), u: [top(p.d)] });
  const accepts = (p, c) => (p.u.length ? fits(c, top(p.u)) : !p.d.length && rank(c) === 13);
  const toFound = (found, c) => (found[suit(c)] === rank(c) - 1 ? found.map((n, s) => (s === suit(c) ? n + 1 : n)) : null);
  const withPile = (tab, i, p) => tab.map((q, j) => (j === i ? p : q));

  // Moves: d (draw or recycle), wf, wt{to}, tf{from}, tt{from,n,to}, ft{s,to}. Returns null when illegal.
  function applyMove(s, m) {
    switch (m && m.k) {
      case 'd': {
        if (s.stock.length) {
          const n = Math.min(s.draw, s.stock.length);
          return { ...s, stock: s.stock.slice(0, -n), waste: s.waste.concat(s.stock.slice(-n).reverse()) };
        }
        if (!s.waste.length) return null;
        return { ...s, stock: s.waste.slice().reverse(), waste: [] };
      }
      case 'wf': {
        const c = top(s.waste);
        const found = c === undefined ? null : toFound(s.found, c);
        return found && { ...s, waste: s.waste.slice(0, -1), found };
      }
      case 'wt': {
        const c = top(s.waste), p = s.tab[m.to];
        if (c === undefined || !p || !accepts(p, c)) return null;
        return { ...s, waste: s.waste.slice(0, -1), tab: withPile(s.tab, m.to, { d: p.d, u: p.u.concat([c]) }) };
      }
      case 'tf': {
        const p = s.tab[m.from];
        const found = p && p.u.length ? toFound(s.found, top(p.u)) : null;
        return found && { ...s, found, tab: withPile(s.tab, m.from, flip({ d: p.d, u: p.u.slice(0, -1) })) };
      }
      case 'tt': {
        const a = s.tab[m.from], b = s.tab[m.to];
        if (!a || !b || m.from === m.to || !(m.n >= 1 && m.n <= a.u.length)) return null;
        const run = a.u.slice(-m.n);
        if (!accepts(b, run[0])) return null;
        const tab = withPile(withPile(s.tab, m.to, { d: b.d, u: b.u.concat(run) }), m.from, flip({ d: a.d, u: a.u.slice(0, -m.n) }));
        return { ...s, tab };
      }
      case 'ft': {
        const n = s.found[m.s], p = s.tab[m.to];
        if (!n || !p) return null;
        const c = m.s * 13 + n - 1;
        if (!accepts(p, c)) return null;
        return { ...s, found: s.found.map((v, i) => (i === m.s ? v - 1 : v)), tab: withPile(s.tab, m.to, { d: p.d, u: p.u.concat([c]) }) };
      }
      default:
        return null;
    }
  }

  function legalMoves(s) {
    const out = [];
    const tryMove = m => { if (applyMove(s, m)) out.push(m); };
    tryMove({ k: 'd' });
    tryMove({ k: 'wf' });
    for (let i = 0; i < 7; i++) {
      tryMove({ k: 'wt', to: i });
      tryMove({ k: 'tf', from: i });
      for (let n = 1; n <= s.tab[i].u.length; n++) for (let j = 0; j < 7; j++) if (j !== i) tryMove({ k: 'tt', from: i, n, to: j });
      for (let f = 0; f < 4; f++) tryMove({ k: 'ft', s: f, to: i });
    }
    return out;
  }

  const isWon = s => s.found.every(n => n === 13);
  const faceDown = s => s.tab.reduce((n, p) => n + p.d.length, 0);

  // Tap rule. Foundation first (single cards only). Otherwise the non-empty tableau pile whose face-up run is
  // longest (ties: leftmost). An empty pile only when no non-empty pile takes the run, and never for a King run
  // that already lies at the bottom of its own pile.
  function autoDest(s, src) {
    let found = null, run, from = -1, make;
    if (src.from === 'waste') {
      if (!s.waste.length) return null;
      found = { k: 'wf' };
      run = [top(s.waste)];
      make = to => ({ k: 'wt', to });
    } else if (src.from === 'tab') {
      from = src.i;
      const p = s.tab[from];
      if (!p || !(src.n >= 1 && src.n <= p.u.length)) return null;
      if (src.n === 1) found = { k: 'tf', from };
      run = p.u.slice(-src.n);
      make = to => ({ k: 'tt', from, n: src.n, to });
    } else if (src.from === 'found') {
      if (!s.found[src.s]) return null;
      run = [src.s * 13 + s.found[src.s] - 1];
      make = to => ({ k: 'ft', s: src.s, to });
    } else return null;
    if (found && applyMove(s, found)) return found;
    let best = -1;
    for (let i = 0; i < 7; i++) {
      const p = s.tab[i];
      if (i === from || !p.u.length || !accepts(p, run[0])) continue;
      if (best < 0 || p.u.length > s.tab[best].u.length) best = i;
    }
    if (best >= 0) return make(best);
    const pointless = from >= 0 && !s.tab[from].d.length && run.length === s.tab[from].u.length;
    if (rank(run[0]) !== 13 || pointless) return null;
    const empty = s.tab.findIndex((p, i) => i !== from && !p.u.length && !p.d.length);
    return empty >= 0 ? make(empty) : null;
  }

  // With no face-down cards left: play to the foundations, drawing when nothing is playable. null if it stalls.
  function finishMoves(s) {
    if (faceDown(s)) return null;
    const out = [];
    let draws = 0;
    while (!isWon(s)) {
      let m = null;
      if (s.waste.length && applyMove(s, { k: 'wf' })) m = { k: 'wf' };
      for (let i = 0; !m && i < 7; i++) if (s.tab[i].u.length && applyMove(s, { k: 'tf', from: i })) m = { k: 'tf', from: i };
      if (!m) {
        if (draws > 2 * (s.stock.length + s.waste.length) + 2) return null;
        m = { k: 'd' };
        draws++;
      } else draws = 0;
      const next = applyMove(s, m);
      if (!next) return null;
      out.push(m);
      s = next;
    }
    return out;
  }
  const canAutoComplete = s => !isWon(s) && finishMoves(s) !== null;

  // A game is its starting position plus the moves played since; undo replays one move fewer.
  function newGame(code) {
    const c = parseCode(code);
    if (!c) return null;
    const base = deal(c.seed, c.draw);
    return { code: codeOf(c.seed, c.draw), draw: c.draw, base, moves: [], state: base, movesBefore: 0, rescued: false, elapsed: 0, counted: false };
  }

  function play(g, m) {
    const state = applyMove(g.state, m);
    return state && { ...g, state, moves: g.moves.concat([m]) };
  }

  function replay(base, moves) {
    let s = base;
    for (const m of moves) {
      s = applyMove(s, m);
      if (!s) return null;
    }
    return s;
  }

  function undo(g) {
    if (!g.moves.length) return g;
    const moves = g.moves.slice(0, -1);
    return { ...g, moves, state: replay(g.base, moves) };
  }

  const moveCount = g => g.movesBefore + g.moves.length;

  // A rescue replaces the starting position; undo cannot go back past it.
  const rebase = (g, state) => ({ ...g, base: state, state, moves: [], movesBefore: moveCount(g), rescued: true });

  function serialize(g) {
    return JSON.stringify({
      v: 1, code: g.code, moves: g.moves, movesBefore: g.movesBefore, rescued: g.rescued, elapsed: g.elapsed, counted: g.counted,
      base: g.rescued ? g.base : undefined,
    });
  }

  function validState(s, draw) {
    if (!s || typeof s !== 'object' || !Array.isArray(s.stock) || !Array.isArray(s.waste) || !Array.isArray(s.found) || !Array.isArray(s.tab) || s.tab.length !== 7) return false;
    if (s.found.length !== 4 || !s.found.every(n => Number.isInteger(n) && n >= 0 && n <= 13)) return false;
    const cards = [...s.stock, ...s.waste];
    s.found.forEach((n, f) => { for (let r = 0; r < n; r++) cards.push(f * 13 + r); });
    for (const p of s.tab) {
      if (!p || !Array.isArray(p.d) || !Array.isArray(p.u) || (!p.u.length && p.d.length)) return false;
      cards.push(...p.d, ...p.u);
    }
    return cards.length === 52 && new Set(cards).size === 52 && cards.every(c => Number.isInteger(c) && c >= 0 && c < 52) && s.draw === draw;
  }

  function deserialize(text) {
    let o;
    try { o = JSON.parse(text); } catch (e) { return null; }
    if (!o || o.v !== 1 || !Array.isArray(o.moves)) return null;
    const g = newGame(o.code);
    if (!g) return null;
    const rescued = o.rescued === true;
    const base = rescued ? o.base : g.base;
    if (rescued && !validState(base, g.draw)) return null;
    const state = replay(base, o.moves);
    if (!state) return null;
    const int = v => (Number.isInteger(v) && v >= 0 ? v : 0);
    return { ...g, base, state, moves: o.moves, movesBefore: int(o.movesBefore), rescued, elapsed: int(o.elapsed), counted: o.counted === true };
  }

  const api = {
    suit, rank, red, fits, codeOf, parseCode, SEED_SPACE, rng, deal, applyMove, legalMoves, isWon, faceDown, autoDest,
    finishMoves, canAutoComplete, newGame, play, undo, replay, moveCount, rebase, serialize, deserialize, validState,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Klondike = api;
})(typeof window !== 'undefined' ? window : globalThis);
