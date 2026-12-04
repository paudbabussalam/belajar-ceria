// Pengaturan: akun, koneksi Supabase, PIN, suara, data & cadangan, pasang aplikasi.
import { h, toast, modal, confirmDialog, download, pickFile, readText, blobToDataURL, dataURLToBlob, formatTanggal, localDate } from '../util.js';
import { auth } from '../auth.js';
import * as sb from '../supabase.js';
import { idb, TABLES, wipeAll } from '../db.js';
import { getSettings, setSettings, emit, getTeacherId } from '../store.js';
import { configDialog } from './login.js';
import { sync, cacheAllMedia } from '../sync.js';
import { meta } from '../db.js';
import { audio } from '../audio.js';

let installPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });

export async function render(el) {
  const s = await getSettings();
  const section = (title, ...body) => h('section', { class: 'card stack', style: { marginBottom: '16px' } }, h('h2', title), ...body);

  // ---- Akun ----
  const akun = section('👤 Akun',
    auth.user
      ? h('p', 'Masuk sebagai ', h('b', auth.displayName()), ' (', auth.user.email, ')')
      : h('p', 'Mode lokal: data hanya tersimpan di perangkat ini. ', sb.isConfigured() ? 'Masuk dengan akun agar data tersimpan online (data lokal akan ikut dipindahkan).' : ''),
    h('div', { class: 'row' },
      auth.user ? h('button', {
        class: 'btn', onclick: async () => {
          const pending = await idb.count('queue');
          const msg = pending ? `⚠️ Masih ada ${pending} perubahan yang belum terkirim ke server. Perubahan itu tetap tersimpan di perangkat ini dan akan dikirim saat Anda masuk lagi, TETAPI akan hilang jika guru lain masuk di perangkat ini. Sebaiknya sambungkan internet dan tekan "Sinkronkan sekarang" dulu. Tetap keluar?` : 'Keluar dari akun?';
          if (await confirmDialog(msg, 'Keluar', false)) await auth.logout();
        }
      }, '🚪 Keluar')
        : h('button', { class: 'btn btn-primary', onclick: () => auth.logout() }, '🔑 Masuk / Daftar akun')));

  // ---- Koneksi ----
  const cfg = sb.getConfig();
  const koneksi = section('☁️ Koneksi Supabase',
    h('p', { class: 'subtle' }, cfg.url ? ['Terhubung ke ', h('code', cfg.url)] : 'Belum diatur. Aplikasi tetap bisa dipakai dalam mode lokal.'),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: async () => { if (await configDialog()) { el.replaceChildren(); render(el); } } }, 'Ubah koneksi'),
      auth.user ? h('button', { class: 'btn', onclick: () => sync.syncNow(true) }, '🔄 Sinkronkan sekarang') : null),
    h('p', { class: 'subtle', id: 'sync-detail' }, sync.status().detail || ''),
    h('p', { class: 'subtle' }, 'Sinkron terakhir: ', formatTanggal(await meta.get('lastSync', null))),
    h('button', {
      class: 'btn', onclick: async e => {
        const b = e.currentTarget; b.disabled = true;
        const r = await cacheAllMedia((i, n) => { b.textContent = `Mengunduh ${i}/${n}…`; });
        b.disabled = false; b.textContent = '📥 Unduh semua gambar & suara soal untuk offline';
        toast(r.total ? `${r.ok} dari ${r.total} file siap dipakai offline` : 'Semua gambar sudah tersimpan di perangkat', r.ok === r.total ? 'success' : 'warn');
      }
    }, '📥 Unduh semua gambar & suara soal untuk offline'));

  // ---- PIN ----
  const pinSec = section('🔒 PIN Guru',
    h('p', { class: 'subtle' }, 'PIN 4 angka diminta saat membuka aplikasi dan saat keluar dari Mode Main, supaya anak tidak masuk ke halaman guru.'),
    h('div', { class: 'row' },
      h('button', {
        class: 'btn btn-primary', onclick: async () => {
          const inp = h('input', { class: 'input', inputmode: 'numeric', maxLength: 4, pattern: '\\d{4}', placeholder: '4 angka', autocomplete: 'off' });
          const inp2 = h('input', { class: 'input', inputmode: 'numeric', maxLength: 4, placeholder: 'ulangi', autocomplete: 'off' });
          const msg = h('p', { class: 'subtle' });
          const ok = await modal(auth.hasPin() ? 'Ganti PIN' : 'Buat PIN', h('div',
            h('label', { class: 'field' }, h('span', 'PIN baru'), inp), h('label', { class: 'field' }, h('span', 'Ulangi PIN'), inp2), msg),
            [{ label: 'Batal', value: false }, {
              label: 'Simpan', class: 'btn-primary', value: true, onClick: () => {
                if (!/^\d{4}$/.test(inp.value)) { msg.textContent = 'PIN harus 4 angka.'; return false; }
                if (inp.value !== inp2.value) { msg.textContent = 'PIN tidak sama.'; return false; }
              }
            }]);
          if (ok) { await auth.setPin(inp.value); auth.unlock(); toast('PIN disimpan', 'success'); el.replaceChildren(); render(el); }
        }
      }, auth.hasPin() ? 'Ganti PIN' : 'Buat PIN'),
      auth.hasPin() ? h('button', { class: 'btn', onclick: async () => { await auth.setPin(''); toast('PIN dihapus'); el.replaceChildren(); render(el); } }, 'Hapus PIN') : null));

  // ---- Suara ----
  const slider = (label, key, val) => h('label', { class: 'field' }, h('span', `${label}: `, h('b', { id: 'v-' + key }, Math.round(val * 100) + '%')),
    h('input', {
      type: 'range', min: 0, max: 1, step: 0.05, value: val, style: { width: '100%' },
      oninput: e => { const v = +e.target.value; document.getElementById('v-' + key).textContent = Math.round(v * 100) + '%'; audio.setVolume(key, v); },
      onchange: e => setSettings({ [key]: +e.target.value })
    }));
  const musicName = h('span', { class: 'subtle' }, s.customMusic ? '🎵 Musik sendiri: ' + s.customMusic.name : '🎵 Musik bawaan (dibuat otomatis, bebas hak cipta)');
  const suara = section('🔊 Suara & Permainan',
    slider('Volume musik', 'volMusic', s.volMusic), slider('Volume efek suara', 'volSfx', s.volSfx),
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-sm', onclick: () => { audio.unlock(); audio.sfx('benar'); } }, '▶ Coba suara benar'),
      h('button', { class: 'btn btn-sm', onclick: () => { audio.unlock(); audio.sfx('salah'); } }, '▶ Coba suara salah'),
      h('button', { class: 'btn btn-sm', onclick: () => { audio.unlock(); audio.toggleMusicPreview(); } }, '▶/⏸ Coba musik')),
    musicName,
    h('div', { class: 'row' },
      h('button', {
        class: 'btn btn-sm', onclick: async () => {
          const f = await pickFile('audio/*');
          if (!f) return;
          if (f.size > 8 * 1024 * 1024) { toast('File terlalu besar (maks 8 MB)', 'error'); return; }
          await idb.put('media', { id: 'custom-music', blob: f, type: f.type, remote_url: null, local_only: true });
          await setSettings({ customMusic: { name: f.name } });
          audio.reloadMusic();
          toast('Musik latar diganti', 'success'); el.replaceChildren(); render(el);
        }
      }, '📁 Pakai musik sendiri'),
      s.customMusic ? h('button', { class: 'btn btn-sm', onclick: async () => { await idb.del('media', 'custom-music'); await setSettings({ customMusic: null }); audio.reloadMusic(); el.replaceChildren(); render(el); } }, 'Kembali ke musik bawaan') : null),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.tts, onchange: e => setSettings({ tts: e.target.checked }) }), 'Bacakan soal & nama murid dengan suara (TTS)'),
    h('label', { class: 'field' }, h('span', 'Kecepatan suara membaca'),
      h('select', { class: 'input', onchange: e => setSettings({ ttsRate: +e.target.value }) },
        [[0.75, 'Pelan'], [0.9, 'Normal'], [1.05, 'Cepat']].map(([v, l]) => h('option', { value: v, selected: s.ttsRate === v }, l)))),
    h('p', { class: 'subtle' }, audio.ttsInfo()));

  // ---- Data ----
  const data = section('💾 Data & Cadangan',
    h('p', { class: 'subtle' }, 'Simpan cadangan seluruh data (kelas, murid, soal, gambar, riwayat) ke satu file. Berguna untuk pindah perangkat dalam mode lokal.'),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: exportBackup }, '⬇️ Unduh cadangan'),
      h('button', { class: 'btn', onclick: () => importBackup().then(ok => ok && (el.replaceChildren(), render(el))) }, '⬆️ Pulihkan dari cadangan'),
      h('button', {
        class: 'btn btn-danger', onclick: async () => {
          const pending = await idb.count('queue');
          if (!await confirmDialog(`Hapus SEMUA data di perangkat ini?${auth.user && pending ? ` Ada ${pending} perubahan yang belum terkirim ke server dan akan HILANG.` : ''} ${auth.user ? 'Data di server tidak ikut terhapus dan akan diunduh lagi.' : 'Data mode lokal tidak bisa dikembalikan tanpa file cadangan.'}`)) return;
          await wipeAll(); toast('Data lokal dihapus'); emit('change', {}); location.reload();
        }
      }, '🗑️ Hapus data lokal')));

  // ---- Pasang aplikasi ----
  const pasang = section('📲 Pasang Aplikasi',
    h('p', { class: 'subtle' }, 'Pasang ke layar utama tablet/HP/laptop agar terbuka seperti aplikasi dan tetap jalan tanpa internet.'),
    installPrompt ? h('button', { class: 'btn btn-primary', onclick: async () => { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; el.replaceChildren(); render(el); } }, 'Pasang sekarang')
      : h('p', 'Chrome/Edge Android: menu ⋮ → "Tambahkan ke layar utama". iPad/iPhone (Safari): tombol Bagikan → "Tambah ke Layar Utama".'),
    h('p', { class: 'subtle' }, 'Versi aplikasi: 1.0.0'));

  el.append(h('div', { class: 'page-head' }, h('h1', '⚙️ Pengaturan')), akun, koneksi, pinSec, suara, data, pasang);
}

// ---------- Cadangan ----------
async function exportBackup() {
  const out = { app: 'ceria-belajar', versi: 1, dibuat: new Date().toISOString(), teacher_id: getTeacherId(), tables: {}, media: [] };
  for (const t of TABLES) out.tables[t] = await idb.all(t);
  for (const m of await idb.all('media')) {
    if (m.id === 'custom-music') continue;
    out.media.push({ id: m.id, type: m.type, remote_url: m.remote_url, data: m.blob ? await blobToDataURL(m.blob) : null });
  }
  download(`cadangan-ceria-belajar-${localDate()}.json`, JSON.stringify(out), 'application/json');
  toast('Cadangan diunduh', 'success');
}

async function importBackup() {
  const f = await pickFile('.json,application/json');
  if (!f) return false;
  let data;
  try { data = JSON.parse(await readText(f)); } catch { toast('File tidak valid', 'error'); return false; }
  if (data.app !== 'ceria-belajar' || !data.tables) { toast('Ini bukan file cadangan Ceria Belajar', 'error'); return false; }
  if (!await confirmDialog(`Pulihkan cadangan tanggal ${formatTanggal(data.dibuat)}? Data dengan ID sama akan ditimpa, data lain tetap ada.`, 'Pulihkan', false)) return false;
  const me = getTeacherId();
  let n = 0;
  for (const t of TABLES) {
    const rows = (data.tables[t] || []).map(r => ({ ...r, teacher_id: me, updated_at: new Date().toISOString() }));
    await idb.putMany(t, rows);
    for (const r of rows) await idb.put('queue', { key: `${t}:${r.id}`, table: t, id: r.id, at: new Date().toISOString() });
    n += rows.length;
  }
  for (const m of data.media || []) {
    await idb.put('media', { id: m.id, type: m.type, remote_url: m.remote_url, blob: m.data ? await dataURLToBlob(m.data) : null });
  }
  emit('queue'); emit('change', {});
  toast(`${n} data dipulihkan`, 'success');
  sync.syncNow();
  return true;
}
