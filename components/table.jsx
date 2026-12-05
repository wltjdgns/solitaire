const TB_FLY_MS = 300;
const TB_DEAL_STEP_MS = 45;
const TB_CASCADE_STEP_MS = 55;
const TB_CASCADE_MS = 1700;
const TB_DRAG_PX = 6;

// Slot geometry. Tall screens: stock, waste and foundations in a row above the piles.
// Wide screens (width >= 1.25 x height): stock and waste on the left, foundations stacked on the right.
function TB_layout(W, H) {
  const wide = W >= H * 1.25;
  if (!wide) {
    const pad = Math.max(6, Math.round(W * 0.018));
    const gap = Math.max(4, Math.round(W * 0.012));
    const cw = Math.max(20, Math.min(Math.floor((W - 2 * pad - 6 * gap) / 7), 118, Math.floor(H / 4.4)));
    const ch = Math.round(cw * 1.4);
    const x0 = Math.round((W - (7 * cw + 6 * gap)) / 2);
    const col = i => x0 + i * (cw + gap);
    const tabTop = pad + ch + Math.max(10, Math.round(ch * 0.2));
    return {
      wide, cw, ch, pad, bottom: H - pad,
      stock: { x: col(0), y: pad }, waste: { x: col(1), y: pad, fx: Math.round(cw * 0.3), fy: 0 },
      found: [0, 1, 2, 3].map(f => ({ x: col(3 + f), y: pad })),
      tab: Array.from({ length: 7 }, (_, i) => ({ x: col(i), y: tabTop })),
    };
  }
  const pad = Math.max(8, Math.round(H * 0.025));
  const gap = Math.max(6, Math.min(14, Math.round(W * 0.01)));
  const big = Math.round(gap * 2.5);
  const cw = Math.max(20, Math.min(Math.floor((W - 2 * pad - 6 * gap - 2 * big) / 9), Math.floor((H - 2 * pad - 3 * gap) / 4 / 1.4), 120));
  const ch = Math.round(cw * 1.4);
  const x0 = Math.round((W - (9 * cw + 6 * gap + 2 * big)) / 2);
  const tx = i => x0 + cw + big + i * (cw + gap);
  const fx = tx(6) + cw + big;
  return {
    wide, cw, ch, pad, bottom: H - pad,
    stock: { x: x0, y: pad }, waste: { x: x0, y: pad + ch + Math.round(gap * 1.5), fx: 0, fy: Math.round(ch * 0.2) },
    found: [0, 1, 2, 3].map(f => ({ x: fx, y: pad + f * (ch + gap) })),
    tab: Array.from({ length: 7 }, (_, i) => ({ x: tx(i), y: pad })),
  };
}

// Vertical steps for one pile: face-down cards close together, face-up cards far enough apart to read the
// corner; a long pile squeezes its face-down cards first, then its face-up cards, so it never leaves the table.
function TB_steps(L, p) {
  const room = L.bottom - L.tab[0].y - L.ch;
  let down = Math.max(4, Math.round(L.ch * 0.11));
  const upMax = Math.round(L.ch * 0.3);
  const ups = Math.max(0, p.u.length - 1);
  if (p.d.length * down + ups * upMax <= room) return { down, up: upMax };
  down = Math.max(3, Math.min(down, Math.round(L.ch * 0.06)));
  return { down, up: ups ? Math.min(upMax, (room - p.d.length * down) / ups) : upMax };
}

// Where every card sits: { x, y, z, up, where, i, j } with where = stock | waste | found | tab.
function TB_place(s, L) {
  const out = {};
  s.stock.forEach((c, k) => {
    const lift = Math.min(3, Math.floor(k / 8));
    out[c] = { x: L.stock.x - lift, y: L.stock.y - lift, z: 1 + k, up: false, where: 'stock', j: k };
  });
  const fan = s.draw === 3 ? Math.min(3, s.waste.length) : 1;
  s.waste.forEach((c, k) => {
    const f = Math.max(0, k - (s.waste.length - fan));
    out[c] = { x: L.waste.x + f * L.waste.fx, y: L.waste.y + f * L.waste.fy, z: 60 + k, up: true, where: 'waste', j: k };
  });
  s.found.forEach((n, f) => {
    for (let r = 0; r < n; r++) out[f * 13 + r] = { x: L.found[f].x, y: L.found[f].y, z: 120 + f * 14 + r, up: true, where: 'found', i: f, j: r };
  });
  s.tab.forEach((p, i) => {
    const st = TB_steps(L, p);
    let y = L.tab[i].y;
    p.d.forEach((c, j) => { out[c] = { x: L.tab[i].x, y, z: 200 + j, up: false, where: 'tab', i, j }; y += st.down; });
    p.u.forEach((c, k) => {
      const j = p.d.length + k;
      out[c] = { x: L.tab[i].x, y: Math.round(y), z: 200 + j, up: true, where: 'tab', i, j, run: p.u.length - k };
      y += st.up;
    });
  });
  return out;
}

// The cards a hint points at: what to pick up and where it goes.
function TB_hintMarks(s, m) {
  if (!m) return { cards: [], slots: [] };
  const topOf = a => a[a.length - 1];
  const foundSlot = c => 'found-' + ((c / 13) | 0);
  const dest = to => (s.tab[to].u.length ? { cards: [topOf(s.tab[to].u)], slots: [] } : { cards: [], slots: ['tab-' + to] });
  switch (m.k) {
    case 'd': return s.stock.length ? { cards: [topOf(s.stock)], slots: [] } : { cards: [], slots: ['stock'] };
    case 'wf': return { cards: [topOf(s.waste)], slots: [foundSlot(topOf(s.waste))] };
    case 'tf': return { cards: [topOf(s.tab[m.from].u)], slots: [foundSlot(topOf(s.tab[m.from].u))] };
    case 'wt': { const d = dest(m.to); return { cards: [topOf(s.waste), ...d.cards], slots: d.slots }; }
    case 'tt': { const d = dest(m.to); return { cards: [...s.tab[m.from].u.slice(-m.n), ...d.cards], slots: d.slots }; }
    case 'ft': { const d = dest(m.to); return { cards: [m.s * 13 + s.found[m.s] - 1, ...d.cards], slots: d.slots }; }
    default: return { cards: [], slots: [] };
  }
}

const TB_unit = (c, k) => { const x = Math.sin((c + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

function TB_Slot({ id, x, y, L, children, glow }) {
  return (
    <div data-slot={id} style={{
      position: 'absolute', left: 0, top: 0, width: L.cw, height: L.ch, transform: `translate(${x}px, ${y}px)`,
      borderRadius: Math.round(L.cw * 0.08), border: '1.5px solid var(--slot-line)', background: 'var(--slot-fill)', boxSizing: 'border-box',
      display: 'flex', alignItems: 'center', justifyContent: 'center', animation: glow ? 'sol-glow 1.1s ease-in-out infinite' : 'none',
    }}>
      {children}
    </div>
  );
}

// A faint engraved rosette on the empty felt below the piles.
function TB_Ornament({ width, height, L }) {
  const size = Math.min(width * 0.6, height * 0.42, 300);
  const top = L.wide ? (height - size) / 2 + L.ch * 0.6 : Math.max(L.tab[0].y + L.ch * 2.2, height * 0.62 - size / 2);
  if (top + size > height + 4 || size < 120) return null;
  return (
    <svg viewBox="-100 -100 200 200" width={size} height={size} aria-hidden="true"
      style={{ position: 'absolute', left: (width - size) / 2, top, opacity: 0.13, pointerEvents: 'none', fill: 'none', stroke: 'var(--felt-ink)' }}>
      <circle r="96" strokeWidth="1.2" />
      <circle r="88" strokeWidth="0.6" />
      <circle r="44" strokeWidth="0.8" />
      {Array.from({ length: 24 }, (_, i) => <path key={i} d="M0-88L5-70L0-52L-5-70Z" transform={`rotate(${i * 15})`} strokeWidth="0.7" />)}
      {[0, 1, 2, 3].map(s => (
        <use key={s} href={'#cd-suit-' + s} x="-11" y="-11" width="22" height="22" transform={`rotate(${s * 90 - 45}) translate(0 -66) rotate(${45 - s * 90})`} style={{ fill: 'var(--felt-ink)', stroke: 'none' }} />
      ))}
      <path d="M0-30L8-8L30 0L8 8L0 30L-8 8L-30 0L-8-8Z" strokeWidth="1" />
    </svg>
  );
}

function TB_Card({ c, p, L, drag, flying, hinted, shake, deal, cascade, reduced }) {
  const radius = Math.round(L.cw * 0.07);
  const dragging = !!drag;
  const x = p.x + (drag ? drag.dx : 0), y = p.y + (drag ? drag.dy : 0);
  const moveMs = reduced || dragging || (deal && deal.instant) ? 0 : TB_FLY_MS;
  const delay = deal && !deal.instant ? deal.delay : 0;
  const shadow = dragging
    ? '0 14px 26px color-mix(in srgb, var(--shadow) 45%, transparent), 0 4px 8px color-mix(in srgb, var(--shadow) 30%, transparent)'
    : flying
      ? '0 8px 16px color-mix(in srgb, var(--shadow) 38%, transparent)'
      : '0 1px 2px color-mix(in srgb, var(--shadow) 40%, transparent), 0 2px 5px color-mix(in srgb, var(--shadow) 16%, transparent)';
  const face = { position: 'absolute', inset: 0, borderRadius: radius, overflow: 'hidden', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', boxShadow: shadow, transition: reduced ? 'none' : 'box-shadow .2s' };
  const fx = cascade
    ? { animation: `sol-fly-x ${TB_CASCADE_MS}ms linear ${cascade.delay}ms forwards`, '--dx': cascade.dx + 'px' }
    : shake ? { animation: 'sol-shake .3s ease-in-out' } : null;
  const fy = cascade ? { animation: `sol-fly-y ${TB_CASCADE_MS}ms ${cascade.delay}ms forwards`, '--up': cascade.up + 'px', '--down': cascade.down + 'px', '--rot': cascade.rot + 'deg' } : null;
  const up = deal && deal.down ? false : p.up;
  return (
    <div data-card={c} data-up={up ? 1 : 0} style={{
      position: 'absolute', left: 0, top: 0, width: L.cw, height: L.ch, perspective: 800,
      transform: `translate(${x}px, ${y}px)`, zIndex: p.z + (dragging ? 2000 : flying ? 1000 : 0),
      transition: moveMs ? `transform ${moveMs}ms cubic-bezier(.25,.8,.3,1) ${delay}ms` : 'none',
      touchAction: 'none', cursor: p.up ? 'grab' : 'default',
    }}>
      <div key={shake ? 's' + shake : 'n'} style={{ width: '100%', height: '100%', ...fx }}>
        <div style={{ width: '100%', height: '100%', ...fy }}>
          <div style={{
            position: 'relative', width: '100%', height: '100%', transformStyle: 'preserve-3d',
            transform: up ? 'rotateY(0deg)' : 'rotateY(180deg)',
            transition: reduced || (deal && deal.instant) ? 'none' : `transform 280ms ease ${deal && !deal.instant ? deal.flipDelay : 0}ms`,
          }}>
            <div style={face}>{up && <CardFace c={c} />}</div>
            <div style={{ ...face, transform: 'rotateY(180deg)' }} aria-hidden="true"><CardBack /></div>
            {hinted && <div style={{ position: 'absolute', inset: -1, borderRadius: radius + 1, animation: 'sol-glow 1.1s ease-in-out infinite', pointerEvents: 'none' }} />}
          </div>
        </div>
      </div>
    </div>
  );
}

function Table({ state, width, height, onMove, hint = null, celebrate = false, dealKey = null, disabled = false, reduced = false }) {
  const L = React.useMemo(() => TB_layout(width, height), [width, height]);
  const place = React.useMemo(() => TB_place(state, L), [state, L]);
  const [drag, setDrag] = React.useState(null);
  const [shake, setShake] = React.useState(null);
  const [dealPhase, setDealPhase] = React.useState(dealKey && !reduced ? 'gather' : 'done');
  const [, setTick] = React.useState(0);
  const press = React.useRef(null);
  const lastSlot = React.useRef(null);
  const flyUntil = React.useRef({});
  const rootRef = React.useRef(null);

  React.useEffect(() => {
    if (!dealKey || reduced) { setDealPhase('done'); return; }
    setDealPhase('gather');
    let t2;
    const t1 = setTimeout(() => {
      setDealPhase('deal');
      t2 = setTimeout(() => setDealPhase('done'), 28 * TB_DEAL_STEP_MS + 700);
    }, 60);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [dealKey]);

  // Cards whose slot changed fly above the others until they land.
  const now = Date.now();
  const slots = {};
  let started = false;
  for (let c = 0; c < 52; c++) {
    const p = place[c];
    slots[c] = p.where + (p.i === undefined ? '' : p.i);
    if (lastSlot.current && lastSlot.current[c] !== slots[c]) { flyUntil.current[c] = now + TB_FLY_MS + 60; started = true; }
  }
  lastSlot.current = slots;
  React.useEffect(() => {
    if (!started) return;
    const t = setTimeout(() => setTick(x => x + 1), TB_FLY_MS + 80);
    return () => clearTimeout(t);
  });

  const marks = React.useMemo(() => TB_hintMarks(state, hint), [state, hint]);

  const dealOrder = React.useMemo(() => {
    const o = {};
    let k = 0;
    for (let row = 0; row < 7; row++) for (let i = row; i < 7; i++) {
      const p = state.tab[i];
      const all = p.d.concat(p.u);
      if (all[row] !== undefined) o[all[row]] = k++;
    }
    return o;
  }, [dealKey]);

  const cascade = React.useMemo(() => {
    if (!celebrate || reduced) return null;
    const out = {};
    let k = 0;
    for (let r = 12; r >= 0; r--) for (let f = 0; f < 4; f++) {
      const c = f * 13 + r;
      const dir = TB_unit(c, 1) < 0.5 ? -1 : 1;
      out[c] = {
        delay: k++ * TB_CASCADE_STEP_MS,
        dx: Math.round(dir * width * (0.25 + 0.55 * TB_unit(c, 2))),
        up: -Math.round(height * (0.12 + 0.3 * TB_unit(c, 3))),
        down: Math.round(height * 1.25),
        rot: Math.round(dir * (90 + 360 * TB_unit(c, 4))),
      };
    }
    return out;
  }, [celebrate, reduced, width, height]);

  const sourceAt = target => {
    const el = target.closest && target.closest('[data-card],[data-slot]');
    if (!el || !rootRef.current.contains(el)) return null;
    if (el.dataset.slot) return el.dataset.slot === 'stock' ? { stock: true } : null;
    const c = +el.dataset.card;
    const p = place[c];
    if (p.where === 'stock') return { stock: true };
    if (!p.up) return null;
    if (p.where === 'waste') return c === state.waste[state.waste.length - 1] ? { src: { from: 'waste' }, cards: [c] } : null;
    if (p.where === 'found') return p.j === state.found[p.i] - 1 ? { src: { from: 'found', s: p.i }, cards: [c] } : null;
    const pile = state.tab[p.i];
    return { src: { from: 'tab', i: p.i, n: p.run }, cards: pile.u.slice(-p.run) };
  };

  const moveFor = (src, target) => {
    if (target.kind === 'found') {
      if (src.from === 'waste') return { k: 'wf' };
      if (src.from === 'tab' && src.n === 1) return { k: 'tf', from: src.i };
      return null;
    }
    const to = target.i;
    if (src.from === 'waste') return { k: 'wt', to };
    if (src.from === 'found') return { k: 'ft', s: src.s, to };
    return src.i === to ? null : { k: 'tt', from: src.i, n: src.n, to };
  };

  // The drop goes to the pile or foundation the dragged card overlaps most.
  const dropTarget = (lead, dx, dy) => {
    const x = place[lead].x + dx, y = place[lead].y + dy;
    const area = (ax, ay) => Math.max(0, Math.min(x, ax) + L.cw - Math.max(x, ax)) * Math.max(0, Math.min(y, ay) + L.ch - Math.max(y, ay));
    let best = null, bestArea = 0;
    const consider = (kind, i, ax, ay) => { const a = area(ax, ay); if (a > bestArea) { bestArea = a; best = { kind, i }; } };
    state.tab.forEach((p, i) => {
      const lastY = p.u.length ? place[p.u[p.u.length - 1]].y : L.tab[i].y;
      consider('tab', i, L.tab[i].x, Math.max(lastY, Math.min(y, lastY + L.ch * 0.6)));
    });
    L.found.forEach((f, i) => consider('found', i, f.x, f.y));
    return bestArea > L.cw * L.ch * 0.12 ? best : null;
  };

  const onPointerDown = e => {
    if (disabled || celebrate || press.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const hit = sourceAt(e.target);
    if (!hit) return;
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, hit, moved: false };
    try { rootRef.current.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
  };

  const onPointerMove = e => {
    const pr = press.current;
    if (!pr || pr.id !== e.pointerId || !pr.hit.src) return;
    const dx = e.clientX - pr.x, dy = e.clientY - pr.y;
    if (!pr.moved && Math.hypot(dx, dy) < TB_DRAG_PX) return;
    pr.moved = true;
    setDrag({ cards: pr.hit.cards, dx, dy });
  };

  const tryMove = m => !!(m && Klondike.applyMove(state, m) && onMove(m));

  const onPointerUp = e => {
    const pr = press.current;
    if (!pr || pr.id !== e.pointerId) return;
    press.current = null;
    if (pr.moved) {
      const dx = e.clientX - pr.x, dy = e.clientY - pr.y;
      const target = dropTarget(pr.hit.cards[0], dx, dy);
      setDrag(null);
      if (target) tryMove(moveFor(pr.hit.src, target));
      return;
    }
    if (pr.hit.stock) { onMove({ k: 'd' }); return; }
    if (!tryMove(Klondike.autoDest(state, pr.hit.src))) setShake({ c: pr.hit.cards[0], n: Date.now() });
  };

  const onPointerCancel = () => { press.current = null; setDrag(null); };

  const dragSet = drag ? new Set(drag.cards) : null;
  const hinted = new Set(marks.cards);
  const stockGlow = marks.slots.includes('stock');
  const recycle = !state.stock.length && state.waste.length > 0;
  const iconSize = Math.round(L.cw * 0.5);

  return (
    <div ref={rootRef} data-table onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}
      style={{ position: 'relative', zIndex: 0, isolation: 'isolate', width, height, touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', overflow: 'hidden' }}>
      <TB_Ornament width={width} height={height} L={L} />
      <TB_Slot id="stock" x={L.stock.x} y={L.stock.y} L={L} glow={stockGlow}>
        {recycle && (
          <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} aria-label="덱 다시 넘기기" style={{ fill: 'none', stroke: 'var(--felt-ink)', strokeWidth: 2.2, strokeLinecap: 'round', opacity: 0.75 }}>
            <path d="M19 12a7 7 0 1 1-2.05-4.95" /><path d="M19 4v4h-4" />
          </svg>
        )}
      </TB_Slot>
      <TB_Slot id="waste" x={L.waste.x} y={L.waste.y} L={L} />
      {L.found.map((f, i) => (
        <TB_Slot key={i} id={'found-' + i} x={f.x} y={f.y} L={L} glow={marks.slots.includes('found-' + i)}>
          <svg viewBox="0 0 100 100" width={iconSize} height={iconSize} aria-hidden="true" style={{ fill: 'var(--slot-line)' }}><use href={'#cd-suit-' + i} /></svg>
        </TB_Slot>
      ))}
      {L.tab.map((t, i) => (
        <TB_Slot key={i} id={'tab-' + i} x={t.x} y={t.y} L={L} glow={marks.slots.includes('tab-' + i)}>
          <span style={{ color: 'var(--slot-line)', fontFamily: 'var(--font-court)', fontSize: Math.round(L.cw * 0.3), opacity: 0.7 }}>K</span>
        </TB_Slot>
      ))}
      {Array.from({ length: 52 }, (_, c) => {
        const p = place[c];
        let deal = null;
        if (dealPhase !== 'done' && p.where === 'tab') {
          const k = dealOrder[c] || 0;
          deal = dealPhase === 'gather'
            ? { instant: true, down: true }
            : { delay: k * TB_DEAL_STEP_MS, flipDelay: k * TB_DEAL_STEP_MS + TB_FLY_MS };
        }
        const shown = dealPhase === 'gather' && p.where === 'tab' ? { ...p, x: L.stock.x, y: L.stock.y, z: 100 - (dealOrder[c] || 0) } : p;
        return (
          <TB_Card key={c} c={c} p={shown} L={L} reduced={reduced} deal={deal}
            drag={dragSet && dragSet.has(c) ? drag : null} flying={(flyUntil.current[c] || 0) > now}
            hinted={hinted.has(c)} shake={shake && shake.c === c ? shake.n : null}
            cascade={cascade && p.where === 'found' ? cascade[c] : null} />
        );
      })}
    </div>
  );
}

Object.assign(window, { Table, TB_layout, TB_place, TB_steps, TB_hintMarks });
