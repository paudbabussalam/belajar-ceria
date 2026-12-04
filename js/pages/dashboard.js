// Beranda guru: sapaan, ringkasan, akses cepat, data contoh, riwayat terakhir.
import { h, toast, formatTanggal } from '../util.js';
import { list } from '../store.js';
import { auth } from '../auth.js';
import { mascotSVG } from '../mascot.js';
import { seedDemo } from '../seed.js';
import { addReadyBank } from './questions.js';

export async function render(el) {
  const [kelas, murid, soal, paket, sesi, jawaban] = await Promise.all([
    list('classes'), list('students'), list('questions'), list('question_sets'), list('game_sessions'), list('answers')]);
  const jam = new Date().getHours();
  const salam = jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 18 ? 'Selamat sore' : 'Selamat malam';
  const kosong = !kelas.length && !soal.length;

  const stat = (num, label, href) => h('a', { class: 'card stat', href, style: { textDecoration: 'none', color: 'inherit' } },
    h('div', { class: 'num' }, num), h('div', label));

  el.append(
    h('div', { class: 'card hero', style: { marginBottom: '18px' } },
      h('div', { html: mascotSVG('senang', 110) }),
      h('div', { style: { flex: 1 } },
        h('h1', `${salam}, ${auth.displayName()}! 👋`),
        h('p', { style: { margin: '0 0 12px', opacity: .95 } }, kosong ? 'Yuk mulai dengan membuat kelas dan soal, atau coba dulu dengan data contoh.' : 'Siap bermain dan belajar bersama anak-anak hari ini?'),
        h('a', { class: 'btn btn-warn btn-lg', href: '#/main' }, '🎮 Mulai Main'))),
    kosong ? h('div', { class: 'card', style: { marginBottom: '18px', background: '#FFFBEA' } },
      h('div', { class: 'row' },
        h('div', { style: { fontSize: '2.4rem' } }, '✨'),
        h('div', { style: { flex: 1 } }, h('b', 'Baru pertama kali?'), h('p', { class: 'subtle', style: { margin: 0 } }, 'Isi data contoh: 2 kelas, 10 murid, 20 soal, dan 2 paket soal. Nanti bisa diubah atau dihapus.')),
        h('button', {
          class: 'btn btn-primary', id: 'btn-seed', onclick: async e => {
            e.target.disabled = true;
            const r = await seedDemo();
            toast(`Data contoh dibuat: ${r.kelas} kelas, ${r.murid} murid, ${r.soal} soal`, 'success');
            el.replaceChildren(); render(el);
          }
        }, 'Isi Data Contoh'),
        h('button', { class: 'btn btn-warn', onclick: async () => { if (await addReadyBank()) { el.replaceChildren(); render(el); } } }, '📦 Bank Soal Siap Pakai (242 soal)'))) : null,
    h('div', { class: 'grid grid-sm', style: { marginBottom: '18px' } },
      stat(kelas.length, 'Kelas', '#/kelas'), stat(murid.length, 'Murid', '#/kelas'),
      stat(soal.length, 'Soal', '#/soal'), stat(paket.length, 'Paket Soal', '#/paket'),
      stat(sesi.length, 'Sesi Main', '#/laporan')),
  );

  const recent = sesi.sort((a, b) => (b.mulai || '').localeCompare(a.mulai || '')).slice(0, 5);
  const kelasMap = Object.fromEntries(kelas.map(k => [k.id, k]));
  el.append(h('div', { class: 'card' },
    h('div', { class: 'page-head' }, h('h2', { style: { margin: 0 } }, '🕘 Sesi terakhir'), h('a', { href: '#/laporan' }, 'Lihat semua')),
    recent.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
      h('thead', h('tr', h('th', 'Tanggal'), h('th', 'Kelas'), h('th', 'Permainan'), h('th', 'Jawaban benar'))),
      h('tbody', recent.map(s => {
        const js = jawaban.filter(j => j.session_id === s.id);
        const benar = js.filter(j => j.benar).length;
        return h('tr', h('td', formatTanggal(s.mulai)), h('td', kelasMap[s.class_id]?.nama || '-'), h('td', s.judul || '-'),
          h('td', js.length ? `${benar} / ${js.length}` : '-'));
      }))))
      : h('p', { class: 'subtle' }, 'Belum ada sesi permainan.')));
}
