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

export default function Home({ memberCount, last, onPick }) {
  return (
    <main className="home">
      <header className="home-head">
        <h1>Chọn kiểu quay</h1>
        <p>
          {memberCount > 0
            ? `Đang có ${memberCount} người trong danh sách`
            : 'Chưa có danh sách, vào trong rồi nhập'}
        </p>
      </header>
      <div className="picks">
        {GAMES.map((g) => (
          <button key={g.id} className="pick" data-room={g.id}
            style={{ viewTransitionName: g.id === last ? 'room' : undefined }}
            onClick={(e) => {
              // Thẻ được bấm sẽ nở ra thành phòng quay
              document.querySelectorAll('.pick').forEach((n) => (n.style.viewTransitionName = 'none'));
              e.currentTarget.style.viewTransitionName = 'room';
              onPick(g.id);
            }}>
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
