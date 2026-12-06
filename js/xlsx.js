// Pembaca file Excel (.xlsx) mini tanpa library.
// .xlsx adalah arsip ZIP berisi XML: arsip dibuka dengan DecompressionStream bawaan browser,
// lalu lembar kerja pertama (atau lembar bernama "Data Murid") dibaca menjadi array baris.

const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

export const xlsxSupported = () => typeof DecompressionStream !== 'undefined';

async function unzip(buf) {
  // cari "End of Central Directory"
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) if (u32(buf, i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('bukan-zip');
  const count = u16(buf, eocd + 10);
  let p = u32(buf, eocd + 16);
  const files = {};
  for (let n = 0; n < count; n++) {
    if (u32(buf, p) !== 0x02014b50) break;
    const method = u16(buf, p + 10), csize = u32(buf, p + 20);
    const nlen = u16(buf, p + 28), xlen = u16(buf, p + 30), clen = u16(buf, p + 32), lho = u32(buf, p + 42);
    const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nlen));
    files[name] = { method, csize, lho };
    p += 46 + nlen + xlen + clen;
  }
  const read = async name => {
    const f = files[name];
    if (!f) return null;
    const start = f.lho + 30 + u16(buf, f.lho + 26) + u16(buf, f.lho + 28);
    const data = buf.subarray(start, start + f.csize);
    if (f.method === 0) return new TextDecoder().decode(data);
    if (f.method !== 8) throw new Error('kompresi tidak dikenal');
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return await new Response(stream).text();
  };
  return { names: Object.keys(files), read };
}

const xml = s => new DOMParser().parseFromString(s, 'application/xml');
const all = (node, tag) => [...node.getElementsByTagNameNS('*', tag)];
const colIndex = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };

/** Baca file .xlsx → array baris (array teks). preferSheet: nama lembar yang diutamakan. */
export async function readXlsxRows(file, preferSheet = 'Data Murid') {
  const zip = await unzip(new Uint8Array(await file.arrayBuffer()));
  const shared = [];
  const ss = await zip.read('xl/sharedStrings.xml');
  if (ss) for (const si of all(xml(ss), 'si')) shared.push(all(si, 't').map(t => t.textContent).join(''));

  // tentukan lembar: yang bernama preferSheet, kalau tidak ada lembar pertama
  let sheetPath = null;
  const wb = await zip.read('xl/workbook.xml'), rels = await zip.read('xl/_rels/workbook.xml.rels');
  if (wb && rels) {
    const sheets = all(xml(wb), 'sheet');
    const pick = sheets.find(s => (s.getAttribute('name') || '').trim().toLowerCase() === preferSheet.toLowerCase()) || sheets[0];
    const rid = pick && (pick.getAttribute('r:id') || pick.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'));
    const rel = all(xml(rels), 'Relationship').find(r => r.getAttribute('Id') === rid);
    if (rel) {
      const t = rel.getAttribute('Target');
      sheetPath = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
    }
  }
  if (!sheetPath || !zip.names.includes(sheetPath)) sheetPath = zip.names.find(n => /^xl\/worksheets\/sheet\d*\.xml$/.test(n));
  if (!sheetPath) throw new Error('lembar tidak ditemukan');

  const doc = xml(await zip.read(sheetPath));
  const rows = [];
  for (const r of all(doc, 'row')) {
    const row = [];
    let auto = 0;
    for (const c of all(r, 'c')) {
      const ref = c.getAttribute('r');
      const idx = ref ? colIndex(ref) : auto;
      auto = idx + 1;
      const t = c.getAttribute('t');
      const v = all(c, 'v')[0]?.textContent ?? '';
      let val;
      if (t === 's') val = shared[+v] ?? '';
      else if (t === 'inlineStr') val = all(c, 't').map(x => x.textContent).join('');
      else if (t === 'b') val = v === '1' ? 'TRUE' : 'FALSE';
      else val = v;
      row[idx] = String(val).trim();
    }
    for (let i = 0; i < row.length; i++) if (row[i] === undefined) row[i] = '';
    rows.push(row);
  }
  return rows;
}
