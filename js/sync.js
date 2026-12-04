// Sinkronisasi offline-first: IndexedDB ⇄ Supabase.
// PUSH: kirim antrean perubahan lokal (upsert). Media diunggah ke Storage lebih dulu.
// PULL: ambil baris yang server_updated_at-nya lebih baru dari penanda terakhir.
// Konflik: last-write-wins berdasarkan updated_at (ditegakkan trigger di server).
import { idb, meta, TABLES } from './db.js';
import * as sb from './supabase.js';
import { emit, bus, toServerRow } from './store.js';
import { auth } from './auth.js';
import { toast, formatTanggal } from './util.js';

const PAGE = 1000, CHUNK = 200;
let state = 'local', detail = '', running = null, pendingCount = 0, started = false, timer = null, debounceT = null;

function setState(s, d = '') { state = s; detail = d; emit('sync-status', { state, detail }); }

async function refreshPending() { pendingCount = await idb.count('queue'); }

// Kolom tiap tabel sesuai supabase/migrations/001_init.sql, beserta nilai bawaannya.
// PostgREST mewajibkan semua baris dalam satu kiriman massal punya kolom yang sama persis,
// jadi setiap baris dinormalkan ke daftar ini (kolom asing dibuang, yang kosong diisi bawaan).
const SYNC = { id: undefined, teacher_id: undefined, updated_at: undefined, deleted_at: null };
export const COLUMNS = {
  classes: { ...SYNC, nama: '', tahun_ajaran: null, warna: null, ikon: null },
  students: { ...SYNC, class_id: undefined, nama_lengkap: '', nama_panggilan: null, avatar: null, aktif: true },
  categories: { ...SYNC, nama: '', ikon: null },
  questions: { ...SYNC, category_id: null, tipe: 'pilihan_ganda', pertanyaan: '', teks_tts: null, emoji: null, jumlah: null, gambar_url: null, audio_url: null, pilihan: [], jawaban_benar: '', kesulitan: 'mudah' },
  question_sets: { ...SYNC, nama: '', deskripsi: null, class_ids: [] },
  question_set_items: { ...SYNC, set_id: undefined, question_id: undefined, urutan: 0 },
  game_sessions: { ...SYNC, class_id: null, set_id: null, judul: null, mode: null, mulai: undefined, selesai: null },
  answers: { ...SYNC, session_id: undefined, student_id: null, question_id: null, benar: false, percobaan: 1, dijawab_pada: undefined },
};

/** Ubah baris lokal menjadi baris server: hanya kolom resmi, field lokal (awalan _) dibuang. */
function cleanRow(table, row) {
  const out = {};
  for (const [col, def] of Object.entries(COLUMNS[table])) {
    let v = row[col];
    if (v === undefined || (v === null && def !== null && def !== undefined)) v = def === undefined ? (v ?? null) : def;
    out[col] = v;
  }
  if (table === 'questions') out.pilihan = (out.pilihan || []).map(c => toServerRow(c));
  if (table === 'game_sessions' && !out.mulai) out.mulai = row.updated_at;
  if (table === 'answers' && !out.dijawab_pada) out.dijawab_pada = row.updated_at;
  return out;
}

// ---------------- MEDIA ----------------
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/wav': 'wav', 'audio/x-wav': 'wav' };
async function uploadMedia(mediaId) {
  const m = await idb.get('media', mediaId);
  if (!m) return null;
  if (m.remote_url) return m.remote_url;
  if (!m.blob) return null;
  const type = (m.type || m.blob.type || '').split(';')[0];
  const path = `${auth.user.id}/${mediaId}.${EXT[type] || 'bin'}`;
  const url = await sb.uploadFile(path, m.blob);
  m.remote_url = url;
  await idb.put('media', m);
  return url;
}
/** Pastikan semua media milik soal sudah di server; isi kolom *_url. Mengembalikan true jika baris berubah. */
async function resolveQuestionMedia(q) {
  let changed = false;
  if (q._gambar_local && !q.gambar_url) { const u = await uploadMedia(q._gambar_local); if (u) { q.gambar_url = u; changed = true; } }
  if (q._audio_local && !q.audio_url) { const u = await uploadMedia(q._audio_local); if (u) { q.audio_url = u; changed = true; } }
  for (const c of q.pilihan || []) {
    if (c._gambar_local && !c.gambar_url) { const u = await uploadMedia(c._gambar_local); if (u) { c.gambar_url = u; changed = true; } }
  }
  return changed;
}

// ---------------- PUSH ----------------
async function push() {
  const queue = await idb.all('queue');
  if (!queue.length) return 0;
  let sent = 0, firstError = null;
  for (const table of TABLES) {
    const entries = queue.filter(e => e.table === table);
    if (!entries.length) continue;
    const rows = [], done = [];
    for (const e of entries) {
      const row = await idb.get(table, e.id);
      if (!row) { done.push(e); continue; }
      if (row.teacher_id !== auth.user.id) {
        if (row.teacher_id === 'local') { row.teacher_id = auth.user.id; await idb.put(table, row); }
        else { done.push(e); continue; } // data akun lain: jangan dikirim
      }
      if (table === 'questions') {
        try { if (await resolveQuestionMedia(row)) await idb.put(table, row); }
        catch (err) { if (err.status === 0) throw err; firstError = firstError || err; continue; }
      }
      rows.push(cleanRow(table, row)); done.push(e);
    }
    for (let i = 0; i < rows.length; i += CHUNK) {
      const part = rows.slice(i, i + CHUNK);
      try {
        await sb.upsert(table, part);
        sent += part.length;
      } catch (err) {
        if (err.status === 0) throw err;            // jaringan putus: hentikan
        firstError = firstError || err;
        console.warn('Sinkron gagal untuk', table, err);
        const ids = new Set(part.map(r => r.id));
        for (let j = done.length - 1; j >= 0; j--) if (ids.has(done[j].id)) done.splice(j, 1);
      }
    }
    // hapus dari antrean hanya jika tidak diubah lagi selama proses kirim
    for (const e of done) {
      const cur = await idb.get('queue', e.key);
      if (cur && cur.at === e.at) await idb.del('queue', e.key);
    }
  }
  if (firstError) throw firstError;
  return sent;
}

// ---------------- PULL ----------------
function mergeLocal(local, remote) {
  if (!local) return remote;
  const out = { ...remote };
  for (const [k, v] of Object.entries(local)) if (k.startsWith('_')) out[k] = v;
  // jika gambar/audio di server berbeda, salinan lokal lama tidak dipakai lagi
  if (out._gambar_local && remote.gambar_url !== local.gambar_url) out._gambar_local = null;
  if (out._audio_local && remote.audio_url !== local.audio_url) out._audio_local = null;
  if (Array.isArray(remote.pilihan) && Array.isArray(local.pilihan)) {
    out.pilihan = remote.pilihan.map(c => {
      const lc = local.pilihan.find(x => x.id === c.id);
      return lc && lc._gambar_local && lc.gambar_url === c.gambar_url ? { ...c, _gambar_local: lc._gambar_local } : c;
    });
  }
  return out;
}

async function pull() {
  let total = 0;
  for (const table of TABLES) {
    let cursor = await meta.get('pull:' + table, '1970-01-01T00:00:00Z');
    for (; ;) {
      const rows = await sb.select(table, `select=*&server_updated_at=gt.${encodeURIComponent(cursor)}&order=server_updated_at.asc&limit=${PAGE}`);
      if (!rows || !rows.length) break;
      const toPut = [];
      for (const r of rows) {
        const local = await idb.get(table, r.id);
        const pending = await idb.get('queue', `${table}:${r.id}`);
        if (local && pending && local.updated_at > r.updated_at) continue; // versi lokal lebih baru, akan dikirim
        toPut.push(mergeLocal(local, r));
        if (pending && (!local || local.updated_at <= r.updated_at)) await idb.del('queue', pending.key);
      }
      if (toPut.length) await idb.putMany(table, toPut);
      total += toPut.length;
      cursor = rows[rows.length - 1].server_updated_at;
      await meta.set('pull:' + table, cursor);
      if (rows.length < PAGE) break;
    }
  }
  return total;
}

/** Simpan gambar/audio dari server ke cache agar tampil saat offline. */
export async function cacheAllMedia(onProgress) {
  const urls = new Set();
  for (const q of await idb.all('questions')) {
    if (q.deleted_at) continue;
    if (q.gambar_url && !q._gambar_local) urls.add(q.gambar_url);
    if (q.audio_url && !q._audio_local) urls.add(q.audio_url);
    for (const c of q.pilihan || []) if (c.gambar_url && !c._gambar_local) urls.add(c.gambar_url);
  }
  let ok = 0, i = 0;
  const cache = 'caches' in window ? await caches.open('ceria-media-v1') : null;
  for (const u of urls) {
    i++;
    try {
      if (cache && await cache.match(u)) { ok++; continue; }
      const res = await fetch(u, { mode: 'cors' });
      if (res.ok) { if (cache) await cache.put(u, res.clone()); ok++; }
    } catch { }
    onProgress && onProgress(i, urls.size);
  }
  return { ok, total: urls.size };
}

// ---------------- PENGENDALI ----------------
async function run(manual) {
  if (!auth.user || !sb.isConfigured()) { setState('local', 'Data tersimpan di perangkat ini saja.'); return; }
  if (!navigator.onLine) { await refreshPending(); setState('offline', `Offline. ${pendingCount} perubahan menunggu dikirim.`); if (manual) toast('Sedang offline. Data aman tersimpan di perangkat dan akan dikirim saat online.', 'warn'); return; }
  await refreshPending();
  setState('sync', 'Menyinkronkan…');
  try {
    const s = await sb.getValidSession();
    if (!s) { setState('error', 'Sesi login berakhir. Silakan keluar lalu masuk lagi.'); if (manual) toast('Sesi login berakhir. Silakan masuk lagi.', 'error'); return; }
    const sent = await push();
    const got = await pull();
    await meta.set('lastSync', new Date().toISOString());
    await refreshPending();
    setState(pendingCount ? 'error' : 'online', pendingCount ? `${pendingCount} perubahan belum terkirim.` : `Tersinkron ${formatTanggal(new Date().toISOString())}`);
    if (got) emit('remote-change', { got });
    if (manual) toast(`Sinkron selesai ✓ (${sent} dikirim, ${got} diterima)`, 'success');
    if (got) cacheAllMedia().catch(() => { });
  } catch (e) {
    await refreshPending();
    if (e.status === 0 || !navigator.onLine) setState('offline', `Server tidak terjangkau. ${pendingCount} perubahan menunggu.`);
    else if (e.status === 401 || e.status === 403) setState('error', 'Akses ditolak server. Coba keluar lalu masuk lagi.');
    else setState('error', 'Sinkron gagal: ' + e.message);
    if (manual) toast(detail, 'error', 5000);
  }
}

export const sync = {
  status() {
    const labels = {
      local: 'Lokal', offline: pendingCount ? `Offline · ${pendingCount}` : 'Offline',
      sync: 'Menyinkronkan…', online: 'Online', error: pendingCount ? `Tertunda · ${pendingCount}` : 'Gagal sinkron',
    };
    return { state, label: labels[state], detail, pending: pendingCount };
  },
  syncNow(manual = false) {
    if (running) return running;
    running = run(manual).finally(() => { running = null; });
    return running;
  },
  start() {
    if (!started) {
      started = true;
      window.addEventListener('online', () => this.syncNow());
      window.addEventListener('offline', async () => { await refreshPending(); setState(auth.user ? 'offline' : 'local', 'Offline'); });
      bus.addEventListener('queue', () => {
        clearTimeout(debounceT);
        debounceT = setTimeout(async () => { await refreshPending(); if (auth.user && navigator.onLine) this.syncNow(); else emit('sync-status', {}); }, 2500);
      });
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.syncNow(); });
      timer = setInterval(() => this.syncNow(), 90 * 1000);
    }
    return this.syncNow();
  },
  _debug: () => ({ state, detail, pendingCount }),
};
