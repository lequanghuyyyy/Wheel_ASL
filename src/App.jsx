import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import Home from './components/Home';
import WheelGame from './components/WheelGame';
import MemberPanel from './components/MemberPanel';
import ImportDialog from './components/ImportDialog';
import BackgroundDialog from './components/BackgroundDialog';
import WinnerDialog from './components/WinnerDialog';
import Icon from './components/Icon';
import { GAMES } from './lib/games';
import { loadAll, save } from './lib/store';
import { makeMember, parseLines, randomIndex } from './lib/members';
import { DEFAULT_BACKGROUND, resolveBackground } from './lib/backgrounds';
import { unlockSound } from './lib/sound';

const CageGame = lazy(() => import('./components/CageGame'));

const gameFromHash = () => GAMES.find((g) => `#${g.id}` === window.location.hash) ?? null;

function useSaved(key, value, onFail) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return undefined;
    }
    const t = setTimeout(() => save(key, value).catch(onFail), 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, value]);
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

  const notify = useCallback((message, undo) => setToast({ message, undo, key: Date.now() }), []);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast]);

  const saveFailed = () => notify('Trình duyệt không cho lưu thêm. Danh sách sẽ mất khi đóng trang.');
  useSaved('members', members, saveFailed);
  useSaved('results', results, saveFailed);
  useSaved('background', background, saveFailed);
  useSaved('removeWinner', removeWinner, saveFailed);

  // Địa chỉ đổi theo kiểu quay để nút Back của trình duyệt hoạt động
  useEffect(() => {
    const sync = () => {
      setGame(gameFromHash());
      setSpinning(false);
      setWinner(null);
      setDialog(null);
    };
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  const go = (id) => {
    window.location.hash = id;
  };

  const spin = useCallback(() => {
    if (spinning || winner || dialog || !members.length || !gameRef.current) return;
    unlockSound();
    window.scrollTo({ top: 0, behavior: 'smooth' }); // trên điện thoại, danh sách nằm dưới vòng quay
    if (gameRef.current.spin(members[randomIndex(members.length)])) setSpinning(true);
  }, [spinning, winner, dialog, members]);

  const finish = (member, tone) => {
    const { name, photo } = member;
    const time = new Date().toLocaleTimeString('vi-VN', { hour12: false });
    setSpinning(false);
    setResults((prev) => [{ name, photo, tone, time }, ...prev]);
    setWinner({ member, tone, removed: removeWinner });
    if (removeWinner) removeMember(member.id);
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
    notify(`Đã thêm ${people.length} người.`, before.length ? () => setMembers(before) : undefined);
  };

  const openImport = (file = null) => {
    setDropped(file);
    setDialog('import');
  };

  if (!game) {
    return <Home memberCount={members.length} onPick={go} />;
  }

  const { image, color } = resolveBackground(background);
  const Game = game.id === 'long-cau' ? CageGame : WheelGame;

  return (
    <div
      className={`room ${panelOpen ? '' : 'solo'}`}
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
            <Icon name="back" size={18} /> Chọn kiểu khác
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
          <Suspense fallback={<p className="loading">Đang dựng lồng cầu…</p>}>
            <Game ref={gameRef} members={members} onDone={finish} onTap={spin} />
          </Suspense>
        </div>

        <div className="go">
          <button className="go-btn" onClick={spin} disabled={spinning || !members.length} title="Ctrl + Enter">
            {spinning ? game.busy : game.action}
          </button>
          {!members.length && <p>Thêm tên vào danh sách để bắt đầu</p>}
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
            notify('Đã xóa lịch sử trúng.', () => setResults(before));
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
