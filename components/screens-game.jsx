const GS_NOTE_MS = 3200;
const GS_SAVE_KEY = 'solitaire-game';
const GS_RESCUE_TRIES = 24;
const GS_AUTO_STEP_MS = 110;
const GS_PRICES = { hint: CoinRules.price('solitaire', 'hint'), rescue: CoinRules.price('solitaire', 'rescue') };

const GS_saved = {
  load() {
    try {
      const g = Klondike.deserialize(localStorage.getItem(GS_SAVE_KEY));
      return g && !Klondike.isWon(g.state) ? g : null;
    } catch (e) { return null; }
  },
  save(g) { try { localStorage.setItem(GS_SAVE_KEY, Klondike.serialize(g)); } catch (e) { /* storage full or blocked */ } },
  clear() { try { localStorage.removeItem(GS_SAVE_KEY); } catch (e) { /* blocked */ } },
};

const GS_yield = () => new Promise(r => setTimeout(r, 0));
const GS_clock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const GS_reduced = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

// Solver work (new deals, hints, rescues) runs in a worker; without one it runs here, yielding between attempts.
const GS_solver = (() => {
  let worker = null, seq = 0;
  const waiting = {};
  try {
    worker = new Worker('core/solver-worker.js?v=1');
    worker.onmessage = e => { const w = waiting[e.data.id]; delete waiting[e.data.id]; if (w) w.resolve(e.data.value); };
    worker.onerror = () => { worker = null; Object.keys(waiting).forEach(id => { const w = waiting[id]; delete waiting[id]; w.local(); }); };
  } catch (e) { worker = null; }

  const local = {
    async deal({ draw }) {
      const t0 = performance.now();
      for (let tries = 1; ; tries++) {
        const r = KlondikeSolver.tryDeal(Math.floor(Math.random() * Klondike.SEED_SPACE), draw);
        if (r.code) return { code: r.code, tries, ms: Math.round(performance.now() - t0) };
        await GS_yield();
      }
    },
    async hint({ state }) { await GS_yield(); return KlondikeSolver.hint(state); },
    async rescue({ state, tries }) {
      for (let i = 0; i < tries; i++) {
        await GS_yield();
        const next = KlondikeSolver.rescueTry(state);
        if (next) return next;
      }
      return null;
    },
  };

  return (op, args) => {
    if (!worker) return local[op](args);
    return new Promise(resolve => {
      const id = ++seq;
      waiting[id] = { resolve, local: () => local[op](args).then(resolve) };
      worker.postMessage({ id, op, args });
    });
  };
})();

async function GS_newCode(draw) {
  const r = await GS_solver('deal', { draw });
  (window.__solGenLog || (window.__solGenLog = [])).push({ draw, tries: r.tries, ms: r.ms });
  return r.code;
}

const GS_button = {
  minHeight: 44, minWidth: 44, padding: '0 10px', borderRadius: 12, border: '1px solid color-mix(in srgb, var(--felt-ink) 30%, transparent)',
  background: 'color-mix(in srgb, var(--felt-shade) 45%, transparent)', color: 'var(--felt-ink)', fontFamily: 'var(--font-body)', fontWeight: 700,
  fontSize: 15, cursor: 'pointer', touchAction: 'manipulation', userSelect: 'none', boxSizing: 'border-box', whiteSpace: 'nowrap',
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
};
const GS_toast = { margin: 0, padding: '8px 14px', borderRadius: 12, background: 'var(--label-bg)', color: 'var(--label-ink)', fontSize: 15, fontWeight: 600, textAlign: 'center', boxShadow: '0 4px 14px color-mix(in srgb, var(--shadow) 35%, transparent)' };

function GS_Button({ label, price, disabled, onClick, data, primary, grow }) {
  return (
    <button data-action={data} disabled={disabled} onClick={onClick} style={{
      ...GS_button, flex: grow ? '1 1 auto' : 'none', padding: grow ? '0 8px' : GS_button.padding, opacity: disabled ? 0.45 : 1, cursor: disabled ? 'not-allowed' : 'pointer',
      ...(primary ? { background: 'var(--accent)', color: 'var(--accent-ink)', borderColor: 'var(--accent)' } : null),
    }}>
      <span>{label}</span>
      {price !== undefined && (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 13, fontVariantNumeric: 'tabular-nums', opacity: 0.9 }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--coin)' }} />{price}
        </span>
      )}
    </button>
  );
}

function GameScreen({ run, onFinish, onQuit, onStarted, onNewGame }) {
  const [game, setGame] = React.useState(() => run.resume || (run.code ? Klondike.newGame(run.code) : null));
  const [dealKey] = React.useState(() => (run.resume ? null : 'deal-' + run.key));
  const [busy, setBusy] = React.useState(null);
  const [hint, setHint] = React.useState(null);
  const [note, setNote] = React.useState(null);
  const [celebrate, setCelebrate] = React.useState(false);
  const [size, setSize] = React.useState({ w: 0, h: 0, wide: false });
  const gameRef = React.useRef(game);
  gameRef.current = game;
  const busyRef = React.useRef(false);
  const mountedRef = React.useRef(true);
  const finishedRef = React.useRef(false);
  const timers = React.useRef({}).current;
  const rootRef = React.useRef(null);
  const areaRef = React.useRef(null);
  const reduced = React.useMemo(GS_reduced, []);
  const coins = useCoins();

  const flash = (text, ms = GS_NOTE_MS) => { clearTimeout(timers.note); setNote(text); timers.note = setTimeout(() => mountedRef.current && setNote(null), ms); };

  React.useEffect(() => {
    mountedRef.current = true;
    if (!game) {
      GS_newCode(run.draw).then(code => { if (mountedRef.current) setGame(Klondike.newGame(code)); });
    }
    return () => { mountedRef.current = false; Object.values(timers).forEach(clearTimeout); };
  }, []);

  React.useEffect(() => {
    const root = rootRef.current;
    const update = () => {
      const area = areaRef.current;
      if (!area) return;
      setSize({ w: Math.floor(area.clientWidth), h: Math.floor(area.clientHeight), wide: root.clientWidth >= root.clientHeight * 1.25 });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(root);
    if (areaRef.current) ro.observe(areaRef.current);
    return () => ro.disconnect();
  }, [size.wide]);

  const won = !!(game && Klondike.isWon(game.state));

  React.useEffect(() => { if (game && !won) GS_saved.save(game); }, [game]);

  React.useEffect(() => {
    const id = setInterval(() => {
      const g = gameRef.current;
      if (!g || document.visibilityState !== 'visible' || Klondike.isWon(g.state) || !Klondike.moveCount(g)) return;
      setGame(x => (x === g ? { ...x, elapsed: x.elapsed + 1 } : x));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearTimeout(timers.finish);
    const g = gameRef.current;
    onFinish({ code: g.code, draw: g.draw, time: g.elapsed, moves: Klondike.moveCount(g), rescued: g.rescued });
  };

  const onMove = m => {
    const g = gameRef.current;
    if (!g || finishedRef.current) return false;
    let next = Klondike.play(g, m);
    if (!next) return false;
    if (!g.counted) { next = { ...next, counted: true }; onStarted && onStarted(); }
    gameRef.current = next;
    setGame(next);
    setHint(null);
    if (Klondike.isWon(next.state)) {
      GS_saved.clear();
      timers.wonAt = Date.now();
      setCelebrate(true);
      timers.finish = setTimeout(finish, reduced ? 700 : 52 * TB_CASCADE_STEP_MS + TB_CASCADE_MS + 300);
    }
    return true;
  };

  const run1 = async (label, fn) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(label);
    try { await fn(); } finally { busyRef.current = false; if (mountedRef.current) setBusy(null); }
  };

  const undo = () => {
    const g = gameRef.current;
    if (busyRef.current || !g || !g.moves.length || won) return;
    const next = Klondike.undo(g);
    gameRef.current = next;
    setGame(next);
    setHint(null);
  };

  const autoComplete = () => run1('auto', async () => {
    const moves = Klondike.finishMoves(gameRef.current.state) || [];
    for (const m of moves) {
      if (!mountedRef.current || !onMove(m)) return;
      await new Promise(r => setTimeout(r, reduced ? 0 : GS_AUTO_STEP_MS));
    }
  });

  // The hint is found before paying; with no move found nothing is charged.
  const buyHint = () => run1('hint', async () => {
    const g = gameRef.current;
    const m = await GS_solver('hint', { state: g.state });
    if (!m) { flash('지금은 이길 수 있는 다음 수를 찾지 못했어요. 되돌리기나 막힌 판 풀기를 써 보세요.', 4500); return; }
    const { value: paid, ok } = await coinStatus(Coins.spend(GS_PRICES.hint, 'solitaire-hint'));
    if (!paid) { flash(ok ? '코인이 모자랍니다.' : '코인을 쓰지 못했습니다. 잠시 후 다시 시도해 주세요.'); return; }
    if (!mountedRef.current || gameRef.current !== g) { Coins.earn(GS_PRICES.hint, 'solitaire-refund'); return; }
    setHint(m);
    if (m.k === 'd') flash('덱을 넘겨 보세요.');
  });

  // Spend first, then look for a winnable stock order; with none (or the screen gone) the coins go back.
  const buyRescue = () => {
    if (!window.confirm(`막힌 판 풀기(코인 ${GS_PRICES.rescue}): 남은 덱의 순서를 이길 수 있는 순서로 바꿉니다. 이 판은 최고 기록에 남지 않습니다. 쓸까요?`)) return;
    run1('rescue', async () => {
      const { value: paid, ok } = await coinStatus(Coins.spend(GS_PRICES.rescue, 'solitaire-rescue'));
      if (!paid) { flash(ok ? '코인이 모자랍니다.' : '코인을 쓰지 못했습니다. 잠시 후 다시 시도해 주세요.'); return; }
      const g = gameRef.current;
      const next = await GS_solver('rescue', { state: g.state, tries: GS_RESCUE_TRIES });
      if (!next || !mountedRef.current || gameRef.current !== g) {
        Coins.earn(GS_PRICES.rescue, 'solitaire-refund');
        if (mountedRef.current) flash('덱 순서를 바꿔도 이길 길을 찾지 못해 코인을 돌려드렸습니다.', 4500);
        return;
      }
      const rebased = Klondike.rebase(g, next);
      gameRef.current = rebased;
      setGame(rebased);
      setHint(null);
      flash('남은 덱의 순서를 바꿨습니다. 이제 이길 수 있습니다.');
    });
  };

  const newGame = () => {
    if (window.confirm('지금 판을 그만두고 새 판을 시작할까요?')) { GS_saved.clear(); onNewGame(); }
  };

  React.useEffect(() => {
    if (!window.__solHarness) return;
    window.__sol = { game: () => gameRef.current, move: onMove, finish };
  });

  const state = game && game.state;
  const canAuto = React.useMemo(() => !!state && !won && Klondike.faceDown(state) === 0 && Klondike.canAutoComplete(state), [state, won]);
  const blocked = !game || !!busy || won;
  const talon = state ? state.stock.length + state.waste.length : 0;
  const wide = size.wide;

  const stats = (
    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flexShrink: 1, overflow: 'hidden', color: 'var(--felt-ink)' }}>
      <div data-hud="stats" aria-live="off" style={{ display: 'flex', gap: 8, fontSize: 16, fontWeight: 700, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
        <span data-hud="time">{GS_clock(game ? game.elapsed : 0)}</span>
        <span data-hud="moves">이동 {game ? Klondike.moveCount(game) : 0}</span>
      </div>
      <div data-hud="code" style={{ fontSize: 12, color: 'var(--felt-mute)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {run.draw}장 넘기기{game ? ' · ' + game.code : ''}{game && game.rescued ? ' · 풀기' : ''}
      </div>
    </div>
  );
  const actions = (
    <>
      <GS_Button data="undo" label="되돌리기" grow={!wide} disabled={blocked || !game.moves.length} onClick={undo} />
      <GS_Button data="hint" label="힌트" price={GS_PRICES.hint} grow={!wide} disabled={blocked || coins < GS_PRICES.hint} onClick={buyHint} />
      <GS_Button data="rescue" label="막힌 판 풀기" price={GS_PRICES.rescue} grow={!wide} disabled={blocked || game.rescued || talon < 2 || coins < GS_PRICES.rescue} onClick={buyRescue} />
    </>
  );
  const exits = (
    <>
      <GS_Button data="new" label="새 판" disabled={!game || !!busy || won} onClick={newGame} />
      <GS_Button data="quit" label="나가기" disabled={won} onClick={onQuit} />
    </>
  );

  return (
    <div ref={rootRef} className="felt" style={{ height: '100%', display: 'flex', flexDirection: 'column', fontFamily: 'var(--font-body)', overflow: 'hidden' }}
      onClick={() => { if (celebrate && Date.now() - timers.wonAt > 900) finish(); }}>
      <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', boxSizing: 'border-box', width: '100%', flexWrap: 'nowrap' }}>
        {stats}
        <CoinPill />
        <span style={{ flex: 1 }} />
        {wide && actions}
        {exits}
      </div>
      <div ref={areaRef} data-game-area style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        {game && size.w > 0 && size.h > 0 && (
          <Table state={game.state} width={size.w} height={size.h} onMove={onMove} hint={hint} celebrate={celebrate}
            dealKey={dealKey} disabled={blocked} reduced={reduced} />
        )}
        {!game && (
          <div data-preparing style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, color: 'var(--felt-ink)' }}>
            <span style={{ width: 34, height: 34, borderRadius: '50%', border: '3px solid color-mix(in srgb, var(--felt-ink) 25%, transparent)', borderTopColor: 'var(--felt-ink)', animation: reduced ? 'none' : 'sol-spin 0.9s linear infinite' }} />
            <span style={{ fontSize: 17, fontWeight: 700 }}>판 준비 중</span>
            <span style={{ fontSize: 13, color: 'var(--felt-mute)' }}>이길 수 있는 판인지 확인하고 있습니다</span>
          </div>
        )}
        {canAuto && !busy && (
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 12, display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 3000 }}>
            <span style={{ pointerEvents: 'auto' }}><GS_Button data="auto" label="자동 완성" primary onClick={autoComplete} /></span>
          </div>
        )}
        {(note || busy === 'rescue' || busy === 'hint') && (
          <div data-note style={{ position: 'absolute', left: 0, right: 0, bottom: canAuto ? 68 : 12, display: 'flex', justifyContent: 'center', padding: '0 12px', pointerEvents: 'none', zIndex: 3000 }}>
            <p style={GS_toast}>{busy === 'rescue' ? '이길 수 있는 덱 순서를 찾는 중' : busy === 'hint' ? '다음 수를 찾는 중' : note}</p>
          </div>
        )}
        {celebrate && (
          <div data-win style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', zIndex: 2500 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '18px 34px', borderRadius: 20, background: 'radial-gradient(closest-side, color-mix(in srgb, var(--felt-shade) 55%, transparent), transparent)' }}>
              <span style={{ fontFamily: 'var(--font-court)', fontSize: 'clamp(44px, 12vw, 80px)', fontWeight: 700, color: 'var(--accent)', textShadow: '0 3px 18px color-mix(in srgb, var(--shadow) 60%, transparent)' }}>승리</span>
              <span style={{ fontSize: 17, fontWeight: 700, color: 'var(--felt-ink)', fontVariantNumeric: 'tabular-nums' }}>{GS_clock(game.elapsed)} · 이동 {Klondike.moveCount(game)}</span>
              <span style={{ fontSize: 13, color: 'var(--felt-mute)' }}>화면을 누르면 결과로 넘어갑니다</span>
            </div>
          </div>
        )}
      </div>
      {!wide && (
        <div data-controls style={{ flexShrink: 0, display: 'flex', gap: 8, padding: '6px 10px 10px', boxSizing: 'border-box', width: '100%', maxWidth: 640, margin: '0 auto' }}>
          {actions}
        </div>
      )}
    </div>
  );
}

Object.assign(window, { GameScreen, GS_saved, GS_clock });
