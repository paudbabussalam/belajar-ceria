// Daftar murid satu kelas: tambah, ubah, hapus, impor massal, cari.
import { h, toast, modal, confirmDialog, AVATARS, pick, parseCSV, pickFile, readText, shuffle } from '../util.js';
import { list, save, remove, get } from '../store.js';
import { classDialog } from './classes.js';
import { readXlsxRows, xlsxSupported } from '../xlsx.js';

export async function render(el, [classId]) {
  const kelas = await get('classes', classId);
  if (!kelas) {
    el.append(h('div', { class: 'card empty' }, h('div', { class: 'big' }, '🤔'), h('p', 'Kelas tidak ditemukan.'), h('a', { class: 'btn', href: '#/kelas' }, 'Kembali')));
    return;
  }
  const rerender = () => { el.replaceChildren(); render(el, [classId]); };
  const murid = (await list('students', s => s.class_id === classId)).sort((a, b) => a.nama_lengkap.localeCompare(b.nama_lengkap, 'id'));
  let q = '';

  const gridEl = h('div', { class: 'grid grid-sm', id: 'student-grid' });
  const drawGrid = () => {
    const shown = murid.filter(m => !q || (m.nama_lengkap + ' ' + (m.nama_panggilan || '')).toLowerCase().includes(q));
    gridEl.replaceChildren(...(shown.length ? shown.map(m => h('div', { class: 'card student-card' + (m.aktif === false ? ' inactive' : ''), 'data-id': m.id },
      h('div', { class: 'ava' }, m.avatar || '🙂'),
      h('div', { style: { fontWeight: 700, fontSize: '1.15rem' } }, m.nama_panggilan || m.nama_lengkap),
      h('div', { class: 'subtle', style: { fontSize: '.9rem' } }, m.nama_lengkap),
      m.aktif === false ? h('span', { class: 'badge' }, 'nonaktif') : null,
      h('div', { class: 'card-actions', style: { justifyContent: 'center' } },
        h('button', { class: 'btn btn-sm', 'aria-label': 'Ubah ' + m.nama_lengkap, onclick: async () => { if (await studentDialog(classId, m)) rerender(); } }, '✏️'),
        h('button', {
          class: 'btn btn-sm', 'aria-label': 'Hapus ' + m.nama_lengkap, onclick: async () => {
            if (await confirmDialog(`Hapus murid "${m.nama_lengkap}"?`)) { await remove('students', m.id); toast('Murid dihapus'); rerender(); }
          }
        }, '🗑️'))))
      : [h('p', { class: 'subtle' }, q ? 'Tidak ada murid dengan nama itu.' : '')]));
  };

  el.append(
    h('p', { style: { margin: '0 0 8px' } }, h('a', { href: '#/kelas' }, '← Semua kelas')),
    h('div', { class: 'page-head' },
      h('div', { class: 'row' }, h('span', { style: { fontSize: '2.4rem' } }, kelas.ikon || '🏫'),
        h('div', h('h1', kelas.nama), h('span', { class: 'subtle' }, `${kelas.tahun_ajaran || ''} · ${murid.length} murid`)),
        h('button', { class: 'icon-btn', 'aria-label': 'Ubah kelas', onclick: async () => { if (await classDialog(kelas)) rerender(); } }, '✏️')),
      h('div', { class: 'row' },
        h('button', { class: 'btn', id: 'btn-import', onclick: async () => { if (await importDialog(classId, murid)) rerender(); } }, '📋 Tambah Banyak'),
        h('button', { class: 'btn btn-primary', id: 'btn-add-student', onclick: async () => { if (await studentDialog(classId)) rerender(); } }, '➕ Tambah Murid'))),
  );
  if (!murid.length) {
    el.append(h('div', { class: 'card empty' }, h('div', { class: 'big' }, '👧🧒'),
      h('p', 'Belum ada murid di kelas ini.'),
      h('p', { class: 'subtle' }, 'Tip: pakai "Tambah Banyak" untuk menempel daftar nama sekaligus dari Excel/WhatsApp.')));
    return;
  }
  el.append(
    h('div', { class: 'row', style: { marginBottom: '14px' } },
      h('input', { class: 'input', type: 'search', placeholder: '🔍 Cari nama murid…', style: { maxWidth: '360px' }, oninput: e => { q = e.target.value.trim().toLowerCase(); drawGrid(); } }),
      h('a', { class: 'btn btn-success', href: `#/main?kelas=${classId}` }, '🎮 Main dengan kelas ini')),
    gridEl);
  drawGrid();
}

async function studentDialog(classId, m = null) {
  const kelasList = await list('classes');
  const data = { avatar: m?.avatar || pick(AVATARS) };
  const nama = h('input', { class: 'input', value: m?.nama_lengkap || '', placeholder: 'contoh: Aisyah Putri', maxLength: 80 });
  const panggilan = h('input', { class: 'input', value: m?.nama_panggilan || '', placeholder: 'contoh: Aisyah', maxLength: 30 });
  let panggilanManual = !!m?.nama_panggilan;
  panggilan.addEventListener('input', () => { panggilanManual = !!panggilan.value; });
  nama.addEventListener('input', () => { if (!panggilanManual) panggilan.value = nama.value.trim().split(/\s+/)[0] || ''; });
  const kelasSel = h('select', { class: 'input' }, kelasList.map(k => h('option', { value: k.id, selected: k.id === (m?.class_id || classId) }, k.nama)));
  const aktif = h('input', { type: 'checkbox', checked: m ? m.aktif !== false : true });
  const msg = h('p', { class: 'subtle', style: { color: 'var(--red)' } });
  const avaWrap = h('div', { class: 'pickers' });
  const drawAva = () => avaWrap.replaceChildren(...AVATARS.map(a => h('button', { type: 'button', class: data.avatar === a ? 'sel' : '', onclick: () => { data.avatar = a; drawAva(); } }, a)));
  drawAva();

  const ok = await modal(m ? 'Ubah Murid' : 'Tambah Murid', h('div',
    h('label', { class: 'field' }, h('span', 'Nama lengkap'), nama),
    h('label', { class: 'field' }, h('span', 'Nama panggilan ', h('small', '(dibacakan saat terpilih)')), panggilan),
    h('div', { class: 'field' }, h('span', 'Avatar'), avaWrap),
    m ? h('label', { class: 'field' }, h('span', 'Kelas'), kelasSel) : null,
    h('label', { class: 'check' }, aktif, 'Murid aktif (ikut diacak saat bermain)'),
    msg), [
    { label: 'Batal', value: false },
    {
      label: 'Simpan', class: 'btn-primary', value: true, onClick: async () => {
        if (!nama.value.trim()) { msg.textContent = 'Nama lengkap wajib diisi.'; nama.focus(); return false; }
        await save('students', {
          ...(m ? { id: m.id } : {}), class_id: m ? kelasSel.value : classId,
          nama_lengkap: nama.value.trim(), nama_panggilan: panggilan.value.trim() || nama.value.trim().split(/\s+/)[0],
          avatar: data.avatar, aktif: aktif.checked
        });
        toast(m ? 'Data murid diperbarui' : 'Murid ditambahkan', 'success');
      }
    }], { wide: true });
  return !!ok;
}

/** Ubah teks tempelan / CSV menjadi daftar {nama_lengkap, nama_panggilan}. */
export function parseNames(text) {
  const rows = parseCSV(text);
  const out = [];
  for (let r of rows) {
    r = r.filter(c => c !== '');
    if (!r.length) continue;
    let [a, b] = r;
    // lewati baris judul & nomor urut
    if (/^(no|nomor)\.?$/i.test(a) && r.length > 1) { [a, b] = [r[1], r[2]]; }
    if (/^\d+\.?$/.test(a) && r.length > 1) { [a, b] = [r[1], r[2]]; }
    a = (a || '').replace(/^\d+[.)]\s*/, '').trim();
    if (!a || /^(nama|nama lengkap|nama siswa|nama murid)$/i.test(a)) continue;
    out.push({ nama_lengkap: a, nama_panggilan: (b || '').trim() || a.split(/\s+/)[0] });
  }
  return out;
}

/** Baris dari Excel → daftar nama. Mengenali judul kolom "Nama Lengkap" & "Nama Panggilan". */
export function rowsToNames(rows) {
  const norm = v => (v || '').toString().trim().toLowerCase().replace(/[*:]/g, '').trim();
  let hi = -1, iL = -1, iP = -1;
  for (let r = 0; r < Math.min(rows.length, 30) && hi < 0; r++) {
    const cells = rows[r].map(norm);
    const l = cells.findIndex(c => /^nama( lengkap| siswa| murid| anak| peserta didik)?$/.test(c));
    if (l >= 0) { hi = r; iL = l; iP = cells.findIndex(c => /panggilan/.test(c)); }
  }
  if (hi < 0) return parseNames(rows.map(r => r.filter(Boolean).map(c => /[",;]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c).join(',')).join('\n'));
  const out = [];
  for (const r of rows.slice(hi + 1)) {
    const nama = (r[iL] || '').replace(/\s+/g, ' ').trim();
    if (!nama || /^\d+$/.test(nama)) continue;
    const pg = iP >= 0 ? (r[iP] || '').trim() : '';
    out.push({ nama_lengkap: nama, nama_panggilan: pg || nama.split(' ')[0] });
  }
  return out;
}
const toLines = names => names.map(n => [n.nama_lengkap, n.nama_panggilan].map(v => /[",;]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v).join(', ')).join('\n');

async function importDialog(classId, existing) {
  const ta = h('textarea', { class: 'input', rows: 10, placeholder: 'Satu murid per baris. Contoh:\nAisyah Putri\nBima Saputra, Bima\n3. Citra Lestari' });
  const info = h('p', { class: 'subtle' });
  const preview = () => {
    const names = parseNames(ta.value);
    const dup = names.filter(n => existing.some(e => e.nama_lengkap.toLowerCase() === n.nama_lengkap.toLowerCase())).length;
    info.textContent = names.length ? `${names.length} nama terbaca${dup ? `, ${dup} sudah ada (dilewati)` : ''}.` : '';
  };
  ta.addEventListener('input', preview);
  const content = h('div',
    h('div', { class: 'card', style: { background: '#F3EEFF', padding: '12px', marginBottom: '10px' } },
      h('b', '📗 Cara termudah: pakai template Excel'),
      h('ol', { style: { margin: '6px 0 8px', paddingLeft: '20px' } },
        h('li', 'Unduh template, isi nama murid (satu baris satu murid).'),
        h('li', 'Simpan, lalu tekan "Unggah Excel/CSV" dan pilih file tersebut.'),
        h('li', 'Periksa daftar di bawah, lalu tekan "Tambahkan".')),
      h('div', { class: 'row' },
        h('a', { class: 'btn btn-sm', href: 'assets/template-import-murid.xlsx', download: 'Template Import Murid - Ceria Belajar.xlsx', id: 'dl-template' }, '⬇️ Unduh template Excel'),
        h('button', {
          class: 'btn btn-sm btn-success', type: 'button', id: 'btn-upload-file', onclick: async () => {
            const f = await pickFile('.xlsx,.csv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/plain');
            if (!f) return;
            const ext = (f.name.split('.').pop() || '').toLowerCase();
            try {
              if (ext === 'xls') { toast('File .xls (Excel lama) belum didukung. Buka di Excel → Simpan Sebagai → .xlsx, lalu unggah lagi.', 'error', 6000); return; }
              if (ext === 'xlsx') {
                if (!xlsxSupported()) { toast('Browser ini terlalu lama untuk membaca Excel. Simpan sebagai CSV, atau perbarui Chrome.', 'error', 6000); return; }
                const names = rowsToNames(await readXlsxRows(f));
                if (!names.length) { toast('Tidak ada nama yang terbaca. Pastikan nama ditulis di kolom "Nama Lengkap".', 'warn', 5000); return; }
                ta.value = toLines(names);
              } else ta.value = await readText(f);
              preview();
              toast(`File "${f.name}" terbaca. Periksa daftarnya lalu tekan Tambahkan.`, 'success');
            } catch (e) { console.error(e); toast('File tidak bisa dibaca. Pastikan formatnya .xlsx atau .csv.', 'error', 5000); }
          }
        }, '📁 Unggah Excel/CSV'))),
    h('p', { class: 'subtle', style: { margin: '0 0 6px' } }, 'Atau tempel daftar nama dari Excel, Word, atau WhatsApp. Format: "Nama Lengkap, Panggilan" (panggilan boleh kosong).'),
    ta, info);
  const ok = await modal('Tambah Banyak Murid', content, [
    { label: 'Batal', value: false },
    {
      label: 'Tambahkan', class: 'btn-primary', value: true, onClick: async () => {
        const names = parseNames(ta.value).filter(n => !existing.some(e => e.nama_lengkap.toLowerCase() === n.nama_lengkap.toLowerCase()));
        const seen = new Set();
        const uniq = names.filter(n => { const k = n.nama_lengkap.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
        if (!uniq.length) { info.textContent = 'Tidak ada nama baru untuk ditambahkan.'; return false; }
        const used = new Set(existing.map(e => e.avatar));
        let pool = shuffle(AVATARS.filter(a => !used.has(a)));
        for (const n of uniq) {
          if (!pool.length) pool = shuffle(AVATARS);
          await save('students', { class_id: classId, ...n, avatar: pool.pop(), aktif: true });
        }
        toast(`${uniq.length} murid ditambahkan`, 'success');
      }
    }], { wide: true });
  return !!ok;
}
