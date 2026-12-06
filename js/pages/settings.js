// Pengaturan: akun, koneksi Supabase, PIN, suara, data & cadangan, pasang aplikasi.
import { h, toast, modal, confirmDialog, download, pickFile, readText, blobToDataURL, dataURLToBlob, formatTanggal, localDate, uuid } from '../util.js';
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
  const diagText = () => {
    const d = audio.diagnose();
    const st = { running: 'aktif ✅', suspended: 'ditahan browser (ketuk layar / tombol coba) ⚠️', interrupted: 'terhenti oleh sistem ⚠️', closed: 'tertutup', 'belum dibuat': 'belum aktif (ketuk tombol coba)' }[d.state] || d.state;
    return `🩺 Diagnosa: mesin suara ${st}${d.muted ? ' · DIBISUKAN 🔇' : ''} · efek ${Math.round(d.volSfx * 100)}% · musik ${Math.round(d.volMusic * 100)}%${d.fallback ? ' · mode cadangan' : ''}${d.webAudio ? '' : ' · Web Audio tidak didukung (pakai mode cadangan)'}`;
  };
  const diag = h('p', { class: 'subtle', id: 'audio-diag' }, diagText());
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
      h('button', { class: 'btn btn-sm', onclick: async () => { await audio.test(); diag.textContent = diagText(); } }, '▶ Coba suara benar'),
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
    h('p', { class: 'subtle' }, audio.ttsInfo()),
    diag,
    h('button', {
      class: 'btn btn-sm', onclick: async () => {
        await setSettings({ muted: false, volSfx: 0.9, volMusic: 0.35, musicOn: true, tts: true });
        audio.setMuted(false); await audio.test(); toast('Pengaturan suara dikembalikan ke awal', 'success'); el.replaceChildren(); render(el);
      }
    }, '↺ Kembalikan pengaturan suara ke awal'));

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
// File cadangan berisi SEMUA data + gambar/suara soal sebagai data tertanam (bukan tautan),
// sehingga bisa dipulihkan ke proyek Supabase lain walaupun proyek lama sudah dihapus.
async function exportBackup() {
  toast('Menyiapkan cadangan… (gambar & suara ikut dikemas)', 'info', 4000);
  const out = { app: 'ceria-belajar', versi: 2, dibuat: new Date().toISOString(), teacher_id: getTeacherId(), tables: {}, media: [] };
  const withBlob = new Set();
  for (const m of await idb.all('media')) {
    if (m.id === 'custom-music' || !m.blob) continue;
    out.media.push({ id: m.id, type: m.type, data: await blobToDataURL(m.blob) });
    withBlob.add(m.id);
  }
  // gambar/suara yang hanya ada di server (diunggah dari perangkat lain) diunduh lalu ditanam
  const fromUrl = new Map(); let gagal = 0;
  const embed = async url => {
    if (fromUrl.has(url)) return fromUrl.get(url);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(res.status);
      const blob = await res.blob();
      const id = uuid();
      out.media.push({ id, type: blob.type, data: await blobToDataURL(blob) });
      withBlob.add(id); fromUrl.set(url, id); return id;
    } catch { gagal++; fromUrl.set(url, null); return null; }
  };
  const fix = async (obj, localKey, urlKey) => {
    if (obj[urlKey] && !withBlob.has(obj[localKey])) { const id = await embed(obj[urlKey]); if (id) obj[localKey] = id; }
  };
  for (const t of TABLES) {
    const rows = await idb.all(t);
    if (t === 'questions') for (const q of rows) {
      await fix(q, '_gambar_local', 'gambar_url'); await fix(q, '_audio_local', 'audio_url');
      for (const c of q.pilihan || []) await fix(c, '_gambar_local', 'gambar_url');
    }
    out.tables[t] = rows;
  }
  download(`cadangan-ceria-belajar-${localDate()}.json`, JSON.stringify(out), 'application/json');
  if (gagal) toast(`Cadangan diunduh, tetapi ${gagal} gambar/suara gagal diambil (sambungkan internet lalu ulangi).`, 'warn', 6000);
  else toast('Cadangan diunduh ✓ (lengkap dengan gambar & suara)', 'success');
}

async function importBackup() {
  const f = await pickFile('.json,application/json');
  if (!f) return false;
  let data;
  try { data = JSON.parse(await readText(f)); } catch { toast('File tidak valid', 'error'); return false; }
  if (data.app !== 'ceria-belajar' || !data.tables) { toast('Ini bukan file cadangan Ceria Belajar', 'error'); return false; }
  if (!await confirmDialog(`Pulihkan cadangan tanggal ${formatTanggal(data.dibuat)}? Data dengan ID sama akan ditimpa, data lain tetap ada.`, 'Pulihkan', false)) return false;
  // media dipulihkan sebagai file lokal; tautan server lama dibuang supaya diunggah ulang
  // ke Storage proyek yang sedang tersambung (proyek lama bisa saja sudah dihapus)
  const restored = new Set();
  for (const m of data.media || []) {
    if (!m.data) continue;
    await idb.put('media', { id: m.id, type: m.type, remote_url: null, blob: await dataURLToBlob(m.data) });
    restored.add(m.id);
  }
  const relink = (obj, localKey, urlKey) => { if (obj[localKey] && restored.has(obj[localKey])) obj[urlKey] = null; };
  const me = getTeacherId(), at = new Date().toISOString();
  let n = 0;
  for (const t of TABLES) {
    const rows = (data.tables[t] || []).map(r => ({ ...r, teacher_id: me, updated_at: at }));
    if (t === 'questions') for (const q of rows) {
      relink(q, '_gambar_local', 'gambar_url'); relink(q, '_audio_local', 'audio_url');
      for (const c of q.pilihan || []) relink(c, '_gambar_local', 'gambar_url');
    }
    await idb.putMany(t, rows);
    await idb.putMany('queue', rows.map(r => ({ key: `${t}:${r.id}`, table: t, id: r.id, at })));
    n += rows.length;
  }
  emit('queue'); emit('change', {});
  toast(`${n} data dipulihkan${restored.size ? `, ${restored.size} gambar/suara` : ''}`, 'success');
  sync.syncNow();
  return true;
}
