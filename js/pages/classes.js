// Daftar kelas: tambah, ubah, hapus.
import { h, toast, modal, confirmDialog, WARNA, IKON_KELAS, pick } from '../util.js';
import { list, save, remove } from '../store.js';

export async function render(el) {
  const [kelas, murid] = await Promise.all([list('classes'), list('students')]);
  kelas.sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  const rerender = () => { el.replaceChildren(); render(el); };

  el.append(h('div', { class: 'page-head' },
    h('div', h('h1', '🏫 Kelas & Murid'), h('p', { class: 'subtle', style: { margin: 0 } }, 'Pilih kelas untuk mengelola daftar murid.')),
    h('button', { class: 'btn btn-primary', id: 'btn-add-class', onclick: async () => { if (await classDialog()) rerender(); } }, '➕ Tambah Kelas')));

  if (!kelas.length) {
    el.append(h('div', { class: 'card empty' }, h('div', { class: 'big' }, '🏫'),
      h('p', 'Belum ada kelas. Tambahkan kelas pertama Anda, misalnya "TK A Melati".')));
    return;
  }
  el.append(h('div', { class: 'grid' }, kelas.map(k => {
    const jml = murid.filter(m => m.class_id === k.id);
    const aktif = jml.filter(m => m.aktif !== false).length;
    return h('div', {
      class: 'card class-card', tabindex: 0, role: 'link', 'data-id': k.id,
      onclick: () => { location.hash = '#/kelas/' + k.id; },
      onkeydown: e => { if (e.key === 'Enter') location.hash = '#/kelas/' + k.id; }
    },
      h('div', { class: 'stripe', style: { background: k.warna || '#7C5CFF' } }),
      h('div', { class: 'row' }, h('div', { class: 'ico' }, k.ikon || '🏫'),
        h('div', { style: { flex: 1, minWidth: 0 } }, h('h3', { style: { margin: 0 } }, k.nama), h('div', { class: 'subtle' }, k.tahun_ajaran || ''))),
      h('p', { style: { margin: '10px 0 0' } }, `👧 ${aktif} murid aktif`, jml.length > aktif ? h('span', { class: 'subtle' }, ` (+${jml.length - aktif} nonaktif)`) : null),
      h('div', { class: 'card-actions' },
        h('button', { class: 'btn btn-sm', 'aria-label': 'Ubah kelas', onclick: async e => { e.stopPropagation(); if (await classDialog(k)) rerender(); } }, '✏️ Ubah'),
        h('button', {
          class: 'btn btn-sm', 'aria-label': 'Hapus kelas', onclick: async e => {
            e.stopPropagation();
            if (await confirmDialog(`Hapus kelas "${k.nama}" beserta ${jml.length} muridnya? Riwayat permainan tetap tersimpan.`)) {
              await remove('classes', k.id); toast('Kelas dihapus'); rerender();
            }
          }
        }, '🗑️')));
  })));
}

export async function classDialog(k = null) {
  const data = { nama: k?.nama || '', tahun_ajaran: k?.tahun_ajaran || tahunAjaran(), warna: k?.warna || pick(WARNA), ikon: k?.ikon || pick(IKON_KELAS) };
  const nama = h('input', { class: 'input', value: data.nama, placeholder: 'contoh: TK A Melati', maxLength: 60 });
  const tahun = h('input', { class: 'input', value: data.tahun_ajaran, placeholder: '2026/2027', maxLength: 20 });
  const msg = h('p', { class: 'subtle', style: { color: 'var(--red)' } });
  const picker = (items, key, render) => {
    const wrap = h('div', { class: 'pickers' });
    const draw = () => wrap.replaceChildren(...items.map(it => h('button', {
      type: 'button', class: (data[key] === it ? 'sel ' : '') + (key === 'warna' ? 'swatch' : ''),
      style: key === 'warna' ? { background: it } : null, 'aria-label': it,
      onclick: () => { data[key] = it; draw(); }
    }, render(it))));
    draw(); return wrap;
  };
  const ok = await modal(k ? 'Ubah Kelas' : 'Tambah Kelas', h('div',
    h('label', { class: 'field' }, h('span', 'Nama kelas'), nama),
    h('label', { class: 'field' }, h('span', 'Tahun ajaran'), tahun),
    h('div', { class: 'field' }, h('span', 'Ikon'), picker(IKON_KELAS, 'ikon', x => x)),
    h('div', { class: 'field' }, h('span', 'Warna'), picker(WARNA, 'warna', () => '')),
    msg), [
    { label: 'Batal', value: false },
    {
      label: 'Simpan', class: 'btn-primary', value: true, onClick: async () => {
        if (!nama.value.trim()) { msg.textContent = 'Nama kelas wajib diisi.'; nama.focus(); return false; }
        await save('classes', { ...(k ? { id: k.id } : {}), nama: nama.value.trim(), tahun_ajaran: tahun.value.trim(), warna: data.warna, ikon: data.ikon });
        toast(k ? 'Kelas diperbarui' : 'Kelas ditambahkan', 'success');
      }
    }]);
  return !!ok;
}

function tahunAjaran() {
  const d = new Date(), y = d.getFullYear();
  return d.getMonth() >= 6 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
}
