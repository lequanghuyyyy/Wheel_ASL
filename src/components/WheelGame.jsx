import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { INK, TONES, prefersReducedMotion, toneAt } from '../lib/members';
import { getImage } from '../lib/image';
import { tick } from '../lib/sound';

const TAU = Math.PI * 2;

// Các ô luôn chia đều để mọi người đều hiển thị bình thường (kể cả người 0%)
function slotAngles(count) {
  const arc = TAU / count;
  return Array.from({ length: count + 1 }, (_, i) => i * arc);
}

const slotAt = (starts, angle) => {
  const at = ((-angle % TAU) + TAU) % TAU;
  const i = starts.findIndex((s) => s > at);
  return i < 0 ? starts.length - 2 : i - 1;
};

// Đường chạy của vòng: tăng tốc nhanh rồi trôi chậm dần tới lúc dừng
const GLIDE = (() => {
  const n = 600;
  const out = [0];
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const speed = Math.min(1, (t / 0.1) ** 1.5) * (1 - t) ** 2.7;
    out.push(out[i - 1] + speed);
  }
  return out.map((x) => x / out[n]);
})();
const glide = (t) => {
  const x = t * (GLIDE.length - 1);
  const i = Math.min(Math.floor(x), GLIDE.length - 2);
  return GLIDE[i] + (GLIDE[i + 1] - GLIDE[i]) * (x - i);
};

// Tên quá dài thì bỏ bớt họ và đệm, giữ lại tên gọi
function fitName(ctx, name, room) {
  const fits = (s) => ctx.measureText(s).width <= room;
  const words = name.split(' ');
  while (words.length > 1 && !fits(words.join(' '))) words.shift();
  let label = words.join(' ');
  while (label.length > 2 && !fits(label)) label = `${label.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
  return label;
}

export function paintWheel(canvas, size, members, photos = new Map(), focus = null) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.height = Math.round(size * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const c = size / 2;
  const rim = size * 0.028;
  const radius = c - rim;
  const blank = members.length === 0;
  const count = blank ? 8 : members.length;
  const starts = blank ? null : slotAngles(count);
  const evenArc = TAU / count;

  // Mọi ô dùng chung một cỡ chữ, vừa với tên dài nhất nhưng không nhỏ quá mức đọc được
  const inner = size * (count > 24 ? 0.16 : 0.11);
  const hasPhotos = members.some((m) => photos.has(m.photo));
  const room = radius - size * (hasPhotos ? 0.15 : 0.03) - inner;
  const tallest = Math.min(size * 0.06, (radius - size * 0.12) * evenArc * 0.6);
  ctx.font = '100px "Paytone One", sans-serif';
  const longest = Math.max(1, ...members.map((m) => ctx.measureText(m.name).width));
  const font = Math.min(tallest, Math.max((room / longest) * 100, size * (count > 16 ? 0.029 : 0.042)));

  ctx.beginPath();
  ctx.arc(c, c, c, 0, TAU);
  ctx.fillStyle = '#fff';
  ctx.fill();

  for (let i = 0; i < count; i++) {
    const arc = blank ? evenArc : starts[i + 1] - starts[i];
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(blank ? i * arc : starts[i]);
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
    const own = Math.min(font, edge * arc * 0.62);
    if (own >= 5) {
      ctx.font = `${own}px "Paytone One", sans-serif`;
      ctx.fillStyle = INK;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(fitName(ctx, name, edge - inner), edge, own * 0.04);
    }
    if (focus && focus.index !== i) {
      ctx.rotate(-arc / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, 0, arc);
      ctx.closePath();
      ctx.fillStyle = `rgb(255 255 255 / ${focus.amount * 0.72})`;
      ctx.fill();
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
  const focus = useRef(null); // ô vừa trúng, các ô khác mờ đi

  const paint = useCallback(() => {
    const size = Math.floor(Math.min(hostRef.current.clientWidth, hostRef.current.clientHeight));
    if (size < 40) return;
    discRef.current.style.width = discRef.current.style.height = `${size}px`;
    discRef.current.style.setProperty('--size', `${size}px`);
    paintWheel(canvasRef.current, size, members, photos.current, focus.current);
  }, [members]);

  const visualKey = members.map((m) => `${m.id}|${m.name}|${m.photo ?? ''}`).join('\n');
  const prevVisualKey = useRef(visualKey);

  useEffect(() => {
    let live = true;
    if (prevVisualKey.current !== visualKey) {
      prevVisualKey.current = visualKey;
      focus.current = null;
    }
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
  }, [paint, members, visualKey]);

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
      const starts = slotAngles(count);
      const quick = prefersReducedMotion();
      if (focus.current) {
        focus.current = null;
        paint();
      }
      // Kim nằm bên phải (góc 0). Dừng ở một điểm bất kỳ trong ô của người trúng.
      const stop = -(starts[index] + (0.08 + Math.random() * 0.84) * (starts[index + 1] - starts[index]));
      const windUp = quick ? 0 : 420;
      const from = angle.current;
      const low = from - (quick ? 0 : 0.2);
      const travel = (quick ? 1 : 8) * TAU + ((((stop - low) % TAU) + TAU) % TAU);
      const length = quick ? 1200 : 6400 + Math.random() * 900;
      const begin = performance.now();
      let lastSlot = slotAt(starts, from);
      let kick = 0;

      const reveal = () => {
        const start = performance.now();
        const fade = (now) => {
          const amount = Math.min(Math.max((now - start) / 320, 0), 1);
          focus.current = { index, amount };
          paint();
          if (amount < 1) frame.current = requestAnimationFrame(fade);
        };
        fade(start);
        settle.current = setTimeout(() => {
          const box = needleRef.current.getBoundingClientRect();
          doneRef.current(winner, toneAt(index, count), { x: box.left, y: box.top + box.height / 2 });
        }, 1000);
      };

      const animate = (now) => {
        const passed = Math.max(now - begin, 0);
        const t = Math.min(Math.max((passed - windUp) / length, 0), 1);
        if (passed < windUp) {
          // Kéo ngược một chút lấy đà
          angle.current = from + (low - from) * Math.sin(((passed / windUp) * Math.PI) / 2);
        } else {
          angle.current = low + travel * glide(t);
        }
        canvasRef.current.style.transform = `rotate(${angle.current}rad)`;
        const slot = slotAt(starts, angle.current);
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
          reveal();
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
