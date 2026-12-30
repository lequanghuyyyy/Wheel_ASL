import React, { useRef, useState } from 'react';
import Dialog from './Dialog';
import Icon from './Icon';
import { COLORS, PHOTOS, resolveBackground } from '../lib/backgrounds';
import { toBackground } from '../lib/image';

export default function BackgroundDialog({ background, setBackground, onClose }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const input = useRef(null);
  const set = (patch) => {
    setError('');
    setBackground((prev) => ({ ...prev, ...patch }));
  };

  const upload = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      set({ type: 'data', value: await toBackground(file) });
    } catch {
      setError('Không đọc được ảnh này. Bạn thử ảnh JPG hoặc PNG.');
    }
  };

  const useLink = (e) => {
    e.preventDefault();
    const link = url.trim();
    const img = new Image();
    img.onload = () => set({ type: 'url', value: link });
    img.onerror = () => setError('Link này không mở ra ảnh. Bạn kiểm tra lại link.');
    img.src = link;
  };

  const chosen = (id) => background.type === 'preset' && background.value === id;

  return (
    <Dialog title="Đổi nền" className="background" onClose={onClose}>
      <h2>Đổi nền</h2>
      <div className="swatches">
        {COLORS.map((c) => (
          <button
            key={c.id}
            className="swatch"
            aria-pressed={chosen(c.id)}
            onClick={() => set({ type: 'preset', value: c.id })}
          >
            <span className={c.value ? '' : 'auto'} style={{ background: c.value ?? undefined }} />
            {c.name}
          </button>
        ))}
        {PHOTOS.map((p) => (
          <button
            key={p.id}
            className="swatch"
            aria-pressed={chosen(p.id)}
            onClick={() => set({ type: 'preset', value: p.id })}
          >
            <span style={{ backgroundImage: `url("${p.thumb}")` }} />
            {p.name}
          </button>
        ))}
      </div>

      <button className="btn quiet wide" onClick={() => input.current.click()}>
        <Icon name="image" size={18} /> Chọn ảnh từ máy
      </button>
      <input ref={input} type="file" accept="image/*" hidden onChange={upload} />

      <form className="add" onSubmit={useLink}>
        <input type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Hoặc dán link ảnh" aria-label="Link ảnh nền" />
        <button className="btn">Dùng</button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {resolveBackground(background).image && (
        <label className="range">
          Làm tối ảnh nền
          <input
            type="range"
            min="0"
            max="90"
            value={background.dim ?? 20}
            onChange={(e) => setBackground((prev) => ({ ...prev, dim: Number(e.target.value) }))}
          />
        </label>
      )}
    </Dialog>
  );
}
