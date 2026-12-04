// Paket soal: kumpulan soal untuk satu permainan, bisa ditetapkan ke kelas tertentu.
import { h, toast, modal, confirmDialog, shuffle } from '../util.js';
import { list, save, remove } from '../store.js';
import { TIPE } from '../qview.js';

/** Ambil soal-soal sebuah paket sesuai urutan. */
export async function setQuestions(setId) {
  const [items, soal] = await Promise.all([list('question_set_items', i => i.set_id === setId), list('questions')]);
  const map = Object.fromEntries(soal.map(s => [s.id, s]));
  return items.sort((a, b) => a.urutan - b.urutan).map(i => map[i.question_id]).filter(Boolean);
}

export async function render(el) {
  const [sets, items, kelas, soal] = await Promise.all([list('question_sets'), list('question_set_items'), list('classes'), list('questions')]);
  const soalIds = new Set(soal.map(s => s.id));
  sets.sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  const rerender = () => { el.replaceChildren(); render(el); };

  el.append(h('div', { class: 'page-head' },
    h('div', h('h1', '🎁 Paket Soal'), h('p', { class: 'subtle', style: { margin: 0 } }, 'Susun beberapa soal menjadi satu permainan, lalu tetapkan ke kelas.')),
    h('button', { class: 'btn btn-primary', id: 'btn-add-set', disabled: !soal.length, onclick: async () => { if (await setEditor()) rerender(); } }, '➕ Buat Paket')));
  if (!soal.length) { el.append(h('div', { class: 'card empty' }, h('div', { class: 'big' }, '📚'), h('p', 'Buat soal dulu di Bank Soal, baru bisa disusun menjadi paket.'), h('a', { class: 'btn', href: '#/soal' }, 'Ke Bank Soal'))); return; }
  if (!sets.length) { el.append(h('div', { class: 'card empty' }, h('div', { class: 'big' }, '🎁'), h('p', 'Belum ada paket soal.'))); return; }

  el.append(h('div', { class: 'grid' }, sets.map(s => {
    const n = items.filter(i => i.set_id === s.id && soalIds.has(i.question_id)).length;
    const kls = (s.class_ids || []).map(id => kelas.find(k => k.id === id)).filter(Boolean);
    return h('div', { class: 'card set-card', 'data-id': s.id },
      h('h3', { style: { margin: '0 0 4px' } }, '🎁 ', s.nama),
      s.deskripsi ? h('p', { class: 'subtle', style: { margin: '0 0 6px' } }, s.deskripsi) : null,
      h('p', { style: { margin: '0 0 6px' } }, h('b', `${n} soal`)),
      h('div', { class: 'chips' }, kls.length ? kls.map(k => h('span', { class: 'badge' }, `${k.ikon || ''} ${k.nama}`)) : h('span', { class: 'subtle', style: { fontSize: '.9rem' } }, 'Untuk semua kelas')),
      h('div', { class: 'card-actions' },
        h('a', { class: 'btn btn-sm btn-success', href: `#/main?paket=${s.id}` }, '▶ Main'),
        h('button', { class: 'btn btn-sm', 'aria-label': 'Ubah paket', onclick: async () => { if (await setEditor(s)) rerender(); } }, '✏️ Ubah'),
        h('button', {
          class: 'btn btn-sm', 'aria-label': 'Hapus paket', onclick: async () => {
            if (await confirmDialog(`Hapus paket "${s.nama}"? Soal-soalnya tetap ada di Bank Soal.`)) { await remove('question_sets', s.id); toast('Paket dihapus'); rerender(); }
          }
        }, '🗑️')));
  })));
}

async function setEditor(set = null) {
  const [soal, cats, kelas] = await Promise.all([list('questions'), list('categories'), list('classes')]);
  const catMap = Object.fromEntries(cats.map(c => [c.id, c]));
  const chosen = set ? (await setQuestions(set.id)).map(q => q.id) : [];
  const classIds = new Set(set?.class_ids || []);
  let filterCat = '', q = '';
  const nama = h('input', { class: 'input', value: set?.nama || '', placeholder: 'contoh: Kenal Hewan', maxLength: 60 });
  const desk = h('input', { class: 'input', value: set?.deskripsi || '', placeholder: 'opsional', maxLength: 120 });
  const msg = h('p', { role: 'alert', style: { color: 'var(--red)', fontWeight: 700, minHeight: '1.2em', margin: '6px 0 0' } });
  const chosenEl = h('div', { class: 'stack', id: 'chosen-list' });
  const poolEl = h('div', { class: 'stack', id: 'pool-list', style: { maxHeight: '320px', overflowY: 'auto', paddingRight: '4px' } });
  const label = s => `${s.tipe === 'hitung' ? `${s.jumlah}${s.emoji}` : (s.emoji || TIPE[s.tipe]?.ikon || '')} ${s.pertanyaan}`;
  const byId = Object.fromEntries(soal.map(s => [s.id, s]));

  const drawChosen = () => {
    chosenEl.replaceChildren(...(chosen.length ? chosen.map((id, i) => h('div', { class: 'row', style: { gap: '6px', flexWrap: 'nowrap', background: '#FBF7EE', borderRadius: '10px', padding: '4px 8px' } },
      h('b', { style: { width: '24px' } }, i + 1 + '.'), h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, label(byId[id])),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Naik', disabled: i === 0, onclick: () => { [chosen[i - 1], chosen[i]] = [chosen[i], chosen[i - 1]]; drawChosen(); } }, '▲'),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Turun', disabled: i === chosen.length - 1, onclick: () => { [chosen[i + 1], chosen[i]] = [chosen[i], chosen[i + 1]]; drawChosen(); } }, '▼'),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Keluarkan', onclick: () => { chosen.splice(i, 1); drawChosen(); drawPool(); } }, '✕')))
      : [h('p', { class: 'subtle' }, 'Belum ada soal dipilih. Centang soal di sebelah kanan.')]));
    countEl.textContent = `Soal terpilih (${chosen.length})`;
  };
  const drawPool = () => {
    const shown = soal.filter(s => (!filterCat || s.category_id === filterCat) && (!q || s.pertanyaan.toLowerCase().includes(q)));
    poolEl.replaceChildren(...shown.map(s => h('label', { class: 'check', style: { margin: 0, padding: '4px 6px', borderRadius: '8px', background: chosen.includes(s.id) ? '#F3EEFF' : 'transparent' } },
      h('input', { type: 'checkbox', checked: chosen.includes(s.id), 'data-qid': s.id, onchange: e => { if (e.target.checked) chosen.push(s.id); else chosen.splice(chosen.indexOf(s.id), 1); drawChosen(); drawPool(); } }),
      h('span', { style: { flex: 1 } }, label(s), catMap[s.category_id] ? h('small', { class: 'subtle' }, ` · ${catMap[s.category_id].nama}`) : null))));
  };
  const countEl = h('b');
  const nRandom = h('input', { class: 'input', type: 'number', min: 1, max: 50, value: 5, style: { width: '80px' } });
  const content = h('div',
    h('div', { class: 'row', style: { alignItems: 'flex-start' } },
      h('label', { class: 'field', style: { flex: 1, minWidth: '200px' } }, h('span', 'Nama paket'), nama),
      h('label', { class: 'field', style: { flex: 1, minWidth: '200px' } }, h('span', 'Keterangan'), desk)),
    h('div', { class: 'field' }, h('span', 'Untuk kelas ', h('small', '(kosongkan = semua kelas)')),
      h('div', { class: 'chips' }, kelas.map(k => {
        const b = h('button', { type: 'button', class: 'chip' + (classIds.has(k.id) ? ' on' : ''), onclick: () => { classIds.has(k.id) ? classIds.delete(k.id) : classIds.add(k.id); b.classList.toggle('on'); } }, `${k.ikon || ''} ${k.nama}`);
        return b;
      }))),
    h('div', { class: 'row', style: { alignItems: 'flex-start', gap: '16px' } },
      h('div', { style: { flex: 1, minWidth: '260px' } }, countEl, h('div', { style: { marginTop: '8px', maxHeight: '360px', overflowY: 'auto' } }, chosenEl)),
      h('div', { style: { flex: 1, minWidth: '260px' } },
        h('b', 'Bank soal'),
        h('div', { class: 'row', style: { margin: '8px 0', gap: '6px' } },
          h('select', { class: 'input', style: { width: 'auto', flex: 1 }, onchange: e => { filterCat = e.target.value; drawPool(); } },
            h('option', { value: '' }, 'Semua kategori'), cats.map(c => h('option', { value: c.id }, `${c.ikon || ''} ${c.nama}`))),
          h('input', { class: 'input', type: 'search', placeholder: 'cari…', style: { flex: 1, minWidth: '100px' }, oninput: e => { q = e.target.value.toLowerCase(); drawPool(); } })),
        h('div', { class: 'row', style: { gap: '6px', marginBottom: '8px' } },
          h('span', { class: 'subtle' }, 'Ambil acak'), nRandom,
          h('button', {
            class: 'btn btn-sm', type: 'button', onclick: () => {
              const pool = shuffle(soal.filter(s => (!filterCat || s.category_id === filterCat) && !chosen.includes(s.id)));
              const add = pool.slice(0, Math.max(1, +nRandom.value || 1));
              chosen.push(...add.map(s => s.id)); drawChosen(); drawPool();
              toast(add.length ? `${add.length} soal ditambahkan` : 'Tidak ada soal lagi untuk diambil', add.length ? 'success' : 'warn');
            }
          }, '🎲 Tambahkan')),
        poolEl)),
    msg);
  drawChosen(); drawPool();

  const ok = await modal(set ? 'Ubah Paket Soal' : 'Buat Paket Soal', content, [
    { label: 'Batal', value: false },
    {
      label: 'Simpan', class: 'btn-primary', value: true, onClick: async () => {
        if (!nama.value.trim()) { msg.textContent = 'Nama paket wajib diisi.'; nama.focus(); return false; }
        if (!chosen.length) { msg.textContent = 'Pilih minimal 1 soal.'; return false; }
        const s = await save('question_sets', { ...(set ? { id: set.id } : {}), nama: nama.value.trim(), deskripsi: desk.value.trim(), class_ids: [...classIds] });
        const existing = await list('question_set_items', i => i.set_id === s.id);
        const byQ = Object.fromEntries(existing.map(i => [i.question_id, i]));
        for (const [i, qid] of chosen.entries()) {
          const it = byQ[qid];
          if (!it) await save('question_set_items', { set_id: s.id, question_id: qid, urutan: i });
          else if (it.urutan !== i) await save('question_set_items', { id: it.id, urutan: i });
        }
        for (const it of existing) if (!chosen.includes(it.question_id)) await remove('question_set_items', it.id);
        toast(set ? 'Paket diperbarui' : 'Paket dibuat', 'success');
      }
    }], { wide: true, noEscape: true });
  return !!ok;
}
