import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Home from './components/Home';
import WheelGame from './components/WheelGame';
import MemberPanel from './components/MemberPanel';
import ImportDialog from './components/ImportDialog';
import BackgroundDialog from './components/BackgroundDialog';
import OddsPage from './components/OddsPage';
import WinnerDialog from './components/WinnerDialog';
import Icon from './components/Icon';
import { GAMES } from './lib/games';
import { loadAll, loadKey, save, subscribeChanges } from './lib/store';
import { pickByChance } from './lib/odds';
import { makeMember, parseLines, prefersReducedMotion } from './lib/members';
import { DEFAULT_BACKGROUND, resolveBackground } from './lib/backgrounds';
import { unlockSound } from './lib/sound';

const CageGame = lazy(() => import('./components/CageGame'));

// Trang chỉnh tỉ lệ không có link từ màn chính, chỉ vào bằng địa chỉ này.
// Đổi ở đây thì đổi cả trong vercel.json.
const ODDS_PATH = '/1231232312315112003';
const isOddsPage = () => window.location.pathname.replace(/\/$/, '') === ODDS_PATH;
const gameFromHash = () => GAMES.find((g) => `#${g.id}` === window.location.hash) ?? null;

const SYNC_KEYS = ['members', 'results', 'background', 'removeWinner'];

function useSaved(key, value, { onFail, pendingRef, remoteRef }) {
  const prevRef = useRef(value);
  const timerRef = useRef(0);
  const seqRef = useRef(0);
  const latestRef = useRef({ key, value, onFail });
  latestRef.current = { key, value, onFail };

  const flush = useCallback(() => {
    if (!timerRef.current) return;
    clearTimeout(timerRef.current);
    timerRef.current = 0;
    const { key: k, value: v, onFail: fail } = latestRef.current;
    const seq = ++seqRef.current;
    pendingRef.current.set(k, seq);
    save(k, v)
      .catch(fail)
      .finally(() => {
        if (pendingRef.current.get(k) === seq) pendingRef.current.delete(k);
      });
  }, [pendingRef]);

  useEffect(() => {
    if (Object.is(prevRef.current, value)) return undefined;
    prevRef.current = value;
    if (Object.is(remoteRef.current[key], value)) {
      delete remoteRef.current[key];
      return undefined;
    }
    const seq = ++seqRef.current;
    pendingRef.current.set(key, seq);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(flush, 80);
    return () => clearTimeout(timerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, value]);

  useEffect(() => {
    const onHide = () => {
      if (document.hidden) flush();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [flush]);
}

export default function App() {
  const [initial, setInitial] = useState(null);
  useEffect(() => {
    loadAll().then((data) =>
      setInitial({
        ...data,
        members: data.members ?? parseLines(data.legacyText ?? '').map((name) => makeMember(name)),
      })
    );
  }, []);
  return initial && <Main initial={initial} />;
}

function Main({ initial }) {
  const [game, setGame] = useState(gameFromHash);
  const [oddsPage, setOddsPage] = useState(isOddsPage);
  const [last, setLast] = useState(() => gameFromHash()?.id ?? null);
  const [members, setMembers] = useState(initial.members);
  const [results, setResults] = useState(initial.results);
  const [background, setBackground] = useState(initial.background ?? DEFAULT_BACKGROUND);
  const [removeWinner, setRemoveWinner] = useState(initial.removeWinner);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState(null);
  const [dialog, setDialog] = useState(null); // 'import' | 'background'
  const [dropped, setDropped] = useState(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [toast, setToast] = useState(null);
  const gameRef = useRef(null);
  const pendingRef = useRef(new Map());
  const remoteRef = useRef({});
  const readSeqRef = useRef({});
  const spinningRef = useRef(spinning);
  const deferredMembersRef = useRef(undefined);
  const valuesRef = useRef({ members, results, background, removeWinner });
  valuesRef.current = { members, results, background, removeWinner };

  const notify = useCallback((message, undo) => setToast({ message, undo, key: Date.now() }), []);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast]);

  const saveFailed = () => notify('Không lưu được, đóng trang là mất danh sách');
  const saveOpts = { onFail: saveFailed, pendingRef, remoteRef };
  useSaved('members', members, saveOpts);
  useSaved('results', results, saveOpts);
  useSaved('background', background, saveOpts);
  useSaved('removeWinner', removeWinner, saveOpts);

  useEffect(() => {
    spinningRef.current = spinning;
    if (!spinning && deferredMembersRef.current !== undefined) {
      const deferred = deferredMembersRef.current;
      deferredMembersRef.current = undefined;
      if (!Object.is(valuesRef.current.members, deferred)) {
        remoteRef.current.members = deferred;
        setMembers(deferred);
      }
    }
  }, [spinning]);

  // Đồng bộ tức thì khi tab chỉnh tỉ lệ (hoặc tab khác) lưu thay đổi vào IndexedDB
  useEffect(() => {
    const setters = {
      members: setMembers,
      results: setResults,
      background: setBackground,
      removeWinner: setRemoveWinner,
    };
    const pullKey = async (key) => {
      if (!(key in setters) || pendingRef.current.has(key)) return;
      const seq = (readSeqRef.current[key] ?? 0) + 1;
      readSeqRef.current[key] = seq;
      const next = await loadKey(key).catch(() => undefined);
      if (readSeqRef.current[key] !== seq || pendingRef.current.has(key) || next === undefined) return;
      if (key === 'members' && spinningRef.current) {
        deferredMembersRef.current = next;
        return;
      }
      if (Object.is(valuesRef.current[key], next)) return;
      remoteRef.current[key] = next;
      setters[key](next);
    };
    const unsubscribe = subscribeChanges(pullKey);
    const onVisible = () => {
      if (!document.hidden) SYNC_KEYS.forEach(pullKey);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  useEffect(() => {
    const update = () => {
      const next = gameFromHash();
      setGame(next);
      if (next) setLast(next.id);
      setOddsPage(isOddsPage());
      setSpinning(false);
      setWinner(null);
      setDialog(null);
    };
    const sync = () => {
      if (document.startViewTransition && !prefersReducedMotion()) {
        document.startViewTransition(() => flushSync(update));
      } else update();
    };
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  const go = (id) => {
    window.history.pushState(null, '', id ? `/#${id}` : '/');
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const spin = useCallback(() => {
    if (spinning || winner || dialog || !members.length || !gameRef.current) return;
    unlockSound();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (gameRef.current.spin(pickByChance(members))) setSpinning(true);
  }, [spinning, winner, dialog, members]);

  const finish = (member, tone, from) => {
    const { name, photo } = member;
    const time = new Date().toLocaleTimeString('vi-VN', { hour12: false });
    setSpinning(false);
    setResults((prev) => [{ name, photo, tone, time }, ...prev]);
    setWinner({ member, tone, from, removed: removeWinner });
    const deferred = deferredMembersRef.current;
    if (deferred !== undefined) {
      deferredMembersRef.current = undefined;
      if (removeWinner) {
        setMembers(deferred.filter((m) => m.id !== member.id));
      } else if (!Object.is(valuesRef.current.members, deferred)) {
        remoteRef.current.members = deferred;
        setMembers(deferred);
      }
    } else if (removeWinner) {
      removeMember(member.id);
    }
  };
  const removeMember = (id) => setMembers((prev) => prev.filter((m) => m.id !== id));

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        spin();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [spin]);

  const applyImport = (people, mode) => {
    const before = members;
    setMembers(mode === 'append' ? [...before, ...people] : people);
    setDialog(null);
    window.scrollTo({ top: 0 });
    notify(`Đã thêm ${people.length} người`, before.length ? () => setMembers(before) : undefined);
  };

  const openImport = (file = null) => {
    setDropped(file);
    setDialog('import');
  };

  if (oddsPage) {
    return <OddsPage members={members} setMembers={setMembers} onBack={() => go(last ?? '')} />;
  }

  if (!game) {
    return <Home last={last} memberCount={members.length} onPick={go} />;
  }

  const { image, color } = resolveBackground(background);
  const Game = game.id === 'long-cau' ? CageGame : WheelGame;

  return (
    <div
      className={`room ${panelOpen ? '' : 'solo'} ${spinning || winner ? 'live' : ''}`}
      data-room={game.id}
      style={{
        ...(color && { '--room': color }),
        ...(image && {
          backgroundImage: `linear-gradient(rgb(20 16 40 / ${background.dim ?? 20}%), rgb(20 16 40 / ${background.dim ?? 20}%)), url("${image}")`,
        }),
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!spinning && !dialog && !winner && e.dataTransfer.files[0]) openImport(e.dataTransfer.files[0]);
      }}
    >
      <main className="stage">
        <nav className="bar">
          <button className="btn white" onClick={() => go('')}>
            <Icon name="back" size={18} /> Đổi kiểu quay
          </button>
          <span className="bar-end">
            <button className="icon-btn white" onClick={() => setDialog('background')} title="Đổi nền" aria-label="Đổi nền">
              <Icon name="image" />
            </button>
            <button
              className="icon-btn white"
              onClick={() =>
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen?.().catch(() => {})
              }
              title="Toàn màn hình"
              aria-label="Toàn màn hình"
            >
              <Icon name="expand" />
            </button>
            <button
              className="icon-btn white"
              aria-pressed={panelOpen}
              onClick={() => setPanelOpen((o) => !o)}
              title={panelOpen ? 'Ẩn danh sách' : 'Hiện danh sách'}
              aria-label={panelOpen ? 'Ẩn danh sách' : 'Hiện danh sách'}
            >
              <Icon name="list" />
            </button>
          </span>
        </nav>

        <h1 className="sr-only">{game.name}</h1>
        <div className="game">
          <Suspense fallback={<p className="loading">Đang tải…</p>}>
            <Game ref={gameRef} members={members} onDone={finish} onTap={spin} />
          </Suspense>
        </div>

        <div className="go">
          <button className="go-btn" onClick={spin} disabled={spinning || !members.length} title="Ctrl + Enter">
            {spinning ? 'Đang quay' : 'Quay'}
          </button>
          {!members.length && <p>Chưa có tên nào</p>}
        </div>
      </main>

      {panelOpen && (
        <MemberPanel
          members={members}
          setMembers={setMembers}
          results={results}
          onClearResults={() => {
            const before = results;
            setResults([]);
            notify('Đã xóa lịch sử', () => setResults(before));
          }}
          removeWinner={removeWinner}
          setRemoveWinner={setRemoveWinner}
          onImport={() => openImport()}
          notify={notify}
          locked={spinning}
        />
      )}

      {dialog === 'import' && (
        <ImportDialog
          initialFile={dropped}
          currentCount={members.length}
          onApply={applyImport}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'background' && (
        <BackgroundDialog background={background} setBackground={setBackground} onClose={() => setDialog(null)} />
      )}
      {winner && (
        <WinnerDialog
          winner={winner.member}
          tone={winner.tone}
          from={winner.from}
          removed={winner.removed}
          onRemove={() => {
            removeMember(winner.member.id);
            setWinner(null);
          }}
          onClose={() => setWinner(null)}
        />
      )}
      {toast && !spinning && (
        <div className="toast" role="status" key={toast.key}>
          {toast.message}
          {toast.undo && (
            <button
              onClick={() => {
                toast.undo();
                setToast(null);
              }}
            >
              Hoàn tác
            </button>
          )}
        </div>
      )}
    </div>
  );
}
