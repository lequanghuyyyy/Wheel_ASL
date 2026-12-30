// Đọc .xlsx/.csv ngay trên trình duyệt, file không được gửi đi đâu.
// Tự đọc phần zip + XML để lấy được cả ảnh: ảnh đặt trên ô, ảnh "Place in Cell" của Excel,
// ảnh DISPIMG của WPS và công thức =IMAGE("...").
import { unzipSync, strFromU8 } from 'fflate';

export class SheetError extends Error {}

const els = (node, name) => (node ? Array.from(node.getElementsByTagNameNS('*', name)) : []);
const el = (node, name) => els(node, name)[0];
const attr = (node, name) => {
  if (!node) return null;
  const hit = Array.from(node.attributes).find((a) => a.localName === name);
  return hit ? hit.value : null;
};
const relId = (node, name) =>
  Array.from(node?.attributes ?? []).find((a) => a.localName === name && a.name.includes(':'))?.value;

const MIME = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
};

function openPackage(bytes) {
  let files;
  try {
    files = unzipSync(bytes);
  } catch {
    throw new SheetError('Không mở được file này. File có thể bị hỏng hoặc đang đặt mật khẩu.');
  }
  const xml = (path) =>
    files[path]
      ? new DOMParser().parseFromString(strFromU8(files[path]), 'application/xml')
      : undefined;
  const resolve = (from, target) => {
    if (target.startsWith('/')) return target.slice(1);
    const parts = from.split('/').slice(0, -1);
    for (const p of target.split('/')) {
      if (p === '..') parts.pop();
      else if (p !== '.') parts.push(p);
    }
    return parts.join('/');
  };
  const rels = (path) => {
    const at = path.lastIndexOf('/') + 1;
    const doc = xml(`${path.slice(0, at)}_rels/${path.slice(at)}.rels`);
    const map = new Map();
    for (const r of els(doc, 'Relationship')) {
      const target = r.getAttribute('Target');
      map.set(r.getAttribute('Id'), {
        type: r.getAttribute('Type').split('/').pop(),
        path: r.getAttribute('TargetMode') === 'External' ? target : resolve(path, target),
      });
    }
    return map;
  };
  const image = (path) => {
    if (/^https?:/.test(path)) return path;
    const data = files[path];
    const mime = MIME[path.split('.').pop().toLowerCase()];
    return data && mime ? new Blob([data], { type: mime }) : null;
  };
  return { xml, rels, image };
}

function colIndex(ref) {
  let n = 0;
  for (const ch of ref.match(/^[A-Z]+/)?.[0] ?? '') n = n * 26 + ch.charCodeAt(0) - 64;
  return n - 1;
}

// Ảnh "Place in Cell" của Excel 365: ô -> metadata -> rich value -> file ảnh
function richImageLookup(pkg) {
  const meta = pkg.xml('xl/metadata.xml');
  const values = els(pkg.xml('xl/richData/rdrichvalue.xml'), 'rv');
  const relPath = 'xl/richData/richValueRel.xml';
  const relList = els(pkg.xml(relPath), 'rel');
  if (!meta || !values.length || !relList.length) return () => null;

  const structures = els(pkg.xml('xl/richData/rdrichvaluestructure.xml'), 's');
  const future = els(meta, 'futureMetadata').find((f) => f.getAttribute('name') === 'XLRICHVALUE');
  const futureIndex = els(future, 'rvb').map((r) => Number(r.getAttribute('i')));
  const valueMeta = els(el(meta, 'valueMetadata'), 'rc').map((r) => Number(r.getAttribute('v')));
  const targets = pkg.rels(relPath);

  return (vm) => {
    const rv = values[futureIndex[valueMeta[vm - 1]]];
    if (!rv) return null;
    const keys = els(structures[Number(rv.getAttribute('s'))], 'k').map((k) => k.getAttribute('n'));
    const at = keys.findIndex((k) => k?.endsWith('LocalImageIdentifier'));
    const value = els(rv, 'v')[Math.max(at, 0)]?.textContent;
    const target = targets.get(relId(relList[Number(value)], 'id'));
    return target ? pkg.image(target.path) : null;
  };
}

function wpsImageLookup(pkg) {
  const path = 'xl/cellimages.xml';
  const targets = pkg.rels(path);
  const byName = new Map();
  for (const pic of els(pkg.xml(path), 'pic')) {
    const target = targets.get(attr(el(pic, 'blip'), 'embed'));
    if (target) byName.set(attr(el(pic, 'cNvPr'), 'name'), target.path);
  }
  return (id) => (byName.has(id) ? pkg.image(byName.get(id)) : null);
}

const EMU_PER_POINT = 12700;

function readSheet(pkg, path, strings, richImage, wpsImage) {
  const doc = pkg.xml(path);
  const rows = [];
  const heights = [];
  const images = [];
  const defaultHeight = Number(attr(el(doc, 'sheetFormatPr'), 'defaultRowHeight')) || 15;

  let nextRow = 0;
  for (const row of els(doc, 'row')) {
    const r = row.getAttribute('r') ? Number(row.getAttribute('r')) - 1 : nextRow;
    nextRow = r + 1;
    if (row.getAttribute('ht')) heights[r] = Number(row.getAttribute('ht'));
    const cells = [];
    let nextCol = 0;
    for (const c of els(row, 'c')) {
      const ref = c.getAttribute('r');
      const col = ref ? colIndex(ref) : nextCol;
      nextCol = col + 1;
      const type = c.getAttribute('t');
      const raw = el(c, 'v')?.textContent ?? '';
      const formula = el(c, 'f')?.textContent ?? '';

      let picture = null;
      const wpsId = /DISPIMG\(\s*"([^"]+)"/i.exec(formula + raw)?.[1];
      const imageUrl = /\bIMAGE\(\s*"([^"]+)"/i.exec(formula)?.[1];
      if (c.getAttribute('vm')) picture = richImage(Number(c.getAttribute('vm')));
      else if (wpsId) picture = wpsImage(wpsId);
      else if (imageUrl) picture = imageUrl;
      if (picture) {
        images.push({ row: r, col, source: picture });
        continue;
      }

      let text = raw;
      if (type === 's') text = strings[Number(raw)] ?? '';
      else if (type === 'inlineStr') text = els(c, 't').map((t) => t.textContent).join('');
      else if (type === 'e') text = '';
      cells[col] = text.replace(/\s+/g, ' ').trim();
    }
    rows[r] = cells;
  }

  // Ảnh nổi: xếp vào dòng chứa tâm của ảnh
  const top = (r) => {
    let y = 0;
    for (let i = 0; i < r; i++) y += heights[i] ?? defaultHeight;
    return y;
  };
  const rowAt = (y) => {
    let r = 0;
    for (let edge = heights[0] ?? defaultHeight; edge <= y && r < 100000; ) {
      r += 1;
      edge += heights[r] ?? defaultHeight;
    }
    return r;
  };
  const point = (node) => ({
    row: Number(el(node, 'row')?.textContent ?? 0),
    col: Number(el(node, 'col')?.textContent ?? 0),
    off: Number(el(node, 'rowOff')?.textContent ?? 0) / EMU_PER_POINT,
  });
  for (const rel of pkg.rels(path).values()) {
    if (rel.type !== 'drawing') continue;
    const drawing = pkg.xml(rel.path);
    const targets = pkg.rels(rel.path);
    for (const anchor of [...els(drawing, 'twoCellAnchor'), ...els(drawing, 'oneCellAnchor')]) {
      const blip = el(anchor, 'blip');
      const target = targets.get(attr(blip, 'embed') ?? attr(blip, 'link'));
      if (!target) continue;
      const from = point(el(anchor, 'from'));
      const start = top(from.row) + from.off;
      const toNode = el(anchor, 'to');
      let end;
      if (toNode) {
        const to = point(toNode);
        end = top(to.row) + to.off;
      } else {
        end = start + Number(attr(el(anchor, 'ext'), 'cy') ?? 0) / EMU_PER_POINT;
      }
      images.push({
        row: rowAt((start + end) / 2),
        col: from.col,
        source: pkg.image(target.path),
      });
    }
  }
  return { rows: Array.from(rows, (r) => Array.from(r ?? [], (c) => c ?? '')), images };
}

function readXlsx(bytes) {
  const pkg = openPackage(bytes);
  const workbook = pkg.xml('xl/workbook.xml');
  if (!workbook) throw new SheetError('File này không phải bảng tính Excel (.xlsx).');
  const rels = pkg.rels('xl/workbook.xml');
  const strings = els(pkg.xml('xl/sharedStrings.xml'), 'si').map((si) =>
    els(si, 't')
      .filter((t) => t.parentNode.localName !== 'rPh')
      .map((t) => t.textContent)
      .join('')
  );
  const richImage = richImageLookup(pkg);
  const wpsImage = wpsImageLookup(pkg);
  return els(workbook, 'sheet')
    .filter((s) => !s.getAttribute('state')?.includes('idden'))
    .map((s) => ({ name: s.getAttribute('name'), rel: rels.get(relId(s, 'id')) }))
    .filter((s) => s.rel?.type === 'worksheet')
    .map((s) => ({ name: s.name, ...readSheet(pkg, s.rel.path, strings, richImage, wpsImage) }));
}

function readCsv(bytes, fileName) {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : 'utf-8';
  const text = new TextDecoder(encoding).decode(bytes);
  const firstLine = text.split('\n', 1)[0];
  const sep = [',', ';', '\t'].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows = [[]];
  let cell = '';
  let quoted = false;
  const endCell = () => {
    rows[rows.length - 1].push(cell.replace(/\s+/g, ' ').trim());
    cell = '';
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') cell += text[++i];
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && !cell) quoted = true;
    else if (ch === sep) endCell();
    else if (ch === '\n') {
      endCell();
      rows.push([]);
    } else cell += ch;
  }
  endCell();
  return [{ name: fileName, rows, images: [] }];
}

export async function readSheets(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  const isOldExcel = bytes[0] === 0xd0 && bytes[1] === 0xcf;
  if (isOldExcel) {
    throw new SheetError(
      'File này là Excel đời cũ (.xls) hoặc có đặt mật khẩu. Mở bằng Excel, chọn Lưu thành .xlsx không mật khẩu rồi thử lại.'
    );
  }
  let sheets;
  if (isZip) sheets = readXlsx(bytes);
  else if (/\.(csv|tsv|txt)$/i.test(file.name)) sheets = readCsv(bytes, file.name);
  else throw new SheetError('Chỉ đọc được file .xlsx hoặc .csv.');
  sheets = sheets.filter((s) => s.rows.some((r) => r.some(Boolean)));
  if (!sheets.length) throw new SheetError('File này chưa có dữ liệu.');
  return sheets;
}

const FULL_NAME =
  /^(họ\s*(và|&|,)?\s*tên|full\s*name|(tên|danh sách)\s*(thành viên|nhân viên|học sinh|học viên|sinh viên|người chơi|người tham gia|khách)|(thành|nhân|học|sinh) viên|học sinh|members?)/i;
const SHORT_NAME = /^(tên|name)\b/i;
const FAMILY_NAME = /^(họ|họ\s*(và\s*)?(tên\s*)?(đệm|lót)|last\s*name)$/i;
const PHOTO = /ảnh|hình|photo|image|avatar|picture/i;

// Đoán dòng tiêu đề, cột tên, cột ảnh. Người dùng vẫn đổi lại được.
export function guessLayout(sheet) {
  const width = Math.max(...sheet.rows.map((r) => r.length));
  for (let r = 0; r < Math.min(sheet.rows.length, 15); r++) {
    const cells = sheet.rows[r];
    const find = (re) => cells.findIndex((c) => c && c.length < 40 && re.test(c));
    const family = find(FAMILY_NAME);
    const full = cells.findIndex((c, i) => i !== family && c.length < 40 && FULL_NAME.test(c));
    const short = cells.findIndex((c) => c.length < 40 && SHORT_NAME.test(c));
    const name = full >= 0 ? full : short;
    if (name < 0) continue;
    return {
      headerRow: r,
      nameCol: name,
      familyCol: full < 0 && family >= 0 ? family : -1,
      photoCol: find(PHOTO),
      width,
    };
  }
  // Không có tiêu đề: lấy cột có nhiều ô chữ nhất
  let best = 0;
  let bestScore = -1;
  for (let c = 0; c < width; c++) {
    const score = sheet.rows.reduce((sum, row) => {
      const v = row[c];
      if (!v || /^https?:/i.test(v)) return sum;
      return sum + (/^[\d.,/-]+$/.test(v) ? 0.1 : 1);
    }, 0);
    if (score > bestScore) [best, bestScore] = [c, score];
  }
  return { headerRow: -1, nameCol: best, familyCol: -1, photoCol: -1, width };
}

export const columnLetter = (i) =>
  i < 26 ? String.fromCharCode(65 + i) : columnLetter(Math.floor(i / 26) - 1) + columnLetter(i % 26);

// Link chia sẻ của Google Drive trỏ tới trang xem, đổi sang link ảnh trực tiếp
function directImageUrl(url) {
  const id = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?.*id=)([\w-]+)/.exec(url)?.[1];
  return id ? `https://lh3.googleusercontent.com/d/${id}=w400` : url;
}

export function extractPeople(sheet, layout) {
  const people = [];
  sheet.rows.forEach((cells, row) => {
    if (row <= layout.headerRow) return;
    const given = cells[layout.nameCol] ?? '';
    if (!given) return;
    const family = layout.familyCol >= 0 ? cells[layout.familyCol] ?? '' : '';
    const inRow = sheet.images.filter((i) => i.row === row);
    const picture = inRow.find((i) => i.col === layout.photoCol) ?? inRow[0];
    let source = picture?.source ?? null;
    if (!picture) {
      const link =
        layout.photoCol >= 0
          ? cells[layout.photoCol]
          : cells.find((c) => /^https?:\S+\.(png|jpe?g|webp|gif)(\?|$)/i.test(c));
      if (/^https?:/i.test(link ?? '')) source = directImageUrl(link);
    }
    people.push({
      row,
      name: `${family} ${given}`.trim(),
      source,
      hasPicture: Boolean(picture || source),
    });
  });
  return people;
}
