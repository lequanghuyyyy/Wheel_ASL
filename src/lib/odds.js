// member.odds: phần trăm đặt riêng (0-100), hoặc null/undefined là tự chia đều phần còn lại.

export const hasCustomOdds = (members) => members.some((m) => m.odds != null);

// Trả về xác suất từng người, tổng bằng 1
export function chances(members) {
  if (!members.length) return [];
  const fixed = members.reduce((sum, m) => sum + (m.odds ?? 0), 0);
  const free = members.filter((m) => m.odds == null).length;
  const share = free ? Math.max(0, 100 - fixed) / free : 0;
  const raw = members.map((m) => m.odds ?? share);
  const total = raw.reduce((a, b) => a + b, 0);
  return raw.map((x) => (total > 0 ? x / total : 1 / members.length));
}

export function pickByChance(members) {
  const buf = new Uint32Array(2);
  crypto.getRandomValues(buf);
  let left = (buf[0] * 2 ** 21 + (buf[1] >>> 11)) / 2 ** 53;
  const odds = chances(members);
  for (let i = 0; i < members.length; i++) {
    if (odds[i] <= 0) continue;
    left -= odds[i];
    if (left < 0) return members[i];
  }
  return members[odds.findLastIndex((x) => x > 0)];
}
