function PrimaryButton({ children, variant = 'primary', disabled = false, onClick }) {
  const styles = {
    primary: { bg: 'var(--accent)', color: 'var(--accent-ink)', border: 'var(--accent)' },
    secondary: { bg: 'var(--paper-warm)', color: 'var(--ink)', border: 'var(--hairline)' },
    ghost: { bg: 'transparent', color: 'var(--felt-ink)', border: 'var(--felt-line)' },
  };
  const s = styles[variant] || styles.primary;
  return (
    <button disabled={disabled} onClick={onClick} style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      padding: '12px 14px', fontFamily: 'var(--font-body)', fontSize: 16, fontWeight: 600,
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
      borderRadius: 12, cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.5 : 1, minHeight: 48, width: '100%', boxSizing: 'border-box', touchAction: 'manipulation',
    }}>
      {children}
    </button>
  );
}

function ScreenPage({ width = 360, children }) {
  return (
    <div style={{
      minHeight: '100%', display: 'flex', flexDirection: 'column', padding: 16, boxSizing: 'border-box',
      fontFamily: 'var(--font-body)',
    }} className="felt">
      <div style={{ margin: 'auto', width: `min(${width}px, 100%)`, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {children}
      </div>
    </div>
  );
}

const MS_input = {
  padding: 12, minHeight: 48, borderRadius: 12, border: '1px solid var(--hairline)', fontSize: 16,
  fontFamily: 'inherit', textAlign: 'center', background: 'var(--paper-warm)', color: 'var(--ink)', boxSizing: 'border-box', width: '100%',
};
const MS_note = { fontSize: 14, color: 'var(--felt-mute)', textAlign: 'center', margin: 0 };
const MS_card = { background: 'var(--paper-warm)', border: '1px solid var(--hairline)', borderRadius: 16, color: 'var(--ink)', boxShadow: '0 6px 20px color-mix(in srgb, var(--shadow) 28%, transparent)' };
const MS_num = v => (Number.isFinite(v) ? v.toLocaleString('ko-KR') : '-');

function useCoins() {
  const [coins, setCoins] = React.useState(Coins.balance());
  React.useEffect(() => Coins.subscribe(setCoins), []);
  return coins;
}

function CoinPill() {
  const coins = useCoins();
  return (
    <span data-coins style={{
      display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0, padding: '3px 8px', borderRadius: 999,
      border: '1px solid var(--hairline)', background: 'var(--paper-warm)', color: 'var(--ink)',
      fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
    }}>
      <span style={{ width: 12, height: 12, borderRadius: '50%', background: 'var(--coin)', flexShrink: 0 }} />
      코인 {coins}
    </span>
  );
}

// Coins.lastError() belongs to the operation whose promise just resolved, so read it in the first then
const coinStatus = p => p.then(value => ({ value, ok: !Coins.lastError() }));
const CN_grants = {};
// Each label is granted at most once per key (one key per won game), whatever re-renders or remounts happen.
function grantCoins(key, label, run) {
  const g = CN_grants[key] || (CN_grants[key] = { lines: [], error: false, seen: {}, chain: Promise.resolve() });
  if (label && !g.seen[label]) {
    g.seen[label] = true;
    g.chain = g.chain.then(async () => {
      const { value, ok } = await run();
      if (!ok) g.error = true;
      else if (value > 0) g.lines.push([label, value]);
    });
  }
  return g.chain.then(() => ({ lines: [...g.lines], error: g.error }));
}
const earnCoins = (amount, reason) => () => coinStatus(Coins.earn(amount, reason)).then(r => ({ ok: r.ok, value: amount }));
const claimDailyCoins = () => coinStatus(Coins.claimDaily());

const MS_FAN = [[0, -16, 4], [25, 0, -2], [50, 16, 4]];

function MS_Title() {
  return (
    <div style={{ textAlign: 'center', marginBottom: 4, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <div aria-hidden="true" style={{ position: 'relative', width: 120, height: 74, marginBottom: 2 }}>
        {MS_FAN.map(([c, rot, y], i) => (
          <div key={c} style={{
            position: 'absolute', left: 33 + (i - 1) * 26, top: y, width: 50, height: 70, borderRadius: 4, overflow: 'hidden',
            transform: `rotate(${rot}deg)`, transformOrigin: '50% 110%', boxShadow: '0 4px 10px color-mix(in srgb, var(--shadow) 40%, transparent)',
          }}><CardFace c={c} /></div>
        ))}
      </div>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 34, fontWeight: 700, letterSpacing: '-0.01em', color: 'var(--felt-ink)', margin: 0, textShadow: '0 2px 10px color-mix(in srgb, var(--shadow) 40%, transparent)' }}>솔리테어</h1>
      <p style={{ ...MS_note, margin: 0 }}>어느 판이든 끝까지 풀려요</p>
    </div>
  );
}

function MS_NicknameSetup({ user, onNickname, onLogout }) {
  const [name, setName] = React.useState('');
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) return setError('닉네임을 입력해 주세요.');
    setBusy(true);
    let saved = false;
    try {
      if (!(await window.checkNicknameAvailable(trimmed, user.uid))) return setError('이미 쓰는 닉네임입니다.');
      saved = await window.saveGameNickname(user.uid, trimmed);
      if (!saved) setError('닉네임을 저장하지 못했습니다.');
    } finally {
      setBusy(false);
    }
    if (saved) onNickname(trimmed);
  };

  return (
    <ScreenPage>
      <MS_Title />
      <p style={MS_note}>게임에서 쓸 닉네임을 정해 주세요.</p>
      <input autoFocus value={name} maxLength={12} placeholder="닉네임 (12자까지)"
        onChange={e => { setName(e.target.value); setError(''); }}
        onKeyDown={e => { if (e.key === 'Enter') submit(); }} style={MS_input} />
      {error && <p style={{ ...MS_note, color: 'var(--hint)' }}>{error}</p>}
      <PrimaryButton onClick={submit} disabled={busy}>{busy ? '확인 중' : '저장'}</PrimaryButton>
      <PrimaryButton variant="ghost" onClick={onLogout}>로그아웃</PrimaryButton>
    </ScreenPage>
  );
}

function StoreNotes({ store, offline }) {
  const warn = { ...MS_note, color: 'var(--hint)' };
  return (
    <>
      {offline && <p style={warn}>서버에 연결할 수 없어 기록은 이 탭을 닫을 때까지만 남습니다.</p>}
      {store.loading && <p style={MS_note}>기록을 불러오는 중</p>}
      {store.loadFailed && <p data-note="load-failed" style={warn}>기록을 불러오지 못해 이번 기록은 저장되지 않습니다.</p>}
      {store.saveFailed && <p data-note="save-failed" style={warn}>기록을 저장하지 못했습니다</p>}
    </>
  );
}

function MS_Stat({ label, value }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, minWidth: 0 }}>
      <span style={{ fontSize: 13, color: 'var(--ink-mute)', whiteSpace: 'nowrap' }}>{label}</span>
      <span style={{ fontSize: 20, fontWeight: 700, color: 'var(--ink)', fontVariantNumeric: 'tabular-nums' }}>{value}</span>
    </div>
  );
}

const MS_time = s => (Number.isFinite(s) ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : '-');

function MS_Segment({ value, options, onChange, name }) {
  return (
    <div role="radiogroup" aria-label={name} style={{ display: 'grid', gridTemplateColumns: `repeat(${options.length}, 1fr)`, gap: 4, padding: 4, borderRadius: 12, background: 'var(--paper-dark)' }}>
      {options.map(([v, label]) => {
        const on = v === value;
        return (
          <button key={v} role="radio" aria-checked={on} data-draw={v} onClick={() => onChange(v)} style={{
            minHeight: 44, borderRadius: 10, border: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)', fontSize: 15, fontWeight: 700,
            background: on ? 'var(--wine)' : 'transparent', color: on ? 'var(--wine-ink)' : 'var(--ink-soft)', touchAction: 'manipulation',
          }}>{label}</button>
        );
      })}
    </div>
  );
}

function MS_Toggle({ label, on, onChange }) {
  return (
    <button role="switch" aria-checked={on} data-setting="four" onClick={() => onChange(!on)} style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, width: '100%', minHeight: 44, padding: '0 4px',
      background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)', fontSize: 15, color: 'var(--ink)', touchAction: 'manipulation',
    }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        {label}
        <span aria-hidden="true" style={{ display: 'inline-flex', gap: 2 }}>
          {[0, 1, 2, 3].map(s => <svg key={s} viewBox="0 0 100 100" width="14" height="14" style={{ fill: CD_INK[s] }}><use href={'#cd-suit-' + s} /></svg>)}
        </span>
      </span>
      <span style={{ position: 'relative', width: 44, height: 26, borderRadius: 13, background: on ? 'var(--wine)' : 'var(--hairline)', transition: 'background .2s', flexShrink: 0 }}>
        <span style={{ position: 'absolute', top: 3, left: on ? 21 : 3, width: 20, height: 20, borderRadius: '50%', background: 'var(--paper-warm)', transition: 'left .2s', boxShadow: '0 1px 3px color-mix(in srgb, var(--shadow) 30%, transparent)' }} />
      </span>
    </button>
  );
}

// two overlapping tableau cards: a red 7 on a black 8
function MS_HowTo() {
  return (
    <div data-howto style={{ ...MS_card, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 14 }}>
      <div aria-hidden="true" style={{ position: 'relative', width: 50, height: 96, flexShrink: 0 }}>
        {[7, 19].map((c, i) => (
          <div key={c} style={{ position: 'absolute', left: 0, top: i * 26, width: 50, height: 70, borderRadius: 4, overflow: 'hidden', boxShadow: '0 2px 6px color-mix(in srgb, var(--shadow) 30%, transparent)' }}><CardFace c={c} /></div>
        ))}
      </div>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: 'var(--ink-soft)', wordBreak: 'keep-all' }}>
        빨강과 검정을 번갈아 한 단계씩 낮게 쌓아요. 네 무늬를 A부터 K까지 모으면 이겨요.
      </p>
    </div>
  );
}

function MainScreen({ user, offline = false, store, settings, saved, onSettings, onStart, onResume, onLogin, onLogout, onGuest, onNickname }) {
  const [askName, setAskName] = React.useState(false);
  const [guestName, setGuestName] = React.useState('');

  if (user && !user.guest && !user.name) return <MS_NicknameSetup user={user} onNickname={onNickname} onLogout={onLogout} />;

  const startGuest = async () => {
    await onGuest(guestName);
    setAskName(false);
  };
  const p = store.progress;
  const draw = settings.draw;
  const startNew = () => {
    if (!saved || window.confirm('이어 하던 판을 버리고 새 판을 시작할까요?')) onStart();
  };

  return (
    <ScreenPage width={420}>
      <MS_Title />
      <div data-progress style={{ ...MS_card, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700 }}>내 기록</span>
          <CoinPill />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
          <MS_Stat label="이긴 판" value={MS_num(p.wins)} />
          <MS_Stat label="한 판" value={MS_num(p.plays)} />
          <MS_Stat label="최고 시간" value={MS_time(p['bestTime' + draw])} />
          <MS_Stat label="최소 이동" value={MS_num(p['bestMoves' + draw])} />
        </div>
        <MS_Segment name="넘기기 방식" value={draw} options={[[1, '1장 넘기기'], [3, '3장 넘기기']]} onChange={v => onSettings({ ...settings, draw: v })} />
        <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-mute)', textAlign: 'center' }}>
          최고 기록은 넘기기 방식마다 따로 남습니다. 이기면 코인 {CoinRules.reward('solitaire', { draw })}
        </p>
      </div>
      <StoreNotes store={store} offline={offline} />
      {saved ? (
        <>
          <PrimaryButton onClick={onResume}>이어 하기 ({saved.draw}장 · 이동 {Klondike.moveCount(saved)})</PrimaryButton>
          <PrimaryButton variant="secondary" onClick={startNew} disabled={store.loading}>새로 시작</PrimaryButton>
        </>
      ) : (
        <PrimaryButton onClick={startNew} disabled={store.loading}>시작하기</PrimaryButton>
      )}

      <div style={{ ...MS_card, padding: '4px 12px' }}>
        <MS_Toggle label="네 가지 색 무늬" on={settings.four} onChange={v => onSettings({ ...settings, four: v })} />
      </div>

      <MS_HowTo />

      <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {user ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 16, fontWeight: 600, color: 'var(--felt-ink)' }}>
              {user.name}{user.guest && <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--felt-mute)', marginLeft: 6 }}>게스트</span>}
            </span>
            <div style={{ flexShrink: 0 }}>
              <PrimaryButton variant="ghost" onClick={onLogout}>{user.guest ? '나가기' : '로그아웃'}</PrimaryButton>
            </div>
          </div>
        ) : askName ? (
          <>
            <input autoFocus value={guestName} maxLength={12} placeholder="게스트 닉네임 (비우면 자동)"
              onChange={e => setGuestName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') startGuest(); }} style={MS_input} />
            <PrimaryButton variant="secondary" onClick={startGuest}>이 닉네임으로 시작</PrimaryButton>
            <PrimaryButton variant="ghost" onClick={onLogin}>로그인(구글)</PrimaryButton>
          </>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <PrimaryButton variant="ghost" onClick={onLogin} disabled={offline}>로그인(구글)</PrimaryButton>
            <PrimaryButton variant="ghost" onClick={() => setAskName(true)} disabled={offline}>게스트로 시작</PrimaryButton>
          </div>
        )}
        {(!store.persistent || !Coins.persistent()) && !store.loading && !store.loadFailed && <p data-note="login" style={MS_note}>로그인하면 기록과 코인이 저장됩니다</p>}
      </div>
      <AdSlot place="main" style={{ marginTop: 8 }} />
    </ScreenPage>
  );
}

Object.assign(window, { PrimaryButton, ScreenPage, MainScreen, StoreNotes, MS_num, MS_time, CoinPill, useCoins, coinStatus, grantCoins, earnCoins, claimDailyCoins });
