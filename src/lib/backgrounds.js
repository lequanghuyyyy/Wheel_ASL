const photo = (id, w) => `https://images.unsplash.com/${id}?q=80&w=${w}&auto=format&fit=crop`;

export const COLORS = [
  { id: 'default', name: 'Theo kiểu quay', value: null },
  { id: 'mint', name: 'Bạc hà', value: '#c4ead7' },
  { id: 'rose', name: 'Hồng phấn', value: '#ffd3dd' },
  { id: 'sky', name: 'Da trời', value: '#c5e4fb' },
  { id: 'night', name: 'Đêm', value: '#2f2b52' },
];

export const PHOTOS = [
  { id: 'galaxy', name: 'Vũ trụ', photo: 'photo-1506703719100-a0f3a48c0f86' },
  { id: 'neon', name: 'Đèn neon', photo: 'photo-1508739773434-c26b3d09e071' },
  { id: 'casino', name: 'Sòng bài', photo: 'photo-1518609878373-06d740f60d8b' },
  { id: 'wood', name: 'Vân gỗ', photo: 'photo-1546484396-fb3fc6f95f98' },
  { id: 'sunset', name: 'Trời sao', photo: 'photo-1519681393784-d120267933ba' },
].map((p) => ({ ...p, url: photo(p.photo, 1920), thumb: photo(p.photo, 300) }));

export const DEFAULT_BACKGROUND = { type: 'preset', value: 'default', dim: 20 };

export function resolveBackground(bg) {
  if (bg.type !== 'preset') return { image: bg.value };
  const image = PHOTOS.find((p) => p.id === bg.value)?.url;
  if (image) return { image };
  return { color: COLORS.find((c) => c.id === bg.value)?.value ?? null };
}
