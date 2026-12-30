import React, { useEffect, useRef } from 'react';
import { TONES, prefersReducedMotion } from '../lib/members';

// Giấy màu bắn ra từ hai góc dưới rồi rơi xuống
export default function Confetti({ skip }) {
  const ref = useRef(null);
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    const colors = [...TONES.filter((t) => t !== skip), '#fff'];
    const power = Math.sqrt(2 * 1500 * h);
    const bits = Array.from({ length: Math.min(190, 70 + w / 9) }, (_, i) => {
      const left = i % 2 === 0;
      const speed = power * (0.45 + Math.random() * 0.55);
      const angle = 0.12 + Math.random() * 0.75;
      return {
        x: left ? -10 : w + 10,
        y: h + 10,
        vx: (left ? 1 : -1) * Math.sin(angle) * speed * Math.min(1.1, w / h),
        vy: -Math.cos(angle) * speed,
        size: 7 + Math.random() * 9,
        round: Math.random() < 0.3,
        turn: Math.random() * 6,
        spin: (Math.random() - 0.5) * 12,
        flip: Math.random() * 6,
        sway: Math.random() * 6,
        color: colors[i % colors.length],
        wait: Math.random() * 0.35 + 0.25,
      };
    });
    let last = performance.now();
    let frame = requestAnimationFrame(function draw(now) {
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;
      ctx.clearRect(0, 0, w, h);
      let alive = false;
      for (const b of bits) {
        b.wait -= dt;
        if (b.wait > 0) {
          alive = true;
          continue;
        }
        b.vy += 1500 * dt;
        b.vx *= 1 - 1.1 * dt;
        if (b.vy > 210) b.vy = 210; // giấy rơi chậm vì cản gió
        b.sway += dt * 3;
        b.x += (b.vx + Math.sin(b.sway) * 45) * dt;
        b.y += b.vy * dt;
        b.turn += b.spin * dt;
        b.flip += dt * 7;
        if (b.y < h + 30 || b.vy < 0) alive = true;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.turn);
        ctx.scale(1, Math.cos(b.flip));
        ctx.fillStyle = b.color;
        ctx.beginPath();
        if (b.round) ctx.arc(0, 0, b.size / 2, 0, Math.PI * 2);
        else ctx.roundRect(-b.size / 2, -b.size * 0.8, b.size, b.size * 1.6, 2);
        ctx.fill();
        ctx.restore();
      }
      if (alive) frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [skip]);
  return <canvas className="confetti" ref={ref} aria-hidden="true" />;
}
