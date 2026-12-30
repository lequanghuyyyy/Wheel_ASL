function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    // Cần CORS để dùng được ảnh trong WebGL
    if (/^https?:/.test(src)) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không đọc được ảnh'));
    img.src = src;
  });
}

const cache = new Map();
export function getImage(src) {
  if (!cache.has(src)) {
    if (cache.size > 1500) cache.clear();
    cache.set(src, loadImage(src));
  }
  return cache.get(src);
}

async function withSource(source, draw) {
  const isBlob = source instanceof Blob;
  const url = isBlob ? URL.createObjectURL(source) : source;
  try {
    return draw(await loadImage(url));
  } finally {
    if (isBlob) URL.revokeObjectURL(url);
  }
}

// Ảnh đại diện: cắt vuông, ưu tiên phần trên vì mặt người thường nằm ở đó
export function toAvatar(source, size = 224) {
  return withSource(source, (img) => {
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(
      img,
      (img.naturalWidth - side) / 2,
      (img.naturalHeight - side) * 0.25,
      side,
      side,
      0,
      0,
      size,
      size
    );
    return canvas.toDataURL('image/jpeg', 0.84);
  });
}

export function toBackground(source, maxW = 1920, maxH = 1200) {
  return withSource(source, (img) => {
    const k = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * k);
    canvas.height = Math.round(img.naturalHeight * k);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.82);
  });
}
