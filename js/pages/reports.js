// Laporan: riwayat sesi permainan & rekap perkembangan per murid. Ekspor CSV & cetak/PDF.
import { h, toast, modal, confirmDialog, download, toCSV, formatTanggal, localDate } from '../util.js';
import { list, remove } from '../store.js';
import { idb } from '../db.js';
import { auth } from '../auth.js';

const MODE_LABEL = { keduanya: 'Acak murid + soal', murid: 'Acak murid (lisan)', soal: 'Satu kelas' };
const pct = (b, n) => n ? Math.round(b / n * 100) : 0;
const tgl = d => localDate(d);

export async function render(el, _p, query) {
  const [kelas, sesiAll, jawabAll, cats] = await Promise.all([
    list('classes'), list('game_sessions'), list('answers'), list('categories')]);
  kelas.sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  // soal yang sudah dihapus tetap dibutuhkan untuk laporan lama
  const soalAll = await idb.all('questions');
  const muridAll = await idb.all('students');
  const qMap = Object.fromEntries(soalAll.map(q => [q.id, q]));
  const sMap = Object.fromEntries(muridAll.map(s => [s.id, s]));
  const kMap = Object.fromEntries(kelas.map(k => [k.id, k]));
  const cMap = Object.fromEntries(cats.map(c => [c.id, c]));

  const now = new Date(), past = new Date(now - 30 * 864e5);
  const st = { tab: query.get('tab') || 'sesi', kelas: query.get('kelas') || (kelas[0]?.id || ''), dari: tgl(past), sampai: tgl(now) };
  const body = h('div');

  const inRange = iso => { if (!iso) return false; const d = localDate(iso); return d >= st.dari && d <= st.sampai; };
  const catOf = a => {
    if (!a.question_id) return { id: '_lisan', nama: 'Tanya lisan', ikon: '🗣️' };
    const q = qMap[a.question_id];
    return (q && cMap[q.category_id]) || { id: '_lain', nama: 'Tanpa kategori', ikon: '📁' };
  };

  const filters = () => h('div', { class: 'row no-print', style: { marginBottom: '14px' } },
    h('div', { class: 'tabs', style: { margin: 0 } },
      h('button', { class: st.tab === 'sesi' ? 'active' : '', onclick: () => { st.tab = 'sesi'; draw(); } }, '🕘 Riwayat Sesi'),
      h('button', { class: st.tab === 'murid' ? 'active' : '', id: 'tab-murid', onclick: () => { st.tab = 'murid'; draw(); } }, '👧 Rekap Murid')),
    h('select', { class: 'input', style: { width: 'auto' }, 'aria-label': 'Kelas', onchange: e => { st.kelas = e.target.value; draw(); } },
      st.tab === 'sesi' ? h('option', { value: '' }, 'Semua kelas') : null,
      kelas.map(k => h('option', { value: k.id, selected: st.kelas === k.id }, `${k.ikon || ''} ${k.nama}`))),
    h('label', { class: 'row', style: { gap: '4px' } }, 'Dari', h('input', { class: 'input', type: 'date', value: st.dari, style: { width: 'auto' }, onchange: e => { st.dari = e.target.value; draw(); } })),
    h('label', { class: 'row', style: { gap: '4px' } }, 's/d', h('input', { class: 'input', type: 'date', value: st.sampai, style: { width: 'auto' }, onchange: e => { st.sampai = e.target.value; draw(); } })));

  function draw() {
    if (st.tab === 'murid' && !st.kelas && kelas[0]) st.kelas = kelas[0].id;
    body.replaceChildren(filters(), st.tab === 'sesi' ? sesiView() : muridView());
  }

  // ---------------- RIWAYAT SESI ----------------
  function sesiData() {
    return sesiAll.filter(s => inRange(s.mulai) && (!st.kelas || s.class_id === st.kelas))
      .sort((a, b) => (b.mulai || '').localeCompare(a.mulai || ''))
      .map(s => {
        const js = jawabAll.filter(j => j.session_id === s.id);
        const benar = js.filter(j => j.benar).length;
        const menit = s.selesai ? Math.max(1, Math.round((Date.parse(s.selesai) - Date.parse(s.mulai)) / 60000)) : null;
        return { s, js, benar, menit, peserta: new Set(js.map(j => j.student_id).filter(Boolean)).size };
      });
  }
  function sesiView() {
    const data = sesiData();
    const totJ = data.reduce((a, d) => a + d.js.length, 0), totB = data.reduce((a, d) => a + d.benar, 0);
    return h('div',
      printHeader('Riwayat Sesi Permainan'),
      h('div', { class: 'grid grid-sm', style: { marginBottom: '14px' } },
        statCard(data.length, 'Sesi'), statCard(totJ, 'Jawaban'), statCard(pct(totB, totJ) + '%', 'Benar')),
      h('div', { class: 'row no-print', style: { marginBottom: '10px' } },
        h('button', { class: 'btn', disabled: !data.length, onclick: () => exportSesi(data) }, '⬇️ CSV'),
        h('button', { class: 'btn', disabled: !data.length, onclick: () => window.print() }, '🖨️ Cetak / PDF')),
      data.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table', id: 'sesi-table' },
        h('thead', h('tr', ['Tanggal', 'Kelas', 'Permainan', 'Cara main', 'Peserta', 'Benar', 'Durasi', ''].map(t => h('th', t)))),
        h('tbody', data.map(d => h('tr', { 'data-id': d.s.id },
          h('td', formatTanggal(d.s.mulai)), h('td', kMap[d.s.class_id]?.nama || '-'), h('td', d.s.judul || '-'),
          h('td', MODE_LABEL[d.s.mode] || '-'), h('td', d.peserta || (d.s.mode === 'soal' ? 'satu kelas' : '-')),
          h('td', d.js.length ? `${d.benar}/${d.js.length} (${pct(d.benar, d.js.length)}%)` : '-'),
          h('td', d.menit ? d.menit + ' mnt' : (d.s.selesai ? '-' : 'belum selesai')),
          h('td', { class: 'no-print', style: { whiteSpace: 'nowrap' } },
            h('button', { class: 'btn btn-sm', 'aria-label': 'Detail sesi', onclick: () => sesiDetail(d) }, '🔍'),
            h('button', { class: 'btn btn-sm', 'aria-label': 'Hapus sesi', onclick: async () => { if (await confirmDialog('Hapus sesi ini beserta jawabannya?')) { await remove('game_sessions', d.s.id); toast('Sesi dihapus'); el.replaceChildren(); render(el, [], new URLSearchParams('tab=sesi')); } } }, '🗑️')))))))
        : h('div', { class: 'card empty' }, h('div', { class: 'big' }, '📊'), h('p', 'Belum ada sesi permainan pada periode ini.')));
  }
  function sesiDetail(d) {
    const rows = d.js.slice().sort((a, b) => (a.dijawab_pada || '').localeCompare(b.dijawab_pada || ''));
    modal(`Detail: ${d.s.judul || 'Sesi'} — ${formatTanggal(d.s.mulai)}`, h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
      h('thead', h('tr', h('th', 'Murid'), h('th', 'Soal'), h('th', 'Hasil'), h('th', 'Percobaan'))),
      h('tbody', rows.map(a => h('tr',
        h('td', a.student_id ? `${sMap[a.student_id]?.avatar || ''} ${sMap[a.student_id]?.nama_panggilan || sMap[a.student_id]?.nama_lengkap || '(dihapus)'}` : 'Satu kelas'),
        h('td', a.question_id ? (qMap[a.question_id]?.pertanyaan || '(soal dihapus)') : 'Tanya lisan'),
        h('td', a.benar ? '✅ Benar' : '❌ Belum'), h('td', a.percobaan)))))), [{ label: 'Tutup', value: null }], { wide: true });
  }
  function exportSesi(data) {
    const rows = [['Tanggal', 'Kelas', 'Permainan', 'Cara main', 'Murid', 'Soal', 'Kategori', 'Hasil', 'Percobaan']];
    for (const d of data) for (const a of d.js) rows.push([
      formatTanggal(a.dijawab_pada || d.s.mulai), kMap[d.s.class_id]?.nama || '', d.s.judul || '', MODE_LABEL[d.s.mode] || '',
      a.student_id ? (sMap[a.student_id]?.nama_lengkap || '') : 'Satu kelas', a.question_id ? (qMap[a.question_id]?.pertanyaan || '') : 'Tanya lisan',
      catOf(a).nama, a.benar ? 'Benar' : 'Belum', a.percobaan]);
    download(`riwayat-sesi-${st.dari}-sd-${st.sampai}.csv`, toCSV(rows), 'text/csv;charset=utf-8');
  }

  // ---------------- REKAP MURID ----------------
  function muridData() {
    const sesiIds = new Set(sesiAll.filter(s => s.class_id === st.kelas && inRange(s.mulai)).map(s => s.id));
    const js = jawabAll.filter(j => sesiIds.has(j.session_id) && j.student_id);
    const students = muridAll.filter(s => !s.deleted_at && s.class_id === st.kelas)
      .sort((a, b) => a.nama_lengkap.localeCompare(b.nama_lengkap, 'id'));
    const catSet = new Map();
    for (const a of js) { const c = catOf(a); catSet.set(c.id, c); }
    const catList = [...catSet.values()].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    const rows = students.map(s => {
      const mine = js.filter(j => j.student_id === s.id);
      const per = {};
      for (const c of catList) { const x = mine.filter(a => catOf(a).id === c.id); per[c.id] = { n: x.length, b: x.filter(a => a.benar).length }; }
      const benar = mine.filter(a => a.benar).length;
      return { s, n: mine.length, benar, langsung: mine.filter(a => a.benar && a.percobaan === 1).length, per };
    });
    return { rows, catList };
  }
  function muridView() {
    if (!kelas.length) return h('div', { class: 'card empty' }, h('p', 'Belum ada kelas.'));
    const { rows, catList } = muridData();
    const bar = (b, n) => n ? h('div', { title: `${b}/${n}`, style: { display: 'flex', alignItems: 'center', gap: '6px' } },
      h('div', { style: { width: '60px', height: '10px', borderRadius: '6px', background: '#EEE', overflow: 'hidden' } },
        h('div', { style: { width: pct(b, n) + '%', height: '100%', background: pct(b, n) >= 75 ? 'var(--green)' : pct(b, n) >= 50 ? 'var(--orange)' : 'var(--red)' } })),
      h('span', { style: { fontSize: '.85rem' } }, pct(b, n) + '%')) : h('span', { class: 'subtle' }, '–');
    return h('div',
      printHeader(`Rekap Perkembangan Murid — ${kMap[st.kelas]?.nama || ''}`),
      h('div', { class: 'row no-print', style: { marginBottom: '10px' } },
        h('button', { class: 'btn', onclick: () => exportMurid(rows, catList) }, '⬇️ CSV'),
        h('button', { class: 'btn', onclick: () => window.print() }, '🖨️ Cetak / PDF')),
      h('div', { class: 'table-wrap' }, h('table', { class: 'table', id: 'murid-table' },
        h('thead', h('tr', h('th', 'Murid'), h('th', 'Dijawab'), h('th', 'Benar'), h('th', 'Langsung benar'), catList.map(c => h('th', `${c.ikon || ''} ${c.nama}`)), h('th', { class: 'no-print' }, ''))),
        h('tbody', rows.map(r => h('tr', { 'data-id': r.s.id },
          h('td', h('b', `${r.s.avatar || ''} ${r.s.nama_lengkap}`)), h('td', r.n), h('td', bar(r.benar, r.n)), h('td', r.n ? `${r.langsung}` : '–'),
          catList.map(c => h('td', bar(r.per[c.id].b, r.per[c.id].n))),
          h('td', { class: 'no-print' }, h('button', { class: 'btn btn-sm', 'aria-label': 'Catatan perkembangan', onclick: () => catatan(r, catList) }, '📝'))))))),
      h('p', { class: 'subtle', style: { marginTop: '10px' } }, '"Langsung benar" = benar pada percobaan pertama. Hijau ≥ 75%, oranye 50–74%, merah < 50%.'));
  }
  function narasi(r, catList) {
    const nama = r.s.nama_panggilan || r.s.nama_lengkap;
    if (!r.n) return `${nama} belum mengikuti permainan pada periode ini.`;
    const ok = catList.filter(c => r.per[c.id].n >= 1 && pct(r.per[c.id].b, r.per[c.id].n) >= 75).map(c => c.nama);
    const low = catList.filter(c => r.per[c.id].n >= 1 && pct(r.per[c.id].b, r.per[c.id].n) < 50).map(c => c.nama);
    let t = `${nama} menjawab ${r.n} pertanyaan dengan ${r.benar} jawaban benar (${pct(r.benar, r.n)}%).`;
    if (ok.length) t += ` Sudah sangat baik dalam ${ok.join(', ')}.`;
    if (low.length) t += ` Masih perlu latihan dalam ${low.join(', ')}.`;
    if (!ok.length && !low.length) t += ' Perkembangannya cukup baik dan merata.';
    return t;
  }
  function catatan(r, catList) {
    const ta = h('textarea', { class: 'input', rows: 5 }, narasi(r, catList));
    modal(`📝 Catatan: ${r.s.nama_lengkap}`, h('div',
      h('p', { class: 'subtle' }, 'Kalimat otomatis untuk bahan laporan perkembangan anak. Silakan disunting lalu salin.'), ta), [
      { label: 'Tutup', value: null },
      { label: '📋 Salin', class: 'btn-primary', value: null, onClick: async () => { try { await navigator.clipboard.writeText(ta.value); toast('Disalin', 'success'); } catch { ta.select(); document.execCommand('copy'); toast('Disalin', 'success'); } } }]);
  }
  function exportMurid(rows, catList) {
    const head = ['Nama lengkap', 'Panggilan', 'Dijawab', 'Benar', 'Persen benar', 'Langsung benar', ...catList.map(c => `${c.nama} (%)`), 'Catatan'];
    const out = [head, ...rows.map(r => [r.s.nama_lengkap, r.s.nama_panggilan || '', r.n, r.benar, r.n ? pct(r.benar, r.n) : '', r.langsung,
      ...catList.map(c => r.per[c.id].n ? pct(r.per[c.id].b, r.per[c.id].n) : ''), narasi(r, catList)])];
    download(`rekap-murid-${(kMap[st.kelas]?.nama || 'kelas').replace(/\s+/g, '-')}-${st.dari}-sd-${st.sampai}.csv`, toCSV(out), 'text/csv;charset=utf-8');
  }

  function printHeader(title) {
    return h('div', { class: 'print-only', style: { marginBottom: '12px' } },
      h('h2', title), h('p', [auth.user?.meta?.nama_sekolah, `Guru: ${auth.displayName()}`, `Periode ${formatTanggal(st.dari + 'T00:00', false)} s/d ${formatTanggal(st.sampai + 'T00:00', false)}`].filter(Boolean).join(' · ')));
  }
  const statCard = (num, label) => h('div', { class: 'card stat' }, h('div', { class: 'num' }, num), h('div', label));

  el.append(h('div', { class: 'page-head' }, h('h1', '📊 Laporan')), body);
  draw();
}
