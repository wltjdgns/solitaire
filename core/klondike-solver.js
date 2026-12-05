(function (root) {
  'use strict';
  const K = typeof module !== 'undefined' && module.exports ? require('./klondike.js') : root.Klondike;
  const { suit, rank, red, applyMove, isWon, faceDown, finishMoves } = K;
  const top = a => a[a.length - 1];

  // The talon read as one line: waste bottom..top, then stock top..bottom. p is the index of the waste top.
  const talonLine = s => s.waste.concat(s.stock.slice().reverse());
  const withTalon = (s, line, p) => ({ ...s, waste: line.slice(0, p + 1), stock: line.slice(p + 1).reverse() });

  // Every talon position reachable by drawing, with how many draws it takes (first visit only).
  function talonStops(line, p, draw) {
    const out = [];
    if (!line.length) return out;
    const seen = new Set();
    let cur = p, k = 0, recycles = 0;
    while (recycles < 2) {
      if (cur >= 0 && !seen.has(cur)) { seen.add(cur); out.push([cur, k]); }
      if (cur === line.length - 1) { cur = -1; recycles++; } else cur = Math.min(line.length - 1, cur + draw);
      k++;
    }
    return out;
  }

  // A card may go up without loss once both opposite-colour foundations hold rank - 1.
  function safeUp(found, c) {
    const r = rank(c);
    if (r <= 2) return true;
    const [a, b] = red(c) ? [0, 3] : [1, 2];
    return found[a] >= r - 1 && found[b] >= r - 1;
  }

  function keyOf(s) {
    const piles = s.tab.map(p => p.d.join(',') + '/' + p.u.join(',')).sort().join('|');
    const line = talonLine(s).join(',');
    return s.found.join(',') + '#' + piles + '#' + line + (s.draw === 1 ? '' : '@' + s.waste.length);
  }

  // Bounded depth-first search. Draw-1 positions that differ only in where the talon stands are one position
  // (every talon card is a few draws away). Draws are folded into the play that follows them.
  function solve(start, { maxNodes = 5000 } = {}) {
    const seen = new Set();
    let nodes = 0;
    const path = [];

    function push(s, m) {
      const next = applyMove(s, m);
      if (next) path.push(m);
      return next;
    }

    function candidates(s) {
      const out = [];
      const line = talonLine(s);
      const stops = talonStops(line, s.waste.length - 1, s.draw);
      const viaTalon = (prio, make) => {
        for (const [p, k] of stops) {
          const t = withTalon(s, line, p);
          const m = make(t, line[p]);
          if (m) out.push([prio - k * 0.01, k, p, m]);
        }
      };
      for (let i = 0; i < 7; i++) {
        const p = s.tab[i];
        if (p.u.length && s.found[suit(top(p.u))] === rank(top(p.u)) - 1) out.push([100, 0, -1, { k: 'tf', from: i }]);
      }
      viaTalon(90, (t, c) => (t.found[suit(c)] === rank(c) - 1 ? { k: 'wf' } : null));
      for (let i = 0; i < 7; i++) {
        const a = s.tab[i];
        if (!a.u.length) continue;
        const base = a.u[0];
        for (let j = 0; j < 7; j++) {
          if (j === i) continue;
          const b = s.tab[j];
          const ok = b.u.length ? K.fits(base, top(b.u)) : !b.d.length && rank(base) === 13;
          if (!ok) continue;
          if (a.d.length) out.push([80 + a.d.length, 0, -1, { k: 'tt', from: i, n: a.u.length, to: j }]);
          else if (b.u.length && rank(base) !== 13) out.push([40, 0, -1, { k: 'tt', from: i, n: a.u.length, to: j }]);
        }
        for (let n = 1; n < a.u.length; n++) {
          const under = a.u[a.u.length - n - 1];
          if (s.found[suit(under)] !== rank(under) - 1) continue;
          const c = a.u[a.u.length - n];
          for (let j = 0; j < 7; j++) {
            const b = s.tab[j];
            if (j !== i && b.u.length && K.fits(c, top(b.u))) out.push([30, 0, -1, { k: 'tt', from: i, n, to: j }]);
          }
        }
      }
      viaTalon(60, (t, c) => {
        for (let j = 0; j < 7; j++) {
          const b = t.tab[j];
          if (b.u.length ? K.fits(c, top(b.u)) : !b.d.length && rank(c) === 13) return { k: 'wt', to: j };
        }
        return null;
      });
      return out.sort((x, y) => y[0] - x[0]);
    }

    function dfs(s) {
      const mark = path.length;
      for (let moved = true; moved;) {
        moved = false;
        if (s.waste.length && safeUp(s.found, top(s.waste))) {
          const n = push(s, { k: 'wf' });
          if (n) { s = n; moved = true; continue; }
        }
        for (let i = 0; i < 7 && !moved; i++) {
          const p = s.tab[i];
          if (p.u.length && safeUp(s.found, top(p.u))) {
            const n = push(s, { k: 'tf', from: i });
            if (n) { s = n; moved = true; }
          }
        }
      }
      if (isWon(s)) return true;
      if (!faceDown(s)) {
        const rest = finishMoves(s);
        if (rest) { path.push(...rest); return true; }
      }
      const key = keyOf(s);
      if (seen.has(key) || ++nodes > maxNodes) { path.length = mark; return false; }
      seen.add(key);
      const line = talonLine(s);
      for (const [, k, p, m] of candidates(s)) {
        const from = p >= 0 ? withTalon(s, line, p) : s;
        const next = applyMove(from, m);
        if (!next) continue;
        const before = path.length;
        for (let i = 0; i < k; i++) path.push({ k: 'd' });
        path.push(m);
        if (dfs(next)) return true;
        path.length = before;
        if (nodes > maxNodes) break;
      }
      path.length = mark;
      return false;
    }

    const won = dfs(start);
    return { moves: won ? path.slice() : null, nodes };
  }

  // Draws folded into a play must reproduce the talon position the search assumed.
  function checkLine(start, moves) {
    const s = K.replay(start, moves);
    return !!s && isWon(s);
  }

  // One attempt at a provably winnable deal; null when the bounded search cannot prove it.
  function tryDeal(seed, draw, opts) {
    const s = K.deal(seed, draw);
    const r = solve(s, opts);
    return r.moves && checkLine(s, r.moves) ? { code: K.codeOf(seed, draw), seed, moves: r.moves, nodes: r.nodes } : { code: null, nodes: r.nodes };
  }

  function generate(draw, random = Math.random, opts) {
    let tries = 0, nodes = 0;
    for (;;) {
      tries++;
      const r = tryDeal(Math.floor(random() * K.SEED_SPACE), draw, opts);
      nodes += r.nodes;
      if (r.code) return { ...r, tries, totalNodes: nodes };
    }
  }

  // Rescue: the talon cards (stock and waste) put back into the stock in a new order the search can win from.
  function rescueTry(s, random = Math.random, opts) {
    const cards = s.waste.concat(s.stock);
    if (cards.length < 2) return null;
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    const next = { ...s, stock: cards, waste: [] };
    const r = solve(next, opts);
    return r.moves && checkLine(next, r.moves) ? next : null;
  }

  // Hint: the first move of a proven line from here (a draw counts), or null when none is found.
  function hint(s, opts) {
    const r = solve(s, opts);
    return r.moves && r.moves.length && checkLine(s, r.moves) ? r.moves[0] : null;
  }

  const api = { solve, tryDeal, generate, rescueTry, hint, talonStops, safeUp };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KlondikeSolver = api;
})(typeof window !== 'undefined' ? window : globalThis);
