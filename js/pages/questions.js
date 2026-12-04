// Bank soal: daftar, saring, kategori, editor soal (4 tipe), pratinjau, impor/ekspor JSON.
import { h, toast, modal, confirmDialog, uuid, compressImage, pickFile, download, readText, blobToDataURL, dataURLToBlob, shuffle, localDate } from '../util.js';
import { list, save, remove, saveMedia, mediaSrc, getMedia } from '../store.js';
import { TIPE, renderQuestion, validateQuestion } from '../qview.js';
import { BENAR_SALAH } from '../seed.js';

const EMOJI_CEPAT = ['🍎', '🍌', '🍉', '🍇', '🍊', '🐱', '🐶', '🐰', '🐟', '🐦', '🦋', '🐘', '⭐', '❤️', '🌸', '🚗', '⚽', '🎈', '🔺', '🟦', '🔵', '☀️', '🌙', '🏠'];
const KESULITAN = { mudah: 'Mudah', sedang: 'Sedang', sulit: 'Sulit' };

export async function render(el, _p, query) {
  const state = { q: '', cat: query?.get('kategori') || '', tipe: '', kes: '' };
  const listEl = h('div', { class: 'stack', id: 'q-list' });
  let soal = [], cats = [];

  const load = async () => {
    [soal, cats] = await Promise.all([list('questions'), list('categories')]);
    cats.sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    soal.sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
  };
  const catName = id => cats.find(c => c.id === id);

  const drawFilters = () => filterBar.replaceChildren(
    h('input', { class: 'input', type: 'search', placeholder: '🔍 Cari soal…', value: state.q, style: { maxWidth: '260px' }, oninput: e => { state.q = e.target.value.toLowerCase(); drawList(); } }),
    h('select', { class: 'input', style: { width: 'auto' }, 'aria-label': 'Kategori', onchange: e => { state.cat = e.target.value; drawList(); } },
      h('option', { value: '' }, 'Semua kategori'), cats.map(c => h('option', { value: c.id, selected: state.cat === c.id }, `${c.ikon || ''} ${c.nama}`)),
      h('option', { value: '-', selected: state.cat === '-' }, 'Tanpa kategori')),
    h('select', { class: 'input', style: { width: 'auto' }, 'aria-label': 'Tipe', onchange: e => { state.tipe = e.target.value; drawList(); } },
      h('option', { value: '' }, 'Semua tipe'), Object.entries(TIPE).map(([k, t]) => h('option', { value: k, selected: state.tipe === k }, `${t.ikon} ${t.label}`))),
    h('select', { class: 'input', style: { width: 'auto' }, 'aria-label': 'Kesulitan', onchange: e => { state.kes = e.target.value; drawList(); } },
      h('option', { value: '' }, 'Semua tingkat'), Object.entries(KESULITAN).map(([k, l]) => h('option', { value: k, selected: state.kes === k }, l))));

  const drawList = async () => {
    const shown = soal.filter(s =>
      (!state.q || (s.pertanyaan + ' ' + (s.pilihan || []).map(c => c.teks).join(' ')).toLowerCase().includes(state.q)) &&
      (!state.cat || (state.cat === '-' ? !catName(s.category_id) : s.category_id === state.cat)) &&
      (!state.tipe || s.tipe === state.tipe) && (!state.kes || s.kesulitan === state.kes));
    counter.textContent = `${shown.length} dari ${soal.length} soal`;
    if (!soal.length) {
      listEl.replaceChildren(h('div', { class: 'card empty' }, h('div', { class: 'big' }, '📚'), h('p', 'Bank soal masih kosong. Tekan "📦 Bank Soal Siap Pakai" untuk menambahkan 242 soal PAUD sekaligus, atau buat soal sendiri.')));
      return;
    }
    const cards = [];
    for (const s of shown) {
      const img = await mediaSrc(s._gambar_local, s.gambar_url);
      const c = catName(s.category_id);
      const benar = (s.pilihan || []).find(p => p.id === s.jawaban_benar);
      cards.push(h('div', { class: 'card q-card', 'data-id': s.id },
        h('div', { class: 'q-thumb' }, img ? h('img', { src: img, alt: '' }) : (s.tipe === 'hitung' ? `${s.jumlah}${s.emoji || ''}` : (s.emoji || TIPE[s.tipe]?.ikon))),
        h('div', { class: 'q-body' },
          h('div', { class: 't' }, s.pertanyaan),
          h('div', { class: 'subtle', style: { fontSize: '.9rem' } }, 'Jawaban: ', h('b', benar ? `${benar.emoji || ''} ${benar.teks || ''}`.trim() : '-')),
          h('div', { class: 'row', style: { gap: '6px', marginTop: '6px' } },
            h('span', { class: 'badge' }, `${TIPE[s.tipe]?.ikon} ${TIPE[s.tipe]?.label}`),
            c ? h('span', { class: 'badge' }, `${c.ikon || ''} ${c.nama}`) : null,
            h('span', { class: 'badge badge-' + s.kesulitan }, KESULITAN[s.kesulitan] || s.kesulitan),
            s._audio_local || s.audio_url ? h('span', { class: 'badge' }, '🔈 audio') : null)),
        h('div', { class: 'row', style: { gap: '4px', flexWrap: 'nowrap' } },
          h('button', { class: 'btn btn-sm', 'aria-label': 'Pratinjau', title: 'Pratinjau', onclick: () => previewDialog(s) }, '👁️'),
          h('button', { class: 'btn btn-sm', 'aria-label': 'Ubah soal', title: 'Ubah', onclick: async () => { if (await questionEditor(s)) refresh(); } }, '✏️'),
          h('button', {
            class: 'btn btn-sm', 'aria-label': 'Duplikat soal', title: 'Duplikat', onclick: async () => {
              const { id, updated_at, server_updated_at, ...rest } = s;
              await save('questions', { ...rest, pertanyaan: s.pertanyaan + ' (salinan)', pilihan: (s.pilihan || []).map(p => ({ ...p })) });
              toast('Soal diduplikat', 'success'); refresh();
            }
          }, '📄'),
          h('button', {
            class: 'btn btn-sm', 'aria-label': 'Hapus soal', title: 'Hapus', onclick: async () => {
              if (await confirmDialog('Hapus soal ini? Soal juga dikeluarkan dari paket yang memakainya.')) { await remove('questions', s.id); toast('Soal dihapus'); refresh(); }
            }
          }, '🗑️'))));
    }
    listEl.replaceChildren(...(cards.length ? cards : [h('p', { class: 'subtle' }, 'Tidak ada soal yang cocok dengan saringan.')]));
  };
  const refresh = async () => { await load(); drawFilters(); drawList(); };

  const filterBar = h('div', { class: 'row', style: { marginBottom: '8px' } });
  const counter = h('p', { class: 'subtle', style: { margin: '0 0 10px' } });
  el.append(
    h('div', { class: 'page-head' },
      h('h1', '📚 Bank Soal'),
      h('div', { class: 'row' },
        h('button', { class: 'btn btn-warn', id: 'btn-ready-bank', onclick: async () => { if (await addReadyBank()) refresh(); } }, '📦 Bank Soal Siap Pakai'),
        h('button', { class: 'btn', onclick: async () => { await categoryManager(); refresh(); } }, '🏷️ Kategori'),
        h('button', { class: 'btn', onclick: () => exportJSON(soal, cats) }, '⬇️ Ekspor'),
        h('button', { class: 'btn', onclick: async () => { if (await importJSON()) refresh(); } }, '⬆️ Impor'),
        h('button', { class: 'btn btn-primary', id: 'btn-add-q', onclick: async () => { if (await questionEditor(null, state.cat && state.cat !== '-' ? state.cat : null)) refresh(); } }, '➕ Buat Soal'))),
    filterBar, counter, listEl);
  await refresh();
}

// ======================= KATEGORI =======================
async function categoryManager() {
  const body = h('div');
  const draw = async () => {
    const [cats, soal] = await Promise.all([list('categories'), list('questions')]);
    cats.sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    const nama = h('input', { class: 'input', placeholder: 'Nama kategori baru, mis. Kendaraan', maxLength: 40 });
    const ikon = h('input', { class: 'input', placeholder: '🚗', maxLength: 4, style: { width: '70px', textAlign: 'center' } });
    const add = async () => {
      if (!nama.value.trim()) return nama.focus();
      if (cats.some(c => c.nama.toLowerCase() === nama.value.trim().toLowerCase())) { toast('Kategori sudah ada', 'warn'); return; }
      await save('categories', { nama: nama.value.trim(), ikon: ikon.value.trim() || '📁' }); draw();
    };
    nama.addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
    body.replaceChildren(
      h('div', { class: 'row', style: { flexWrap: 'nowrap' } }, ikon, nama, h('button', { class: 'btn btn-primary', type: 'button', onclick: add }, 'Tambah')),
      h('div', { class: 'stack', style: { marginTop: '12px' } }, cats.map(c => {
        const n = soal.filter(s => s.category_id === c.id).length;
        return h('div', { class: 'row', style: { borderBottom: '1px solid var(--line)', paddingBottom: '8px' } },
          h('span', { style: { fontSize: '1.4rem' } }, c.ikon || '📁'), h('b', c.nama), h('span', { class: 'subtle' }, `${n} soal`), h('span', { class: 'spacer' }),
          h('button', {
            class: 'btn btn-sm', type: 'button', onclick: async () => {
              const ni = h('input', { class: 'input', value: c.nama }), ii = h('input', { class: 'input', value: c.ikon || '', maxLength: 4 });
              const ok = await modal('Ubah Kategori', h('div', h('label', { class: 'field' }, h('span', 'Nama'), ni), h('label', { class: 'field' }, h('span', 'Ikon (emoji)'), ii)),
                [{ label: 'Batal', value: false }, { label: 'Simpan', class: 'btn-primary', value: true }]);
              if (ok && ni.value.trim()) { await save('categories', { id: c.id, nama: ni.value.trim(), ikon: ii.value.trim() }); draw(); }
            }
          }, '✏️'),
          h('button', {
            class: 'btn btn-sm', type: 'button', onclick: async () => {
              if (await confirmDialog(`Hapus kategori "${c.nama}"? ${n} soal di dalamnya TIDAK ikut terhapus (menjadi tanpa kategori).`)) {
                for (const s of soal.filter(s => s.category_id === c.id)) await save('questions', { id: s.id, category_id: null });
                await remove('categories', c.id); draw();
              }
            }
          }, '🗑️'));
      })));
  };
  await draw();
  await modal('🏷️ Kategori Soal', body, [{ label: 'Selesai', class: 'btn-primary', value: true }]);
}

// ======================= EDITOR SOAL =======================
const blankChoice = () => ({ id: uuid(), teks: '', emoji: '' });

export async function questionEditor(orig = null, defaultCat = null) {
  const cats = (await list('categories')).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  const q = orig ? JSON.parse(JSON.stringify(orig)) : {
    tipe: 'pilihan_ganda', category_id: defaultCat, kesulitan: 'mudah', pertanyaan: '', teks_tts: '', emoji: '', jumlah: 3,
    gambar_url: null, _gambar_local: null, audio_url: null, _audio_local: null,
    pilihan: [blankChoice(), blankChoice(), blankChoice()], jawaban_benar: null,
  };
  const body = h('div');
  const msg = h('p', { role: 'alert', style: { color: 'var(--red)', fontWeight: 700, minHeight: '1.2em', margin: '6px 0 0' } });

  const field = (label, input, hint) => h('label', { class: 'field' }, h('span', label, hint ? h('small', ' ' + hint) : null), input);

  const setTipe = t => {
    const prev = q.tipe;
    q.tipe = t;
    if (t === 'benar_salah') { q.pilihan = BENAR_SALAH(); if (!['benar', 'salah'].includes(q.jawaban_benar)) q.jawaban_benar = 'benar'; }
    else if (t === 'hitung') { genCountChoices(); if (!q.pertanyaan || prev !== 'hitung') q.pertanyaan = q.pertanyaan || 'Ada berapa banyak?'; if (!q.emoji) q.emoji = '🍎'; }
    else if (prev === 'benar_salah' || prev === 'hitung') { q.pilihan = [blankChoice(), blankChoice(), blankChoice()]; q.jawaban_benar = null; }
    draw();
  };
  const genCountChoices = () => {
    const n = Math.max(1, Math.min(30, +q.jumlah || 1));
    const set = new Set([n]);
    const cands = shuffle([n - 2, n - 1, n + 1, n + 2].filter(x => x >= 1 && x <= 30));
    while (set.size < 3 && cands.length) set.add(cands.pop());
    q.pilihan = [...set].sort((a, b) => a - b).map(x => ({ id: uuid(), teks: String(x), emoji: '' }));
    q.jawaban_benar = q.pilihan.find(c => c.teks === String(n)).id;
  };

  const imageControl = async (target, keyLocal, keyUrl, label) => {
    const src = await mediaSrc(target[keyLocal], target[keyUrl]);
    return h('div', { class: 'row', style: { gap: '6px' } },
      src ? h('img', { src, alt: '', style: { width: '56px', height: '56px', objectFit: 'cover', borderRadius: '10px', border: '2px solid var(--line)' } }) : null,
      h('button', {
        class: 'btn btn-sm', type: 'button', onclick: async () => {
          const f = await pickFile('image/*');
          if (!f) return;
          try {
            const blob = await compressImage(f);
            target[keyLocal] = await saveMedia(blob); target[keyUrl] = null;
            toast(`Gambar dikompres jadi ${Math.round(blob.size / 1024)} KB`, 'success');
            draw();
          } catch { toast('Gambar tidak bisa dibaca', 'error'); }
        }
      }, src ? '🖼️ Ganti' : `🖼️ ${label}`),
      src ? h('button', { class: 'btn btn-sm', type: 'button', 'aria-label': 'Hapus gambar', onclick: () => { target[keyLocal] = null; target[keyUrl] = null; draw(); } }, '✕') : null);
  };

  let recorder = null;
  const audioControl = async () => {
    const src = await mediaSrc(q._audio_local, q.audio_url);
    const canRec = !!(navigator.mediaDevices && window.MediaRecorder);
    return h('div', { class: 'row', style: { gap: '6px' } },
      src ? h('audio', { src, controls: true, style: { height: '40px', maxWidth: '220px' } }) : null,
      h('button', {
        class: 'btn btn-sm', type: 'button', onclick: async () => {
          const f = await pickFile('audio/*');
          if (!f) return;
          if (f.size > 2 * 1024 * 1024) { toast('Audio maksimal 2 MB (±1 menit)', 'error'); return; }
          q._audio_local = await saveMedia(f); q.audio_url = null; draw();
        }
      }, '📁 Unggah suara'),
      canRec ? h('button', {
        class: 'btn btn-sm' + (recorder ? ' btn-danger' : ''), type: 'button', onclick: async e => {
          if (recorder) { recorder.stop(); return; }
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const chunks = [];
            recorder = new MediaRecorder(stream);
            recorder.ondataavailable = ev => chunks.push(ev.data);
            recorder.onstop = async () => {
              stream.getTracks().forEach(t => t.stop());
              const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
              recorder = null;
              q._audio_local = await saveMedia(blob); q.audio_url = null; draw();
            };
            recorder.start();
            setTimeout(() => recorder && recorder.state === 'recording' && recorder.stop(), 30000);
            e.target.textContent = '⏹ Berhenti merekam'; e.target.classList.add('btn-danger');
          } catch { toast('Mikrofon tidak diizinkan', 'error'); recorder = null; }
        }
      }, recorder ? '⏹ Berhenti merekam' : '🎙️ Rekam suara') : null,
      src ? h('button', { class: 'btn btn-sm', type: 'button', 'aria-label': 'Hapus suara', onclick: () => { q._audio_local = null; q.audio_url = null; draw(); } }, '✕') : null);
  };

  const emojiPalette = (onPick) => h('div', { class: 'pickers', style: { marginTop: '6px' } },
    EMOJI_CEPAT.map(e => h('button', { type: 'button', style: { width: '38px', height: '38px', fontSize: '1.2rem' }, onclick: () => onPick(e) }, e)));

  const draw = async () => {
    const tipeSel = h('div', { class: 'chips' }, Object.entries(TIPE).map(([k, t]) =>
      h('button', { type: 'button', class: 'chip' + (q.tipe === k ? ' on' : ''), 'data-tipe': k, onclick: () => setTipe(k) }, `${t.ikon} ${t.label}`)));
    const catSel = h('select', { class: 'input', onchange: e => { q.category_id = e.target.value || null; } },
      h('option', { value: '' }, '— tanpa kategori —'), cats.map(c => h('option', { value: c.id, selected: q.category_id === c.id }, `${c.ikon || ''} ${c.nama}`)));
    const kesSel = h('select', { class: 'input', onchange: e => { q.kesulitan = e.target.value; } },
      Object.entries(KESULITAN).map(([k, l]) => h('option', { value: k, selected: q.kesulitan === k }, l)));
    const pertanyaan = h('input', { class: 'input', name: 'pertanyaan', value: q.pertanyaan, maxLength: 160, placeholder: 'contoh: Hewan apa ini?', oninput: e => { q.pertanyaan = e.target.value; } });
    const tts = h('input', { class: 'input', name: 'teks_tts', value: q.teks_tts || '', maxLength: 300, placeholder: 'kosongkan = bacakan pertanyaan', oninput: e => { q.teks_tts = e.target.value; } });
    const emoji = h('input', { class: 'input', name: 'emoji', value: q.emoji || '', maxLength: 8, style: { fontSize: '1.6rem', width: '110px', textAlign: 'center' }, oninput: e => { q.emoji = e.target.value.trim(); } });

    let mediaPart;
    if (q.tipe === 'hitung') {
      const jumlah = h('input', { class: 'input', type: 'number', name: 'jumlah', min: 1, max: 30, value: q.jumlah || 3, style: { width: '110px' }, onchange: e => { q.jumlah = Math.max(1, Math.min(30, +e.target.value || 1)); genCountChoices(); draw(); } });
      mediaPart = h('div', { class: 'card', style: { background: '#FBF7EE' } },
        h('div', { class: 'row' }, field('Benda yang dihitung', emoji), field('Jumlah (1–30)', jumlah)),
        emojiPalette(e => { q.emoji = e; draw(); }),
        h('p', { class: 'subtle', style: { margin: '8px 0 0' } }, 'Pilihan angka dibuat otomatis. Anda tetap bisa mengubahnya di bawah.'));
    } else {
      mediaPart = h('div', { class: 'card', style: { background: '#FBF7EE' } },
        h('b', 'Gambar / suara soal'), h('span', { class: 'subtle' }, ' (opsional, pilih salah satu: emoji atau gambar)'),
        h('div', { class: 'row', style: { marginTop: '8px', alignItems: 'flex-end' } },
          field('Emoji / huruf besar', emoji), h('div', { class: 'field' }, h('span', 'Gambar'), await imageControl(q, '_gambar_local', 'gambar_url', 'Pilih gambar'))),
        emojiPalette(e => { q.emoji = e; draw(); }),
        h('div', { class: 'field', style: { marginTop: '10px' } }, h('span', 'Suara soal ', h('small', '(mis. suara hewan, atau rekam suara guru)')), await audioControl()));
    }

    // pilihan
    let pilihanPart;
    if (q.tipe === 'benar_salah') {
      pilihanPart = h('div', { class: 'field' }, h('span', 'Jawaban yang benar'), h('div', { class: 'chips' },
        q.pilihan.map(c => h('button', { type: 'button', class: 'chip' + (q.jawaban_benar === c.id ? ' on' : ''), 'data-tf': c.id, onclick: () => { q.jawaban_benar = c.id; draw(); } }, `${c.emoji} ${c.teks}`))));
    } else {
      const rows = [];
      for (const [i, c] of q.pilihan.entries()) {
        rows.push(h('div', { class: 'card choice-row', style: { padding: '10px', borderColor: q.jawaban_benar === c.id ? 'var(--green)' : 'var(--line)', background: q.jawaban_benar === c.id ? 'var(--green-l)' : '#fff' } },
          h('div', { class: 'row', style: { gap: '8px' } },
            h('label', { class: 'check', style: { margin: 0 }, title: 'Tandai sebagai jawaban benar' },
              h('input', { type: 'radio', name: 'benar', checked: q.jawaban_benar === c.id, onchange: () => { q.jawaban_benar = c.id; draw(); } }), h('b', `${String.fromCharCode(65 + i)}`)),
            h('input', { class: 'input choice-text', value: c.teks, placeholder: q.tipe === 'hitung' ? 'angka' : 'teks jawaban', maxLength: 40, style: { flex: 1, minWidth: '120px' }, oninput: e => { c.teks = e.target.value; } }),
            q.tipe !== 'hitung' ? h('input', { class: 'input choice-emoji', value: c.emoji || '', placeholder: '😀', maxLength: 8, style: { width: '70px', textAlign: 'center', fontSize: '1.3rem' }, oninput: e => { c.emoji = e.target.value.trim(); } }) : null,
            q.tipe !== 'hitung' ? await imageControl(c, '_gambar_local', 'gambar_url', 'Gambar') : null,
            q.pilihan.length > 2 ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Hapus pilihan', onclick: () => { q.pilihan.splice(i, 1); if (q.jawaban_benar === c.id) q.jawaban_benar = null; draw(); } }, '✕') : null)));
      }
      pilihanPart = h('div', { class: 'field' }, h('span', 'Pilihan jawaban ', h('small', '(klik bulatan untuk menandai jawaban benar)')),
        h('div', { class: 'stack' }, rows),
        q.pilihan.length < 4 ? h('button', { class: 'btn btn-sm', type: 'button', style: { marginTop: '8px' }, onclick: () => { q.pilihan.push(blankChoice()); draw(); } }, '➕ Tambah pilihan') : null);
    }

    body.replaceChildren(
      h('div', { class: 'field' }, h('span', 'Tipe soal'), tipeSel, h('small', { class: 'subtle' }, TIPE[q.tipe].info)),
      h('div', { class: 'row', style: { alignItems: 'flex-start' } },
        h('div', { style: { flex: 2, minWidth: '200px' } }, field('Kategori', catSel)),
        h('div', { style: { flex: 1, minWidth: '120px' } }, field('Tingkat kesulitan', kesSel))),
      field('Pertanyaan', pertanyaan),
      field('Teks yang dibacakan', tts, '(opsional)'),
      mediaPart, h('div', { style: { height: '12px' } }), pilihanPart, msg);
  };
  await draw();

  const result = await modal(orig ? 'Ubah Soal' : 'Buat Soal', body, [
    { label: 'Batal', value: false },
    {
      label: '👁️ Pratinjau', value: 'x', onClick: async () => {
        const err = validateQuestion(q); if (err) { msg.textContent = err; return false; }
        msg.textContent = ''; await previewDialog(q); return false;
      }
    },
    {
      label: 'Simpan', class: 'btn-primary', value: true, onClick: async () => {
        if (recorder) { msg.textContent = 'Hentikan rekaman dulu.'; return false; }
        q.pilihan.forEach(c => { c.teks = (c.teks || '').trim(); });
        const err = validateQuestion(q);
        if (err) { msg.textContent = err; return false; }
        const { server_updated_at, ...data } = q;
        if (!data.teks_tts || !data.teks_tts.trim()) data.teks_tts = null;
        if (data.tipe !== 'hitung') data.jumlah = null;
        await save('questions', data);
        toast(orig ? 'Soal diperbarui' : 'Soal disimpan', 'success');
      }
    }], { wide: true, noEscape: true });
  if (recorder) recorder.stop();
  return result === true;
}

async function previewDialog(q) {
  const box = h('div', { class: 'play', style: { position: 'relative', inset: 'auto', minHeight: '60vh', borderRadius: '18px', zIndex: 1 } });
  const stage = h('div', { class: 'play-stage' });
  box.append(stage);
  const view = await renderQuestion(q, {
    onAnswer: (id, btn) => {
      const ok = id === q.jawaban_benar;
      btn.classList.add(ok ? 'correct' : 'wrong');
      toast(ok ? '✅ Benar!' : '❌ Belum tepat', ok ? 'success' : 'warn', 1200);
    }
  });
  stage.append(view);
  await modal('Pratinjau Soal', box, [{ label: 'Tutup', value: null }], { wide: true });
}

// ======================= IMPOR / EKSPOR =======================
async function exportJSON(soal, cats) {
  const out = { app: 'ceria-belajar', jenis: 'bank-soal', versi: 1, dibuat: new Date().toISOString(), kategori: [], soal: [] };
  const usedCats = new Set(soal.map(s => s.category_id));
  out.kategori = cats.filter(c => usedCats.has(c.id)).map(c => ({ id: c.id, nama: c.nama, ikon: c.ikon }));
  const embed = async (localId, url) => {
    if (localId) { const m = await getMedia(localId); if (m && m.blob) return await blobToDataURL(m.blob); }
    return url || null;
  };
  for (const s of soal) {
    out.soal.push({
      kategori_id: s.category_id, tipe: s.tipe, pertanyaan: s.pertanyaan, teks_tts: s.teks_tts, emoji: s.emoji, jumlah: s.jumlah,
      kesulitan: s.kesulitan, gambar: await embed(s._gambar_local, s.gambar_url), audio: await embed(s._audio_local, s.audio_url),
      jawaban_benar: s.jawaban_benar,
      pilihan: await Promise.all((s.pilihan || []).map(async c => ({ id: c.id, teks: c.teks, emoji: c.emoji, gambar: await embed(c._gambar_local, c.gambar_url) }))),
    });
  }
  download(`bank-soal-${localDate()}.json`, JSON.stringify(out, null, 1), 'application/json');
  toast(`${out.soal.length} soal diekspor`, 'success');
}

/** Impor bank soal JSON (dari guru lain). Kategori dengan nama sama digabung. */
export async function importJSON(fileOverride, opts = {}) {
  const f = fileOverride || await pickFile('.json,application/json');
  if (!f) return false;
  let data;
  try { data = JSON.parse(await readText(f)); } catch { toast('File JSON tidak valid', 'error'); return false; }
  if (data.app !== 'ceria-belajar' || data.jenis !== 'bank-soal' || !Array.isArray(data.soal)) { toast('Ini bukan file bank soal Ceria Belajar', 'error'); return false; }
  const cats = await list('categories');
  const catMap = {};
  for (const c of data.kategori || []) {
    const ada = cats.find(x => x.nama.toLowerCase() === (c.nama || '').toLowerCase());
    catMap[c.id] = ada ? ada.id : (await save('categories', { nama: c.nama, ikon: c.ikon })).id;
    if (!ada) cats.push({ id: catMap[c.id], nama: c.nama });
  }
  const media = async v => {
    if (!v) return [null, null];
    if (v.startsWith('data:')) return [await saveMedia(await dataURLToBlob(v)), null];
    return [null, v];
  };
  let n = 0, skip = 0;
  const saved = [];
  for (const s of data.soal) {
    // ID pilihan dibuat baru agar tidak bentrok
    const idMap = {};
    const pilihan = [];
    for (const c of s.pilihan || []) {
      const nid = s.tipe === 'benar_salah' ? c.id : uuid();
      idMap[c.id] = nid;
      const [gl, gu] = await media(c.gambar);
      pilihan.push({ id: nid, teks: c.teks || '', emoji: c.emoji || '', _gambar_local: gl, gambar_url: gu });
    }
    const [gl, gu] = await media(s.gambar), [al, au] = await media(s.audio);
    const q = {
      category_id: catMap[s.kategori_id] || null, tipe: s.tipe, pertanyaan: s.pertanyaan, teks_tts: s.teks_tts || null,
      emoji: s.emoji || '', jumlah: s.jumlah ?? null, kesulitan: KESULITAN[s.kesulitan] ? s.kesulitan : 'mudah',
      _gambar_local: gl, gambar_url: gu, _audio_local: al, audio_url: au, pilihan, jawaban_benar: idMap[s.jawaban_benar] || null,
    };
    if (validateQuestion(q)) { skip++; continue; }
    saved.push(await save('questions', q)); n++;
  }
  if (!opts.quiet) toast(`${n} soal diimpor${skip ? `, ${skip} dilewati karena tidak lengkap` : ''}`, n ? 'success' : 'warn');
  return n > 0 ? saved : false;
}

// ======================= BANK SOAL SIAP PAKAI =======================
const READY_BANK = { url: 'assets/bank-soal-paud.json', key: 'bankPaud:v1' };
const LEVEL_ORDER = { mudah: 0, sedang: 1, sulit: 2 };

/** Tambahkan bank soal PAUD bawaan + buat satu paket per aspek perkembangan. */
export async function addReadyBank() {
  let data;
  try { data = await (await fetch(READY_BANK.url)).json(); }
  catch { toast('Bank soal siap pakai belum tersimpan di perangkat ini. Sambungkan internet lalu coba lagi.', 'error', 5000); return false; }
  const per = {};
  for (const s of data.soal) per[s.kategori_id] = (per[s.kategori_id] || 0) + 1;
  const already = await (await import('../db.js')).meta.get(READY_BANK.key, null);
  const body = h('div',
    h('p', `Berisi ${data.soal.length} soal untuk anak usia 4–6 tahun, disusun per aspek perkembangan (Kurikulum Merdeka PAUD), dengan tingkat mudah, sedang, dan sulit:`),
    h('div', { class: 'chips', style: { margin: '8px 0 12px' } }, data.kategori.map(c => h('span', { class: 'badge' }, `${c.ikon} ${c.nama} (${per[c.id] || 0})`))),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: true, id: 'mk-sets' }), 'Buat juga 1 paket soal untuk setiap aspek (siap dimainkan)'),
    already ? h('p', { style: { color: 'var(--orange)', fontWeight: 700 } }, `⚠️ Bank soal ini sudah pernah ditambahkan pada ${new Date(already).toLocaleDateString('id-ID')}. Jika ditambahkan lagi, soalnya akan menjadi dobel.`) : null);
  const ok = await modal('📦 Bank Soal Siap Pakai', body, [
    { label: 'Batal', value: false }, { label: already ? 'Tetap tambahkan' : 'Tambahkan', class: 'btn-primary', value: true }], { wide: true });
  if (!ok) return false;
  const makeSets = body.querySelector('#mk-sets').checked;
  toast('Menambahkan soal…', 'info', 2000);
  const file = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const saved = await importJSON(file, { quiet: true });
  if (!saved) return false;
  let paket = 0;
  if (makeSets) {
    const cats = await list('categories');
    const byCat = {};
    for (const q of saved) (byCat[q.category_id] = byCat[q.category_id] || []).push(q);
    for (const c of data.kategori) {
      const local = cats.find(x => x.nama.toLowerCase() === c.nama.toLowerCase());
      const qs = (local && byCat[local.id]) || [];
      if (!qs.length) continue;
      qs.sort((a, b) => LEVEL_ORDER[a.kesulitan] - LEVEL_ORDER[b.kesulitan]);
      const set = await save('question_sets', { nama: `${c.ikon} ${c.nama}`, deskripsi: `${c.aspek} · ${qs.length} soal (mudah → sulit)`, class_ids: [] });
      for (const [i, q] of qs.entries()) await save('question_set_items', { set_id: set.id, question_id: q.id, urutan: i });
      paket++;
    }
  }
  await (await import('../db.js')).meta.set(READY_BANK.key, new Date().toISOString());
  toast(`✓ ${saved.length} soal ditambahkan${paket ? ` + ${paket} paket soal` : ''}`, 'success', 4000);
  return true;
}
