(function (root) {
  const fresh = () => ({ wins: 0, plays: 0, bestTime1: null, bestMoves1: null, bestTime3: null, bestMoves3: null });

  // A game counts as played from its first move; abandoning it later changes nothing.
  const applyStart = p => ({ ...p, plays: p.plays + 1 });

  // A game finished with "막힌 판 풀기" still counts as a win but never sets a best time or move count.
  const recordable = game => !game.rescued;

  function applyWin(p, r) {
    const next = { ...p, wins: p.wins + 1, plays: Math.max(p.plays, p.wins + 1) };
    if (recordable(r)) {
      const t = 'bestTime' + r.draw, m = 'bestMoves' + r.draw;
      if (next[t] === null || r.time < next[t]) next[t] = r.time;
      if (next[m] === null || r.moves < next[m]) next[m] = r.moves;
    }
    return next;
  }

  const int = (v, dflt) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(Number.MAX_SAFE_INTEGER, Math.floor(v)) : dflt);
  function normalize(x) {
    const o = x && typeof x === 'object' && !Array.isArray(x) ? x : {};
    const p = { wins: int(o.wins, 0), plays: int(o.plays, 0) };
    for (const k of ['bestTime1', 'bestMoves1', 'bestTime3', 'bestMoves3']) p[k] = int(o[k], null);
    p.plays = Math.max(p.plays, p.wins);
    return p;
  }

  const api = { fresh, applyStart, applyWin, recordable, normalize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SolitaireProgress = api;
})(typeof window !== 'undefined' ? window : globalThis);
