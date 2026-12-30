import React, { useEffect, useRef, useState } from 'react';
import Avatar from './Avatar';
import Icon from './Icon';
import { makeMember, membersFromText, shuffled } from '../lib/members';
import { toAvatar } from '../lib/image';

function MemberRow({ member, index, onChange, onRemove, onPhoto }) {
  return (
    <li className="member">
      <button
        className="member-photo"
        onClick={onPhoto}
        aria-label={`${member.photo ? 'Đổi' : 'Thêm'} ảnh cho ${member.name}`}
        title={member.photo ? 'Đổi ảnh' : 'Thêm ảnh'}
      >
        <Avatar name={member.name} photo={member.photo} index={index} />
        <span className="member-camera">
          <Icon name="camera" size={16} />
        </span>
      </button>
      <input
        key={member.name}
        defaultValue={member.name}
        aria-label="Tên"
        spellCheck="false"
        onBlur={(e) => {
          const name = e.target.value.trim();
          if (!name) e.target.value = member.name;
          else if (name !== member.name) onChange({ ...member, name });
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
      />
      <button className="icon-btn small" onClick={onRemove} aria-label={`Bỏ ${member.name}`}>
        <Icon name="close" size={16} />
      </button>
    </li>
  );
}

export default function MemberPanel({
  members,
  setMembers,
  results,
  onClearResults,
  removeWinner,
  setRemoveWinner,
  onImport,
  notify,
  locked,
}) {
  const [tab, setTab] = useState('list');
  const [draft, setDraft] = useState('');
  const [text, setText] = useState(null); // khác null nghĩa là đang sửa dạng văn bản
  const photoInput = useRef(null);
  const photoTarget = useRef(null);
  const listRef = useRef(null);
  const grown = useRef(false);

  useEffect(() => {
    if (grown.current) listRef.current?.lastElementChild?.scrollIntoView({ block: 'nearest' });
    grown.current = false;
  }, [members]);

  const add = (e) => {
    e.preventDefault();
    const name = draft.trim();
    if (!name) return;
    grown.current = true;
    setMembers((prev) => [...prev, makeMember(name)]);
    setDraft('');
  };

  const pickPhoto = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const id = photoTarget.current;
    try {
      const photo = await toAvatar(file);
      setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, photo } : m)));
    } catch {
      notify('Không đọc được ảnh này. Bạn thử ảnh JPG hoặc PNG.');
    }
  };

  const clearAll = () => {
    const before = members;
    setMembers([]);
    setText((t) => (t === null ? null : ''));
    notify(`Đã xóa ${before.length} người.`, () => {
      setMembers(before);
      setText((t) => (t === null ? null : before.map((m) => m.name).join('\n')));
    });
  };

  // Các nút sắp xếp thay đổi danh sách, nên cập nhật luôn ô văn bản nếu đang mở
  const reorder = (next) => {
    setMembers(next);
    if (text !== null) setText(next.map((m) => m.name).join('\n'));
  };

  return (
    <aside className="panel" inert={locked ? '' : undefined} aria-label="Danh sách và kết quả">
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'list'} onClick={() => setTab('list')}>
          Danh sách <span className="count">{members.length}</span>
        </button>
        <button role="tab" aria-selected={tab === 'won'} onClick={() => setTab('won')}>
          Đã trúng <span className="count">{results.length}</span>
        </button>
      </div>

      {tab === 'list' ? (
        <>
          <form className="add" onSubmit={add}>
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Thêm một người"
              aria-label="Tên người cần thêm"
            />
            <button className="btn" disabled={!draft.trim()}>
              Thêm
            </button>
          </form>

          {(members.length > 0 || text !== null) && (
            <div className="tools">
              <button className="btn quiet" onClick={onImport}>
                <Icon name="sheet" size={18} /> Nhập từ Excel
              </button>
              <button className="icon-btn" onClick={() => reorder(shuffled(members))} title="Xáo trộn" aria-label="Xáo trộn">
                <Icon name="shuffle" />
              </button>
              <button
                className="icon-btn"
                onClick={() =>
                  reorder([...members].sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true })))
                }
                title="Xếp theo A–Z"
                aria-label="Xếp theo A–Z"
              >
                <Icon name="sort" />
              </button>
              <button
                className="icon-btn"
                aria-pressed={text !== null}
                onClick={() => setText(text === null ? members.map((m) => m.name).join('\n') : null)}
                title="Sửa dạng văn bản"
                aria-label="Sửa dạng văn bản"
              >
                <Icon name="text" />
              </button>
              <button className="icon-btn" onClick={clearAll} disabled={!members.length} title="Xóa hết" aria-label="Xóa hết">
                <Icon name="trash" />
              </button>
            </div>
          )}

          {text !== null ? (
            <textarea
              className="bulk"
              value={text}
              autoFocus
              spellCheck="false"
              aria-label="Danh sách, mỗi dòng một tên"
              placeholder="Mỗi dòng một tên"
              onChange={(e) => {
                setText(e.target.value);
                setMembers((prev) => membersFromText(e.target.value, prev));
              }}
            />
          ) : members.length ? (
            <ul className="members" ref={listRef}>
              {members.map((m, i) => (
                <MemberRow
                  key={m.id}
                  member={m}
                  index={i}
                  onChange={(next) => setMembers((prev) => prev.map((x) => (x.id === m.id ? next : x)))}
                  onRemove={() => setMembers((prev) => prev.filter((x) => x.id !== m.id))}
                  onPhoto={() => {
                    photoTarget.current = m.id;
                    photoInput.current.click();
                  }}
                />
              ))}
            </ul>
          ) : (
            <div className="empty">
              <button className="drop" onClick={onImport}>
                <Icon name="sheet" size={34} />
                <strong>Nhập danh sách từ Excel</strong>
                <span>Lấy cả tên lẫn ảnh trong file</span>
              </button>
              <button className="link" onClick={() => setText('')}>
                Hoặc dán danh sách tên
              </button>
            </div>
          )}

          <label className="switch">
            <input type="checkbox" checked={removeWinner} onChange={(e) => setRemoveWinner(e.target.checked)} />
            <span>Trúng rồi thì bỏ khỏi danh sách</span>
          </label>
          <input ref={photoInput} type="file" accept="image/*" hidden onChange={pickPhoto} />
        </>
      ) : results.length ? (
        <>
          <ol className="members won" reversed>
            {results.map((r, i) => (
              <li className="member" key={results.length - i}>
                <span className="won-no">{results.length - i}</span>
                <Avatar name={r.name} photo={r.photo} tone={r.tone} index={results.length - i} />
                <span className="won-name">{r.name}</span>
                <time>{r.time}</time>
              </li>
            ))}
          </ol>
          <button className="btn quiet wide" onClick={onClearResults}>
            Xóa lịch sử trúng
          </button>
        </>
      ) : (
        <p className="empty">Chưa có ai trúng. Quay một lượt rồi xem lại ở đây.</p>
      )}
    </aside>
  );
}
