import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { INK, TONES, prefersReducedMotion, toneAt } from '../lib/members';
import { getImage } from '../lib/image';
import { tick } from '../lib/sound';

const TAU = Math.PI * 2;

// Tên quá dài thì bỏ bớt họ và đệm, giữ lại tên gọi
function fitName(ctx, name, room) {
  const fits = (s) => ctx.measureText(s).width <= room;
  const words = name.split(' ');
  while (words.length > 1 && !fits(words.join(' '))) words.shift();
  let label = words.join(' ');
  while (label.length > 2 && !fits(label)) label = `${label.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
  return label;
}

export function paintWheel(canvas, size, members, photos = new Map()) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.height = Math.round(size * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const c = size / 2;
  const rim = size * 0.028;
  const radius = c - rim;
  const blank = members.length === 0;
  const count = blank ? 8 : members.length;
  const arc = TAU / count;

  // Mọi ô dùng chung một cỡ chữ, vừa với tên dài nhất nhưng không nhỏ quá mức đọc được
  const inner = size * (count > 24 ? 0.16 : 0.11);
  const hasPhotos = members.some((m) => photos.has(m.photo));
  const room = radius - size * (hasPhotos ? 0.15 : 0.03) - inner;
  const tallest = Math.min(size * 0.06, (radius - size * 0.12) * arc * 0.6);
  ctx.font = '100px "Paytone One", sans-serif';
  const longest = Math.max(1, ...members.map((m) => ctx.measureText(m.name).width));
  const font = Math.min(tallest, Math.max((room / longest) * 100, size * 0.029));

  ctx.beginPath();
  ctx.arc(c, c, c, 0, TAU);
  ctx.fillStyle = '#fff';
  ctx.fill();

  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(i * arc);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, 0, arc);
    ctx.closePath();
    ctx.fillStyle = blank ? (i % 2 ? '#eceaf8' : '#dedbf2') : toneAt(i, count);
    ctx.fill();
    if (count > 1 && count <= 60) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = Math.min(3, size * 0.005);
      ctx.stroke();
    }
    if (blank) {
      ctx.restore();
      continue;
    }

    ctx.rotate(arc / 2);
    const { name, photo } = members[i];
    let edge = radius - size * 0.03;
    const img = photo && photos.get(photo);
    if (img) {
      const half = Math.tan(Math.min(arc, 2) / 2);
      const r = Math.min(size * 0.062, (radius * half) / (1 + half) - 3);
      if (r > 7) {
        const x = radius - size * 0.022 - r;
        ctx.beginPath();
        ctx.arc(x, 0, r + 2, 0, TAU);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, 0, r, 0, TAU);
        ctx.clip();
        ctx.drawImage(img, x - r, -r, r * 2, r * 2);
        ctx.restore();
        edge = x - r - size * 0.018;
      }
    }
    if (font >= 5) {
      ctx.font = `${font}px "Paytone One", sans-serif`;
      ctx.fillStyle = INK;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(fitName(ctx, name, edge - inner), edge, font * 0.04);
    }
    ctx.restore();
  }
}

const WheelGame = forwardRef(function WheelGame({ members, onDone, onTap }, ref) {
  const hostRef = useRef(null);
  const discRef = useRef(null);
  const canvasRef = useRef(null);
  const needleRef = useRef(null);
  const angle = useRef(0);
  const frame = useRef(0);
  const photos = useRef(new Map());

  const paint = useCallback(() => {
    const size = Math.floor(Math.min(hostRef.current.clientWidth, hostRef.current.clientHeight));
    if (size < 40) return;
    discRef.current.style.width = discRef.current.style.height = `${size}px`;
    discRef.current.style.setProperty('--size', `${size}px`);
    paintWheel(canvasRef.current, size, members, photos.current);
  }, [members]);

  useEffect(() => {
    let live = true;
    paint();
    document.fonts.load('40px "Paytone One"', 'Aăđêơư').then(() => live && paint());
    const missing = [...new Set(members.map((m) => m.photo))].filter((p) => p && !photos.current.has(p));
    if (missing.length) {
      Promise.allSettled(
        missing.map((p) => getImage(p).then((img) => photos.current.set(p, img)))
      ).then(() => live && paint());
    }
    const observer = new ResizeObserver(paint);
    observer.observe(hostRef.current);
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [paint, members]);

  const settle = useRef(0);
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      clearTimeout(settle.current);
    },
    []
  );

  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useImperativeHandle(ref, () => ({
    spin(winner) {
      const count = members.length;
      const index = members.indexOf(winner);
      const arc = TAU / count;
      const quick = prefersReducedMotion();
      // Kim nằm bên phải (góc 0). Dừng ở một điểm bất kỳ trong ô của người trúng.
      const stop = -(index + 0.08 + Math.random() * 0.84) * arc;
      const from = angle.current;
      const turns = (quick ? 1 : 7) * TAU;
      const travel = turns + ((((stop - from) % TAU) + TAU) % TAU);
      const length = quick ? 1200 : 5600 + Math.random() * 900;
      const begin = performance.now();
      let lastSlot = Math.floor(from / arc);
      let kick = 0;

      const animate = (now) => {
        const t = Math.min(Math.max((now - begin) / length, 0), 1);
        angle.current = from + travel * (1 - (1 - t) ** 4);
        canvasRef.current.style.transform = `rotate(${angle.current}rad)`;
        const slot = Math.floor(angle.current / arc);
        if (slot !== lastSlot) {
          lastSlot = slot;
          kick = 1;
          tick();
        }
        kick *= 0.86;
        needleRef.current.style.transform = `rotate(${kick * 16}deg)`;
        if (t < 1) {
          frame.current = requestAnimationFrame(animate);
        } else {
          needleRef.current.style.transform = '';
          angle.current %= TAU;
          settle.current = setTimeout(() => doneRef.current(winner, toneAt(index, count)), 450);
        }
      };
      frame.current = requestAnimationFrame(animate);
      return true;
    },
  }));

  return (
    <div className="wheel" ref={hostRef}>
      <div className="wheel-disc" ref={discRef} onClick={onTap} role="img" aria-label={`Vòng quay có ${members.length} ô`}>
        <canvas ref={canvasRef} />
        <span className="wheel-light" />
        <span className="wheel-hub" />
        <span className="wheel-needle" ref={needleRef}>
          <svg viewBox="0 0 60 44" aria-hidden="true">
            <path d="M6 18.500 42 3.500C51 0 58 8 58 22s-7 22-16 18.500L6 25.500c-3.300-1.400-3.300-5.600 0-7Z" fill={INK} />
            <circle cx="43" cy="22" r="6" fill={TONES[1]} />
          </svg>
        </span>
      </div>
    </div>
  );
});

export default WheelGame;
