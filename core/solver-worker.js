// Runs the solver off the main thread: new deals, hints and rescues.
importScripts('klondike.js?v=1', 'klondike-solver.js?v=1');

const SW_ops = {
  deal({ draw }) {
    const t0 = Date.now();
    for (let tries = 1; ; tries++) {
      const r = KlondikeSolver.tryDeal(Math.floor(Math.random() * Klondike.SEED_SPACE), draw);
      if (r.code) return { code: r.code, tries, ms: Date.now() - t0 };
    }
  },
  hint: ({ state }) => KlondikeSolver.hint(state),
  rescue({ state, tries }) {
    for (let i = 0; i < tries; i++) {
      const next = KlondikeSolver.rescueTry(state);
      if (next) return next;
    }
    return null;
  },
};

onmessage = e => {
  const { id, op, args } = e.data;
  postMessage({ id, value: SW_ops[op](args) });
};
