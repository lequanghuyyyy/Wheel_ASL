import React, { useState } from 'react';
import Avatar from './Avatar';
import Icon from './Icon';
import { chances, hasCustomOdds } from '../lib/odds';

const percent = (x) => `${(x * 100).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%`;

export default function OddsPage({ members, setMembers, onBack }) {
  const [query, setQuery] = useState('');
  const odds = chances(members);
  const fixed = members.reduce((sum, m) => sum + (m.odds ?? 0), 0);
  const free = members.filter((m) => m.odds == null).length;
  const find = query.trim().toLocaleLowerCase('vi');

  const set = (id, text) => {
    const value = text === '' ? null : Math.min(100, Math.max(0, Number(text)));
    if (Number.isNaN(value)) return;
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, odds: value } : m)));
  };

  let warning = '';
  if (fixed > 100) warning = `Tổng đang là ${fixed}%, quá 100%. Máy sẽ tự chia lại theo tỉ lệ.`;
  else if (members.length && !free && fixed < 100) {
    warning = `Tổng mới được ${fixed}%. Máy sẽ tự chia lại cho đủ 100%.`;
  }

  return (
    <main className="odds">
      <nav className="bar">
        <button className="btn white" onClick={onBack}>
          <Icon name="back" size={18} /> Về trang quay
        </button>
        <button
          className="btn white plain"
          disabled={!hasCustomOdds(members)}
          onClick={() => setMembers((prev) => prev.map((m) => ({ ...m, odds: null })))}
        >
          Chia đều lại
        </button>
      </nav>
      <h1>Tỉ lệ trúng</h1>
      <p className="hint">
        Điền % cho người cần chỉnh, ai để trống thì chia đều phần còn lại. Điền 0 là không tham gia. Khi có chỉnh, màn
        hình quay sẽ có dòng ghi chú.
      </p>
      {members.length > 8 && (
        <div className="add">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm tên" aria-label="Tìm tên" />
        </div>
      )}
      {warning && (
        <p className="error" role="status">
          {warning}
        </p>
      )}
      {members.length ? (
        <ul className="odds-list">
          {members.map((m, i) =>
            m.name.toLocaleLowerCase('vi').includes(find) ? (
              <li key={m.id}>
                <Avatar name={m.name} photo={m.photo} index={i} />
                <span className="odds-name">{m.name}</span>
                <span className="odds-real">{percent(odds[i])}</span>
                <label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    inputMode="decimal"
                    value={m.odds ?? ''}
                    placeholder="–"
                    aria-label={`Tỉ lệ của ${m.name}`}
                    onChange={(e) => set(m.id, e.target.value)}
                  />
                  %
                </label>
              </li>
            ) : null
          )}
        </ul>
      ) : (
        <p className="hint">Chưa có ai trong danh sách.</p>
      )}
    </main>
  );
}
