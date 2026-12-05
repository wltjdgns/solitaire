const CD_RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const CD_SUIT_NAMES = ['스페이드', '하트', '다이아몬드', '클로버'];
const CD_INK = ['var(--suit-s)', 'var(--suit-h)', 'var(--suit-d)', 'var(--suit-c)'];

// Pip centres for 2..10: [x, f] with f from 0 (top row) to 1 (bottom row); lower-half pips are turned over.
const CD_L = 30, CD_C = 50, CD_R = 70;
const CD_PIPS = {
  2: [[CD_C, 0], [CD_C, 1]],
  3: [[CD_C, 0], [CD_C, 0.5], [CD_C, 1]],
  4: [[CD_L, 0], [CD_R, 0], [CD_L, 1], [CD_R, 1]],
  5: [[CD_L, 0], [CD_R, 0], [CD_C, 0.5], [CD_L, 1], [CD_R, 1]],
  6: [[CD_L, 0], [CD_R, 0], [CD_L, 0.5], [CD_R, 0.5], [CD_L, 1], [CD_R, 1]],
  7: [[CD_L, 0], [CD_R, 0], [CD_C, 0.25], [CD_L, 0.5], [CD_R, 0.5], [CD_L, 1], [CD_R, 1]],
  8: [[CD_L, 0], [CD_R, 0], [CD_C, 0.25], [CD_L, 0.5], [CD_R, 0.5], [CD_C, 0.75], [CD_L, 1], [CD_R, 1]],
  9: [[CD_L, 0], [CD_R, 0], [CD_L, 1 / 3], [CD_R, 1 / 3], [CD_C, 0.5], [CD_L, 2 / 3], [CD_R, 2 / 3], [CD_L, 1], [CD_R, 1]],
  10: [[CD_L, 0], [CD_R, 0], [CD_C, 1 / 6], [CD_L, 1 / 3], [CD_R, 1 / 3], [CD_L, 2 / 3], [CD_R, 2 / 3], [CD_C, 5 / 6], [CD_L, 1], [CD_R, 1]],
};

// Suit glyphs drawn for this game, each in a 100 x 100 box.
function CD_SuitShapes({ s }) {
  if (s === 0) return <path d="M50 3C62 22 94 38 94 61C94 76 83 85 71 85C62 85 56 80 53 74C54 85 58 92 67 97H33C42 92 46 85 47 74C44 80 38 85 29 85C17 85 6 76 6 61C6 38 38 22 50 3Z" />;
  if (s === 1) return <path d="M50 92C27 72 5 56 5 33C5 17 16 6 30 6C40 6 47 12 50 21C53 12 60 6 70 6C84 6 95 17 95 33C95 56 73 72 50 92Z" />;
  if (s === 2) return <path d="M50 2C60 20 72 36 88 50C72 64 60 80 50 98C40 80 28 64 12 50C28 36 40 20 50 2Z" />;
  return (
    <>
      <circle cx="50" cy="27" r="21" />
      <circle cx="27" cy="60" r="21" />
      <circle cx="73" cy="60" r="21" />
      <circle cx="50" cy="52" r="12" />
      <path d="M46 58C46 76 41 89 31 97H69C59 89 54 76 54 58Z" />
    </>
  );
}

function CardDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}>
      <defs>
        {[0, 1, 2, 3].map(s => <symbol key={s} id={'cd-suit-' + s} viewBox="0 0 100 100"><CD_SuitShapes s={s} /></symbol>)}
        <pattern id="cd-lattice" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="12" height="12" style={{ fill: 'var(--back-1)' }} />
          <path d="M0 6H12M6 0V12" style={{ stroke: 'var(--back-2)', strokeWidth: 3.2 }} />
          <circle cx="6" cy="6" r="1.4" style={{ fill: 'var(--back-line)' }} />
          <circle cx="0" cy="0" r="0.9" style={{ fill: 'var(--back-line)', opacity: 0.7 }} />
          <circle cx="12" cy="12" r="0.9" style={{ fill: 'var(--back-line)', opacity: 0.7 }} />
        </pattern>
        <symbol id="cd-back" viewBox="0 0 100 140">
          <rect x="0.5" y="0.5" width="99" height="139" rx="7" style={{ fill: 'var(--back-edge)' }} />
          <rect x="5" y="5" width="90" height="130" rx="4.5" style={{ fill: 'url(#cd-lattice)' }} />
          <rect x="8" y="8" width="84" height="124" rx="3" style={{ fill: 'none', stroke: 'var(--back-line)', strokeWidth: 1.1 }} />
          <g transform="translate(50 70)">
            <circle r="21" style={{ fill: 'var(--back-2)', stroke: 'var(--back-line)', strokeWidth: 1.3 }} />
            <circle r="16.5" style={{ fill: 'none', stroke: 'var(--back-line)', strokeWidth: 0.6, opacity: 0.8 }} />
            <path d="M0-14L3.6-5.4L13.3-4.3L6-2L8.2 11.3L0 4.6L-8.2 11.3L-6-2L-13.3-4.3L-3.6-5.4Z" transform="rotate(0)" style={{ fill: 'var(--back-line)' }} />
            <circle r="2.6" style={{ fill: 'var(--back-2)' }} />
          </g>
          {[[16, 16], [84, 16], [16, 124], [84, 124]].map(([x, y]) => (
            <path key={x + '-' + y} d={`M${x} ${y - 4}L${x + 4} ${y}L${x} ${y + 4}L${x - 4} ${y}Z`} style={{ fill: 'var(--back-line)' }} />
          ))}
        </symbol>
      </defs>
    </svg>
  );
}

function CD_Glyph({ s, x, y, size, flip }) {
  const t = flip ? `rotate(180 ${x + size / 2} ${y + size / 2})` : undefined;
  return <use href={'#cd-suit-' + s} x={x} y={y} width={size} height={size} transform={t} />;
}

// Court cards: a framed panel with a crown-like emblem for the rank and the letter as a monogram.
function CD_Court({ s, r }) {
  const ink = CD_INK[s];
  const emblem = r === 13
    ? <path d="M33 70V55L41.5 62L50 49L58.5 62L67 55V70Z" />
    : r === 12
      ? <path d="M34 70C34 62 38 57 42 57C44 61 47 63 50 63C53 63 56 61 58 57C62 57 66 62 66 70Z" />
      : <path d="M36 54H64V62L50 71L36 62Z" />;
  const jewels = r === 13 ? [[33, 54], [50, 48], [67, 54]] : r === 12 ? [[42, 55], [50, 61], [58, 55]] : [[50, 61]];
  return (
    <g>
      <rect x="12" y="40" width="76" height="92" rx="6" style={{ fill: 'var(--court-tint)', stroke: ink, strokeWidth: 1.6 }} />
      <path d="M12 86H88" style={{ stroke: 'var(--court-gold)', strokeWidth: 0.8 }} />
      <rect x="16" y="44" width="68" height="84" rx="4" style={{ fill: 'none', stroke: 'var(--court-gold)', strokeWidth: 0.9 }} />
      <g style={{ fill: 'var(--court-gold)', stroke: ink, strokeWidth: 1.4, strokeLinejoin: 'round' }}>{emblem}</g>
      {jewels.map(([x, y]) => <circle key={x + '-' + y} cx={x} cy={y} r="2.6" style={{ fill: ink }} />)}
      <text x="50" y="109" textAnchor="middle" style={{ fill: ink, fontFamily: 'var(--font-court)', fontSize: 34, fontWeight: 700 }}>{CD_RANKS[r - 1]}</text>
      <g style={{ fill: ink }}><CD_Glyph s={s} x={44} y={115} size={12} /></g>
      <g style={{ fill: 'var(--court-gold)' }}>
        <CD_Glyph s={s} x={19} y={47} size={8} />
        <CD_Glyph s={s} x={73} y={117} size={8} flip />
      </g>
    </g>
  );
}

function CD_Center({ s, r }) {
  if (r === 1) {
    return (
      <g>
        <circle cx="50" cy="86" r="31" style={{ fill: 'none', stroke: 'var(--court-gold)', strokeWidth: 1.1 }} />
        <circle cx="50" cy="86" r="34.5" style={{ fill: 'none', stroke: 'var(--court-gold)', strokeWidth: 0.5 }} />
        <g style={{ fill: CD_INK[s] }}><CD_Glyph s={s} x={27} y={63} size={46} /></g>
      </g>
    );
  }
  if (r > 10) return <CD_Court s={s} r={r} />;
  const size = 21;
  return (
    <g style={{ fill: CD_INK[s] }}>
      {CD_PIPS[r].map(([x, f], i) => {
        const y = 49 + f * 76;
        return <CD_Glyph key={i} s={s} x={x - size / 2} y={y - size / 2} size={size} flip={f > 0.5} />;
      })}
    </g>
  );
}

const CardFace = React.memo(function CardFace({ c }) {
  const s = (c / 13) | 0, r = (c % 13) + 1;
  const ink = CD_INK[s];
  return (
    <svg viewBox="0 0 100 140" width="100%" height="100%" style={{ display: 'block' }} aria-label={CD_SUIT_NAMES[s] + ' ' + CD_RANKS[r - 1]} role="img">
      <rect x="0.5" y="0.5" width="99" height="139" rx="7" style={{ fill: 'var(--card-face)', stroke: 'var(--card-edge)', strokeWidth: 1 }} />
      <text x="5" y="31" style={{ fill: ink, fontFamily: 'var(--font-card)', fontSize: r === 10 ? 29 : 31, fontWeight: 700, letterSpacing: r === 10 ? -1.2 : 0 }}>{CD_RANKS[r - 1]}</text>
      <g style={{ fill: ink }}><CD_Glyph s={s} x={71} y={7} size={24} /></g>
      <CD_Center s={s} r={r} />
    </svg>
  );
});

const CardBack = React.memo(function CardBack() {
  return (
    <svg viewBox="0 0 100 140" width="100%" height="100%" style={{ display: 'block' }} aria-hidden="true">
      <use href="#cd-back" width="100" height="140" />
    </svg>
  );
});

Object.assign(window, { CardDefs, CardFace, CardBack, CD_RANKS, CD_SUIT_NAMES, CD_INK, CD_Glyph });
