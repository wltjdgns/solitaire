const APP_SETTINGS_KEY = 'solitaire-settings';

function APP_loadSettings() {
  try {
    const o = JSON.parse(localStorage.getItem(APP_SETTINGS_KEY)) || {};
    return { draw: o.draw === 3 ? 3 : 1, four: o.four === true };
  } catch (e) { return { draw: 1, four: false }; }
}

function App() {
  const [screen, setScreen] = React.useState('main');
  const [result, setResult] = React.useState(null);
  const [run, setRun] = React.useState(null);
  const [user, setUser] = React.useState(null);
  const [store, setStore] = React.useState(ProgressStore.get);
  const [settings, setSettings] = React.useState(APP_loadSettings);
  const finishedRef = React.useRef(new Set());

  React.useEffect(() => ProgressStore.subscribe(setStore), []);
  React.useEffect(() => {
    if (!FIREBASE_READY) { Coins.refresh(); return; }
    return auth.onAuthStateChanged(async u => {
      Coins.refresh();
      if (u && !u.isAnonymous) {
        const name = await window.fetchUserNickname(u.uid);
        setUser({ uid: u.uid, name, guest: false });
      } else {
        setUser(isGuest && currentUser ? { uid: currentUser.uid, name: currentUser.displayName, guest: true } : null);
      }
    });
  }, []);
  React.useEffect(() => {
    ProgressStore.setIdentity(user && { uid: user.uid, guest: user.guest });
    Coins.refresh();
  }, [user && user.uid, user && user.guest]);
  React.useEffect(() => {
    if (settings.four) document.documentElement.dataset.four = '1';
    else delete document.documentElement.dataset.four;
    try { localStorage.setItem(APP_SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* blocked */ }
  }, [settings]);

  const playing = screen === 'game';
  React.useEffect(() => { GameHub.setPlaying(playing); }, [playing]);
  React.useEffect(() => {
    if (!playing) return;
    const confirmLeave = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', confirmLeave);
    return () => window.removeEventListener('beforeunload', confirmLeave);
  }, [playing]);

  const saved = React.useMemo(() => (screen === 'main' ? GS_saved.load() : null), [screen, run]);

  const startGame = (draw, code = null, resume = null) => {
    if (!resume) GS_saved.clear();
    setRun(r => ({ key: (r ? r.key : 0) + 1, id: Date.now() + ':' + Math.random().toString(36).slice(2, 8), draw, code, resume }));
    setScreen('game');
  };
  const toMain = () => setScreen('main');

  // One grant per won game: the run id keys both the record commit and the coin grants.
  const handleFinish = report => {
    const id = run.id;
    if (finishedRef.current.has(id)) return;
    finishedRef.current.add(id);
    const before = ProgressStore.get().progress;
    ProgressStore.commit(p => SolitaireProgress.applyWin(p, report));
    setResult({ id, report, before, earned: null });
    setScreen('result');
    grantCoins(id, '이긴 판', earnCoins(CoinRules.reward('solitaire', { draw: report.draw }), 'solitaire-win'));
    grantCoins(id, '오늘의 첫 판', claimDailyCoins).then(earned => setResult(x => (x && x.id === id ? { ...x, earned } : x)));
  };

  const handleGuest = async name => {
    const nickname = name?.trim() || '게스트' + Math.floor(Math.random() * 9000 + 1000);
    window.resetGuestSession();
    isGuest = true;
    let uid = 'guest-' + Math.random().toString(36).slice(2, 10);
    try {
      uid = (await auth.signInAnonymously()).user.uid;
    } catch (e) {
      console.warn('익명 로그인 실패:', e.code || e.message);
    }
    currentUser = { uid, displayName: nickname };
    Coins.refresh();
    setUser({ uid, name: nickname, guest: true });
  };

  const handleLogout = async () => {
    await window.logout();
    Coins.refresh();
    setUser(null);
    setScreen('main');
  };

  let content;
  if (screen === 'game' && run) {
    content = (
      <GameScreen key={run.key} run={run} onFinish={handleFinish} onQuit={toMain}
        onStarted={() => ProgressStore.commit(SolitaireProgress.applyStart)}
        onNewGame={() => startGame(run.draw)} />
    );
  } else if (screen === 'result' && result) {
    const r = result.report;
    content = (
      <ResultScreen result={result} store={store} offline={!FIREBASE_READY}
        onNext={() => startGame(r.draw)} onReplay={() => startGame(r.draw, r.code)} onMain={toMain} />
    );
  } else {
    content = (
      <MainScreen
        user={user}
        offline={!FIREBASE_READY}
        store={store}
        settings={settings}
        saved={saved}
        onSettings={setSettings}
        onStart={() => startGame(settings.draw)}
        onResume={() => { const g = GS_saved.load(); if (g) startGame(g.draw, null, g); }}
        onLogin={() => window.login()}
        onLogout={handleLogout}
        onGuest={handleGuest}
        onNickname={name => setUser(u => ({ ...u, name }))}
      />
    );
  }

  return (
    <div style={{
      height: '100%', overflowX: 'hidden', overflowY: playing ? 'hidden' : 'auto',
      color: 'var(--felt-ink)', fontFamily: 'var(--font-body)',
    }} className="felt">
      <CardDefs />
      {content}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
