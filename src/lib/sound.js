let ctx;

// Trình duyệt chỉ cho phát tiếng sau thao tác của người dùng, gọi hàm này khi bấm quay
export function unlockSound() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch {
    // Máy không hỗ trợ âm thanh thì quay im lặng
  }
}

function blip(type, freq, volume, length) {
  if (!ctx || ctx.state !== 'running') return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain).connect(ctx.destination);
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + length);
  osc.start();
  osc.stop(ctx.currentTime + length);
}

export const tick = () => blip('sine', 750 + Math.random() * 250, 0.06, 0.05);
export const clack = (force) =>
  blip('triangle', 1300 + Math.random() * 1100, Math.min(0.05, 0.012 * force), 0.035);
