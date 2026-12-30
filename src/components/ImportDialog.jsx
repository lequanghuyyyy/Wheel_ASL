import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Dialog from './Dialog';
import Avatar from './Avatar';
import Icon from './Icon';
import { SheetError, columnLetter, extractPeople, guessLayout, readSheets } from '../lib/sheet';
import { toAvatar } from '../lib/image';
import { makeMember } from '../lib/members';

export default function ImportDialog({ initialFile, currentCount, onApply, onClose }) {
  const [file, setFile] = useState(null);
  const [sheets, setSheets] = useState(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [layout, setLayout] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  // Ảnh đã thu nhỏ, theo nguồn ảnh. null nghĩa là không đọc được.
  const [photos, setPhotos] = useState(() => new Map());
  const input = useRef(null);

  const open = useCallback(async (next) => {
    setError('');
    setBusy(true);
    try {
      // Nhường một nhịp để giao diện kịp báo đang đọc
      await new Promise((r) => setTimeout(r, 30));
      const found = await readSheets(next);
      setFile(next);
      setSheets(found);
      setSheetIndex(0);
      setLayout(guessLayout(found[0]));
      setPhotos(new Map());
    } catch (e) {
      setSheets(null);
      setError(e instanceof SheetError ? e.message : 'Không đọc được file này. Bạn thử lưu lại thành .xlsx rồi chọn lại.');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (initialFile) open(initialFile);
  }, [initialFile, open]);

  const sheet = sheets?.[sheetIndex];
  const people = useMemo(() => (sheet && layout ? extractPeople(sheet, layout) : []), [sheet, layout]);

  useEffect(() => {
    let live = true;
    const queue = [...new Set(people.map((p) => p.source))].filter((s) => s && !photos.has(s));
    if (!queue.length) return undefined;
    const done = new Map();
    const worker = async () => {
      while (live && queue.length) {
        const source = queue.shift();
        done.set(source, await toAvatar(source).catch(() => null));
      }
    };
    Promise.all(Array.from({ length: 4 }, worker)).then(
      () => live && setPhotos((prev) => new Map([...prev, ...done]))
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [people]);

  const withPhoto = people.filter((p) => p.hasPicture);
  const loading = people.some((p) => p.source && !photos.has(p.source));
  const ready = people.filter((p) => photos.get(p.source)).length;
  const failed = withPhoto.length - ready;

  const apply = (mode) =>
    onApply(
      people.map((p) => makeMember(p.name, photos.get(p.source) ?? null)),
      mode
    );

  const columns = layout
    ? Array.from({ length: layout.width }, (_, i) => ({
        i,
        label: (layout.headerRow >= 0 && sheet.rows[layout.headerRow][i]) || `Cột ${columnLetter(i)}`,
      })).filter(({ i }) => i === layout.nameCol || sheet.rows.some((r, n) => n > layout.headerRow && r[i]))
    : [];

  return (
    <Dialog title="Nhập danh sách từ Excel" className="import" onClose={onClose}>
      <h2>{sheets ? 'Kiểm tra lại danh sách' : 'Nhập danh sách từ Excel'}</h2>
      <input
        ref={input}
        type="file"
        accept=".xlsx,.xlsm,.csv,.tsv,.xls"
        hidden
        onChange={(e) => {
          const next = e.target.files[0];
          e.target.value = '';
          if (next) open(next);
        }}
      />

      {!sheets && (
        <>
          <button
            className={`drop ${over ? 'over' : ''}`}
            onClick={() => input.current.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setOver(false);
              if (e.dataTransfer.files[0]) open(e.dataTransfer.files[0]);
            }}
            disabled={busy}
          >
            <Icon name="sheet" size={40} />
            <strong>{busy ? 'Đang đọc file…' : 'Chọn file hoặc kéo thả vào đây'}</strong>
            <span>.xlsx hoặc .csv</span>
          </button>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <p className="hint">
            File cần một cột tên. Muốn có ảnh thì chèn ảnh vào cùng dòng với tên, hoặc để một cột chứa link ảnh.{' '}
            <a href="/danh-sach-mau.xlsx" download>
              Tải file mẫu
            </a>
          </p>
          <p className="hint">File được đọc ngay trên máy bạn, không gửi lên máy chủ nào.</p>
        </>
      )}

      {sheets && (
        <>
          <p className="file-line">
            <span>{file.name}</span>
            <button className="link" onClick={() => input.current.click()}>
              Chọn file khác
            </button>
          </p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="fields">
            {sheets.length > 1 && (
              <label>
                Trang tính
                <select
                  value={sheetIndex}
                  onChange={(e) => {
                    const i = Number(e.target.value);
                    setSheetIndex(i);
                    setLayout(guessLayout(sheets[i]));
                  }}
                >
                  {sheets.map((s, i) => (
                    <option key={s.name} value={i}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Cột tên
              <select
                value={layout.nameCol}
                onChange={(e) => setLayout({ ...layout, nameCol: Number(e.target.value), familyCol: -1 })}
              >
                {columns.map(({ i, label }) => (
                  <option key={i} value={i}>
                    {i === layout.nameCol && layout.familyCol >= 0
                      ? `${sheet.rows[layout.headerRow][layout.familyCol]} + ${label}`
                      : label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <p className="summary" role="status">
            <strong>{people.length} người</strong>
            {withPhoto.length > 0 && (loading ? ', đang đọc ảnh…' : `, ${ready} người có ảnh`)}
            {!loading && failed > 0 && `. ${failed} ảnh không mở được, sẽ hiện chữ cái đầu của tên.`}
          </p>

          {people.length ? (
            <ul className="preview">
              {people.map((p, i) => (
                <li key={p.row}>
                  <Avatar name={p.name} photo={photos.get(p.source)} index={i} />
                  <span>{p.name}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">Cột này không có tên nào. Bạn chọn cột khác ở trên.</p>
          )}

          <div className="dialog-actions">
            {currentCount > 0 && (
              <button className="btn quiet" disabled={!people.length || loading} onClick={() => apply('append')}>
                Thêm vào {currentCount} người đang có
              </button>
            )}
            <button className="btn" disabled={!people.length || loading} onClick={() => apply('replace')}>
              {currentCount > 0 ? 'Thay danh sách cũ' : `Dùng danh sách này`}
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}
