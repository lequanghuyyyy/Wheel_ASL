// Danh sách có kèm ảnh nên lưu ở IndexedDB, localStorage chỉ chứa được khoảng 5MB.
let dbPromise;
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('quay-ten') : null;

function openDb() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('quay-ten', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function get(key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction('kv').objectStore('kv').get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadKey(key) {
  return get(key);
}

export async function save(key, value) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction('kv', 'readwrite');
    tx.objectStore('kv').put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
  channel?.postMessage({ key });
}

// Báo cho các tab đang mở khác biết khi dữ liệu trong IndexedDB vừa đổi
export function subscribeChanges(onChange) {
  if (!channel) return () => {};
  const handler = (e) => {
    if (e.data?.key) onChange(e.data.key);
  };
  channel.addEventListener('message', handler);
  return () => channel.removeEventListener('message', handler);
}

// Dữ liệu của phiên bản cũ (localStorage)
function legacy(key, parse) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? undefined : parse(raw);
  } catch {
    return undefined;
  }
}

export async function loadAll() {
  const keys = ['members', 'results', 'background', 'removeWinner'];
  const saved = await Promise.all(keys.map((k) => get(k).catch(() => undefined)));
  const [members, results, background, removeWinner] = saved;
  return {
    members,
    // "15, 17" là danh sách mẫu của bản cũ, không phải dữ liệu người dùng nhập
    legacyText: members ? undefined : legacy('won_items', (s) => (s === '15\n17' ? '' : s)),
    results:
      results ??
      legacy('won_results', (s) => JSON.parse(s).map((r) => ({ name: r.val, time: r.time }))) ??
      [],
    background: background ?? legacy('won_bg', JSON.parse),
    removeWinner: removeWinner ?? legacy('won_remove_winner', (s) => s === 'true') ?? false,
  };
}
