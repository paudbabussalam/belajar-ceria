// Data contoh: 2 kelas, 10 murid, 9 kategori, 20 soal, 2 paket.
import { save } from './store.js';
import { uuid } from './util.js';

const opt = (teks, emoji = '') => ({ id: uuid(), teks, emoji });
function mc(cat, pertanyaan, emoji, choices, correctIdx, extra = {}) {
  const pilihan = choices.map(([t, e]) => opt(t, e));
  return { _cat: cat, tipe: extra.tipe || 'pilihan_ganda', pertanyaan, emoji, pilihan, jawaban_benar: pilihan[correctIdx].id, kesulitan: extra.kesulitan || 'mudah' };
}
function tf(cat, pertanyaan, emoji, benar) {
  return { _cat: cat, tipe: 'benar_salah', pertanyaan, emoji, pilihan: BENAR_SALAH(), jawaban_benar: benar ? 'benar' : 'salah', kesulitan: 'mudah' };
}
function count(cat, emoji, n, choices) {
  const pilihan = choices.map(x => opt(String(x)));
  return { _cat: cat, tipe: 'hitung', pertanyaan: 'Ada berapa banyak?', emoji, jumlah: n, pilihan, jawaban_benar: pilihan[choices.indexOf(n)].id, kesulitan: n > 5 ? 'sedang' : 'mudah' };
}
export const BENAR_SALAH = () => [{ id: 'benar', teks: 'Benar', emoji: '👍' }, { id: 'salah', teks: 'Salah', emoji: '👎' }];

export async function seedDemo() {
  const kelasA = await save('classes', { nama: 'TK A Melati', tahun_ajaran: '2026/2027', warna: '#FF6B6B', ikon: '🌸' });
  const kelasB = await save('classes', { nama: 'TK B Mawar', tahun_ajaran: '2026/2027', warna: '#4DABF7', ikon: '🌈' });
  const murid = [
    ['Ahmad Fauzan', 'Fauzan', '🦁'], ['Aisyah Putri', 'Aisyah', '🐰'], ['Bima Saputra', 'Bima', '🐯'],
    ['Citra Lestari', 'Citra', '🦋'], ['Dimas Pratama', 'Dimas', '🐻'],
    ['Eka Wulandari', 'Eka', '🐱'], ['Fajar Nugroho', 'Fajar', '🐸'], ['Gita Maharani', 'Gita', '🦄'],
    ['Hana Safitri', 'Hana', '🐼'], ['Indra Kurniawan', 'Indra', '🐵'],
  ];
  for (let i = 0; i < murid.length; i++) {
    const [nama_lengkap, nama_panggilan, avatar] = murid[i];
    await save('students', { class_id: i < 5 ? kelasA.id : kelasB.id, nama_lengkap, nama_panggilan, avatar, aktif: true });
  }

  const catDefs = [['Huruf', '🔤'], ['Angka', '🔢'], ['Warna', '🎨'], ['Bentuk', '🔷'], ['Hewan', '🐾'], ['Buah', '🍎'], ['Agama & Akhlak', '🤲'], ['Bahasa Inggris', '🇬🇧'], ['Pengetahuan Umum', '🌍']];
  const cats = {};
  for (const [nama, ikon] of catDefs) cats[nama] = (await save('categories', { nama, ikon })).id;

  const soal = [
    mc('Huruf', 'Mana huruf A?', '🔤', [['A'], ['B'], ['C']], 0),
    mc('Huruf', 'Huruf apa ini?', 'M', [['N'], ['M'], ['W']], 1, { tipe: 'tebak' }),
    mc('Huruf', 'Apel diawali huruf apa?', '🍎', [['B'], ['O'], ['A']], 2, { kesulitan: 'sedang' }),
    count('Angka', '🍎', 3, [2, 3, 4]),
    count('Angka', '🐟', 5, [5, 6, 4]),
    count('Angka', '⭐', 7, [8, 7, 6]),
    mc('Warna', 'Apa warna pisang?', '🍌', [['Merah', '🔴'], ['Kuning', '🟡'], ['Biru', '🔵']], 1),
    mc('Warna', 'Apa warna daun?', '🍃', [['Hijau', '🟢'], ['Ungu', '🟣'], ['Oranye', '🟠']], 0),
    mc('Bentuk', 'Mana yang bentuknya lingkaran?', '⚪', [['Segitiga', '🔺'], ['Kotak', '🟦'], ['Lingkaran', '🔵']], 2),
    mc('Bentuk', 'Bentuk apa ini?', '⭐', [['Bintang', '⭐'], ['Hati', '❤️'], ['Bulan', '🌙']], 0, { tipe: 'tebak' }),
    mc('Hewan', 'Hewan apa yang bersuara "meong"?', '🔊', [['Anjing', '🐶'], ['Kucing', '🐱'], ['Sapi', '🐮']], 1),
    mc('Hewan', 'Hewan mana yang bisa terbang?', '☁️', [['Ikan', '🐟'], ['Gajah', '🐘'], ['Burung', '🐦']], 2),
    mc('Hewan', 'Hewan apa ini?', '🦒', [['Jerapah', '🦒'], ['Kuda', '🐴'], ['Zebra', '🦓']], 0, { tipe: 'tebak' }),
    mc('Buah', 'Buah apa ini?', '🍉', [['Jeruk', '🍊'], ['Semangka', '🍉'], ['Anggur', '🍇']], 1, { tipe: 'tebak' }),
    mc('Buah', 'Buah mana yang rasanya asam?', '😝', [['Lemon', '🍋'], ['Pisang', '🍌'], ['Semangka', '🍉']], 0, { kesulitan: 'sedang' }),
    tf('Pengetahuan Umum', 'Gajah itu hewan yang kecil.', '🐘', false),
    tf('Pengetahuan Umum', 'Matahari terbit di pagi hari.', '🌅', true),
    tf('Agama & Akhlak', 'Kita berdoa sebelum makan.', '🍽️', true),
    tf('Agama & Akhlak', 'Membuang sampah sembarangan itu baik.', '🗑️', false),
    mc('Bahasa Inggris', 'Apa bahasa Inggrisnya kucing?', '🐱', [['Dog', '🐶'], ['Cat', '🐱'], ['Bird', '🐦']], 1, { kesulitan: 'sedang' }),
  ];
  const ids = [];
  for (const s of soal) {
    const { _cat, ...data } = s;
    ids.push((await save('questions', { ...data, category_id: cats[_cat], teks_tts: null, gambar_url: null, audio_url: null })).id);
  }

  const p1 = await save('question_sets', { nama: 'Kenal Hewan & Buah', deskripsi: 'Tebak hewan dan buah', class_ids: [kelasA.id] });
  const p1q = soal.map((s, i) => ['Hewan', 'Buah'].includes(s._cat) ? ids[i] : null).filter(Boolean);
  for (let i = 0; i < p1q.length; i++) await save('question_set_items', { set_id: p1.id, question_id: p1q[i], urutan: i });
  const p2 = await save('question_sets', { nama: 'Campuran Seru', deskripsi: 'Semua jenis soal', class_ids: [kelasA.id, kelasB.id] });
  for (let i = 0; i < ids.length; i++) await save('question_set_items', { set_id: p2.id, question_id: ids[i], urutan: i });
  return { kelas: 2, murid: murid.length, soal: soal.length, paket: 2 };
}
