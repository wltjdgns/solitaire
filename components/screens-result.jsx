const RS_CARD = { background: 'var(--paper-warm)', border: '1px solid var(--hairline)', borderRadius: 16, color: 'var(--ink)', boxShadow: '0 6px 20px color-mix(in srgb, var(--shadow) 28%, transparent)' };
const RS_LINE = { fontSize: 15, color: 'var(--ink-soft)', fontVariantNumeric: 'tabular-nums', display: 'flex', justifyContent: 'space-between', gap: 12 };
const RS_NEW = { marginLeft: 6, padding: '1px 7px', borderRadius: 999, background: 'var(--wine)', color: 'var(--wine-ink)', fontSize: 12, fontWeight: 700 };

function RS_Big({ label, value }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
      <span style={{ fontSize: 13, color: 'var(--ink-mute)' }}>{label}</span>
      <span style={{ fontSize: 26, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
    </div>
  );
}

function ResultScreen({ result, store, offline = false, onNext, onReplay, onMain }) {
  const { report, before, earned } = result;
  const p = store.progress;
  const d = report.draw;
  const prevTime = before['bestTime' + d], prevMoves = before['bestMoves' + d];
  const newTime = !report.rescued && (prevTime === null || report.time < prevTime);
  const newMoves = !report.rescued && (prevMoves === null || report.moves < prevMoves);
  return (
    <ScreenPage width={420}>
      <div data-result="outcome" style={{ ...RS_CARD, padding: '18px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontSize: 15, color: 'var(--ink-soft)' }}>{d}장 넘기기 · 판 {report.code}</div>
        <div style={{ fontFamily: 'var(--font-court)', fontSize: 'clamp(40px, 12vw, 56px)', fontWeight: 700, lineHeight: 1.1, color: 'var(--wine)' }}>승리</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <RS_Big label="시간" value={MS_time(report.time)} />
          <RS_Big label="이동" value={MS_num(report.moves)} />
        </div>
      </div>
      <div data-result="best" style={{ ...RS_CARD, padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ fontSize: 16, fontWeight: 700 }}>{d}장 넘기기 최고 기록</span>
        <div style={RS_LINE}><span>최고 시간</span><span>{MS_time(p['bestTime' + d])}{newTime && <span data-new style={RS_NEW}>새 기록</span>}</span></div>
        <div style={RS_LINE}><span>최소 이동</span><span>{MS_num(p['bestMoves' + d])}{newMoves && <span data-new style={RS_NEW}>새 기록</span>}</span></div>
        <div style={RS_LINE}><span>이긴 판 / 한 판</span><span>{MS_num(p.wins)} / {MS_num(p.plays)}</span></div>
        {report.rescued && <div data-note="rescued" style={{ ...RS_LINE, color: 'var(--wine)' }}>막힌 판 풀기를 써서 최고 기록에는 반영되지 않았습니다.</div>}
      </div>
      <div data-result="coins" style={{ ...RS_CARD, padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>코인</span>
          <CoinPill />
        </div>
        {!earned && <div style={RS_LINE}><span>코인 받는 중</span></div>}
        {earned && earned.lines.map(([label, n]) => <div key={label} data-earned style={RS_LINE}><span>{label}</span><span>+{n}</span></div>)}
        {earned && earned.error && <div style={{ ...RS_LINE, color: 'var(--danger)' }}>코인을 저장하지 못했습니다.</div>}
      </div>
      <StoreNotes store={store} offline={offline} />
      <PrimaryButton onClick={onNext} disabled={store.loading}>다음 판</PrimaryButton>
      <PrimaryButton variant="secondary" onClick={onReplay}>같은 판 다시 하기</PrimaryButton>
      <PrimaryButton variant="ghost" onClick={onMain}>처음으로</PrimaryButton>
      <AdSlot place="result" style={{ marginTop: 8 }} />
    </ScreenPage>
  );
}

Object.assign(window, { ResultScreen });
