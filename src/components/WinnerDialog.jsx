import React, { useRef } from 'react';
import Dialog from './Dialog';
import Confetti from './Confetti';
import { prefersReducedMotion } from '../lib/members';

// Màu của người trúng loang ra kín màn hình, bắt đầu từ quả bóng hoặc kim
export default function WinnerDialog({ winner, tone, from, removed, onRemove, onClose }) {
  const leaving = useRef(false);
  const leave = (then) => {
    if (leaving.current) return;
    leaving.current = true;
    const node = document.querySelector('dialog.winner');
    if (prefersReducedMotion() || !node) {
      then();
      return;
    }
    node
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out', fill: 'forwards' })
      .finished.then(then, then);
  };
  return (
    <Dialog
      title={`${winner.name} trúng`}
      className="winner"
      style={{ '--tone': tone, '--x': `${from.x}px`, '--y': `${from.y}px` }}
      onClose={() => leave(onClose)}
    >
      <Confetti skip={tone} />
      {winner.photo && <img className="winner-photo" src={winner.photo} alt="" />}
      <p>Chúc mừng</p>
      <h2>{winner.name}</h2>
      <div className="dialog-actions">
        <button className="btn" onClick={() => leave(onClose)} autoFocus>
          Đóng
        </button>
        {!removed && (
          <button className="btn clear" onClick={() => leave(onRemove)}>
            Loại khỏi danh sách
          </button>
        )}
      </div>
    </Dialog>
  );
}
