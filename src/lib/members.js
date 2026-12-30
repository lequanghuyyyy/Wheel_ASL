export const INK = '#23203a';

// Màu bóng và màu ô, đều đủ sáng để đọc chữ mực đậm ở trên
export const TONES = ['#ff7a66', '#ffc93f', '#6fa8ff', '#5cc98b', '#ffa6c4', '#b59cff'];

let counter = 0;
export function makeMember(name, photo = null) {
  counter += 1;
  return { id: `${Date.now().toString(36)}-${counter}`, name, photo };
}

// Màu cho ô thứ i trên vòng, tránh để ô cuối trùng màu với ô đầu
export function toneAt(i, count) {
  if (count > 1 && i === count - 1 && i % TONES.length === 0) return TONES[2];
  return TONES[i % TONES.length];
}

// Tên gọi: "Nguyễn Văn An" -> "An"
export function givenName(name) {
  return name.trim().split(/\s+/).pop() || '';
}

export const parseLines = (text) =>
  text
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

// Sửa danh sách dạng văn bản mà vẫn giữ ảnh của những người đã có
export function membersFromText(text, current) {
  const names = parseLines(text);
  const pool = [...current];
  const matched = names.map((name) => {
    const at = pool.findIndex((m) => m.name === name);
    return at < 0 ? null : pool.splice(at, 1)[0];
  });
  const sameLength = names.length === current.length;
  return names.map((name, i) => {
    if (matched[i]) return matched[i];
    // Cùng số dòng nghĩa là đang sửa chính tả ngay tại dòng đó
    if (sameLength && pool.includes(current[i])) return { ...current[i], name };
    return makeMember(name);
  });
}

// Số nguyên ngẫu nhiên đều trong [0, n)
export function randomIndex(n) {
  const limit = Math.floor(2 ** 32 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % n;
}

export function shuffled(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Chữ hiện trong ô tròn khi không có ảnh: chữ cái đầu của tên, hoặc cả số nếu tên là số
export function initial(name) {
  const last = givenName(name);
  return /^\d+$/.test(last) ? last.slice(-3) : last.slice(0, 1).toUpperCase();
}
