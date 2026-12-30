import React, { useEffect, useRef } from 'react';
import { GAMES } from '../lib/games';
import { paintWheel } from './WheelGame';

const SAMPLE = ['Minh Anh', 'Tuấn', 'Ngọc Hà', 'Bảo', 'Thu Trang', 'Khôi', 'Diệu Linh', 'Phúc', 'Hải Yến', 'Sơn'].map(
  (name) => ({ name })
);

function WheelPicture() {
  const ref = useRef(null);
  useEffect(() => {
    let live = true;
    const paint = () => live && ref.current && paintWheel(ref.current, 640, SAMPLE);
    paint();
    document.fonts.load('40px "Paytone One"', 'Aăđêơư').then(paint);
    return () => {
      live = false;
    };
  }, []);
  return <canvas ref={ref} className="pick-wheel" aria-hidden="true" />;
}

export default function Home({ memberCount, onPick }) {
  return (
    <main className="home">
      <header className="home-head">
        <h1>Hôm nay quay kiểu nào?</h1>
        <p>
          {memberCount > 0
            ? `Danh sách ${memberCount} người lần trước vẫn còn, chọn kiểu nào cũng dùng được.`
            : 'Chọn một kiểu, sau đó thêm tên hoặc nhập danh sách từ Excel.'}
        </p>
      </header>
      <div className="picks">
        {GAMES.map((g) => (
          <button key={g.id} className="pick" data-room={g.id} onClick={() => onPick(g.id)}>
            <span className="pick-text">
              <span className="pick-name">{g.name}</span>
              <span className="pick-blurb">{g.blurb}</span>
            </span>
            {g.id === 'vong-quay' ? (
              <WheelPicture />
            ) : (
              <img className="pick-cage" src="/long-cau.webp" width="943" height="909" alt="" />
            )}
          </button>
        ))}
      </div>
    </main>
  );
}
