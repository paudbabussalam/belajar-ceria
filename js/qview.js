// Tampilan satu soal untuk anak (dipakai di Mode Main dan pratinjau editor).
import { h, shuffle } from './util.js';
import { mediaSrc } from './store.js';

export const TIPE = {
  pilihan_ganda: { label: 'Pilihan ganda', ikon: '🔘', info: 'Pilih satu jawaban yang benar (2–4 pilihan, bisa bergambar).' },
  benar_salah: { label: 'Benar / Salah', ikon: '👍', info: 'Anak memilih jempol atas (benar) atau jempol bawah (salah).' },
  tebak: { label: 'Tebak gambar/suara', ikon: '🔍', info: 'Tampilkan gambar/emoji/suara, anak menebak namanya.' },
  hitung: { label: 'Hitung benda', ikon: '🔢', info: 'Tampilkan sejumlah benda, anak memilih angkanya.' },
};

/** Teks yang dibacakan untuk soal. */
export function speechText(q) {
  return (q.teks_tts && q.teks_tts.trim()) || q.pertanyaan;
}

/**
 * Buat elemen soal.
 * opts.onAnswer(choiceId, buttonEl) dipanggil saat anak memilih.
 * opts.onSpeak() dipanggil saat tombol speaker ditekan.
 * opts.shuffleChoices: acak urutan pilihan (default true kecuali benar/salah & hitung diurutkan).
 */
export async function renderQuestion(q, opts = {}) {
  const wrap = h('div', { class: 'q-view', style: { display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' } });
  const bubble = h('div', { class: 'bubble' }, q.pertanyaan,
    opts.onSpeak ? h('button', { class: 'speaker', 'aria-label': 'Dengarkan soal', onclick: e => { e.stopPropagation(); opts.onSpeak(); } }, '🔊') : null);
  wrap.append(bubble);

  // media soal
  const media = h('div', { class: 'q-media' });
  const img = await mediaSrc(q._gambar_local, q.gambar_url);
  if (q.tipe === 'hitung') {
    const n = Math.max(0, Math.min(30, +q.jumlah || 0));
    media.append(h('div', { class: 'q-count', 'aria-label': `${n} benda` },
      Array.from({ length: n }, (_, i) => h('span', { style: { animationDelay: (i * 0.06) + 's' } }, q.emoji || '⭐'))));
  } else if (img) {
    media.append(h('img', { src: img, alt: 'gambar soal', draggable: false }));
  } else if (q.emoji) {
    media.append(h('div', { class: 'q-emoji' }, q.emoji));
  }
  const audioSrc = await mediaSrc(q._audio_local, q.audio_url);
  let audioEl = null;
  if (audioSrc) {
    audioEl = h('audio', { src: audioSrc, preload: 'auto' });
    media.append(h('button', { class: 'go-btn', style: { marginTop: 0, marginLeft: '14px', padding: '14px 26px' }, 'aria-label': 'Putar suara soal', onclick: e => { e.stopPropagation(); audioEl.currentTime = 0; audioEl.play().catch(() => { }); } }, '🔈 Dengar'), audioEl);
  }
  if (media.childNodes.length) wrap.append(media);

  // pilihan jawaban
  let choices = (q.pilihan || []).slice();
  if (q.tipe === 'hitung') choices.sort((a, b) => (+a.teks) - (+b.teks));
  else if (q.tipe !== 'benar_salah' && opts.shuffleChoices !== false) choices = shuffle(choices);
  // jawaban berteks panjang: di layar sempit (HP) ditumpuk satu kolom agar tidak terpotong
  const longText = choices.some(c => (c.teks || '').length > 9);
  const answers = h('div', { class: 'answers' + (choices.length >= 4 ? ' cols-4' : '') + (longText ? ' long' : '') });
  answers.style.setProperty('--cols', String(Math.min(4, Math.max(2, choices.length))));
  for (const c of choices) {
    const cImg = await mediaSrc(c._gambar_local, c.gambar_url);
    const btn = h('button', {
      class: 'ans' + (q.tipe === 'benar_salah' ? (c.id === 'benar' ? ' ans-tf-yes' : ' ans-tf-no') : ''),
      'data-choice': c.id, 'aria-label': c.teks || c.emoji || 'pilihan',
      onclick: () => opts.onAnswer && opts.onAnswer(c.id, btn)
    },
      cImg ? h('img', { src: cImg, alt: c.teks || '', draggable: false }) : null,
      !cImg && c.emoji ? h('span', { class: 'ans-emoji' }, c.emoji) : null,
      c.teks ? h('span', c.teks) : null);
    answers.append(btn);
  }
  wrap.append(answers);
  wrap.playAudio = () => { if (audioEl) { audioEl.currentTime = 0; return audioEl.play().catch(() => { }); } };
  wrap.hasAudio = !!audioEl;
  return wrap;
}

/** Validasi soal sebelum disimpan. Mengembalikan pesan error atau null. */
export function validateQuestion(q) {
  if (!q.pertanyaan || !q.pertanyaan.trim()) return 'Pertanyaan wajib diisi.';
  if (!TIPE[q.tipe]) return 'Tipe soal tidak dikenal.';
  if (q.tipe === 'hitung') {
    if (!(+q.jumlah >= 1 && +q.jumlah <= 30)) return 'Jumlah benda harus 1 sampai 30.';
    if (!q.emoji) return 'Pilih emoji benda yang dihitung.';
  }
  const p = q.pilihan || [];
  if (p.length < 2) return 'Minimal 2 pilihan jawaban.';
  if (p.length > 4) return 'Maksimal 4 pilihan jawaban.';
  for (const [i, c] of p.entries()) if (!c.teks && !c.emoji && !c._gambar_local && !c.gambar_url) return `Pilihan ${i + 1} masih kosong.`;
  if (!p.some(c => c.id === q.jawaban_benar)) return 'Tandai satu jawaban yang benar.';
  if (q.tipe === 'hitung' && new Set(p.map(c => c.teks)).size !== p.length) return 'Pilihan angka tidak boleh sama.';
  return null;
}
