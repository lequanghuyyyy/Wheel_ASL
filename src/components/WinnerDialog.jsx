import React, { useMemo } from 'react';
import Dialog from './Dialog';
import { TONES, prefersReducedMotion } from '../lib/members';

export default function WinnerDialog({ winner, tone, removed, onRemove, onClose }) {
  const confetti = useMemo(
    () =>
      prefersReducedMotion()
        ? []
        : Array.from({ length: 46 }, (_, i) => ({
            left: `${Math.random() * 100}%`,
            background: TONES[i % TONES.length],
            '--d': `${10 + Math.random() * 22}px`,
            '--drift': `${(Math.random() - 0.5) * 160}px`,
            animationDuration: `${2 + Math.random() * 1.8}s`,
            animationDelay: `${Math.random() * 0.5}s`,
          })),
    []
  );
  return (
    <Dialog title={`${winner.name} trúng`} className="winner" style={{ '--tone': tone }} onClose={onClose}>
      <div className="confetti" aria-hidden="true">
        {confetti.map((style, i) => (
          <i key={i} style={style} />
        ))}
      </div>
      {winner.photo && <img className="winner-photo" src={winner.photo} alt="" />}
      <p>Chúc mừng</p>
      <h2>{winner.name}</h2>
      <div className="dialog-actions">
        <button className="btn" onClick={onClose} autoFocus>
          Xong
        </button>
        {!removed && (
          <button className="btn clear" onClick={onRemove}>
            Bỏ khỏi danh sách
          </button>
        )}
      </div>
    </Dialog>
  );
}
