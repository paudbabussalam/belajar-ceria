// Lapisan data aplikasi: semua operasi simpan/hapus melewati sini.
// Tulis ke IndexedDB -> catat di antrean sinkronisasi -> beri tahu UI.
import { idb, meta, TABLES } from './db.js';
import { uuid, nowISO } from './util.js';

export const bus = new EventTarget();
export const emit = (type, detail) => bus.dispatchEvent(new CustomEvent(type, { detail }));

let teacherId = 'local';
export const setTeacherId = id => { teacherId = id || 'local'; };
export const getTeacherId = () => teacherId;

/** Field berawalan "_" hanya disimpan lokal dan tidak dikirim ke server. */
export function toServerRow(row) {
  const out = {};
  for (const [k, v] of Object.entries(row)) if (!k.startsWith('_')) out[k] = v;
  return out;
}

async function enqueue(table, id) {
  await idb.put('queue', { key: `${table}:${id}`, table, id, at: nowISO() });
  emit('queue');
}

export async function save(table, data) {
  if (!TABLES.includes(table)) throw new Error('Tabel tidak dikenal: ' + table);
  const existing = data.id ? await idb.get(table, data.id) : null;
  // updated_at selalu lebih baru dari versi yang sudah diketahui perangkat ini,
  // walau jam perangkat terlambat (penting untuk aturan last-write-wins di server).
  let ts = nowISO();
  if (existing && existing.updated_at && ts <= existing.updated_at) ts = new Date(Date.parse(existing.updated_at) + 1).toISOString();
  const row = {
    ...(existing || {}),
    ...data,
    id: data.id || uuid(),
    teacher_id: (existing && existing.teacher_id) || teacherId,
    updated_at: ts,
  };
  if (!('deleted_at' in row)) row.deleted_at = null;
  await idb.put(table, row);
  await enqueue(table, row.id);
  emit('change', { table, id: row.id });
  return row;
}

export async function saveMany(table, list) {
  const out = [];
  for (const d of list) out.push(await save(table, d));
  return out;
}

/** Soft delete (agar penghapusan ikut tersinkron ke perangkat lain). */
export async function remove(table, id) {
  const row = await idb.get(table, id);
  if (!row || row.deleted_at) return;
  await save(table, { id, deleted_at: nowISO() });
  // hapus berantai di sisi lokal
  if (table === 'classes') for (const s of await list('students', s => s.class_id === id)) await remove('students', s.id);
  if (table === 'question_sets') for (const it of await list('question_set_items', i => i.set_id === id)) await remove('question_set_items', it.id);
  if (table === 'questions') for (const it of await list('question_set_items', i => i.question_id === id)) await remove('question_set_items', it.id);
  if (table === 'game_sessions') for (const a of await list('answers', a => a.session_id === id)) await remove('answers', a.id);
}

/** Ambil semua baris yang tidak terhapus, opsional disaring. */
export async function list(table, filter) {
  const rows = (await idb.all(table)).filter(r => !r.deleted_at);
  return filter ? rows.filter(filter) : rows;
}
export async function get(table, id) {
  const r = await idb.get(table, id);
  return r && !r.deleted_at ? r : null;
}

// ---------------- Media (gambar/audio) disimpan sebagai Blob lokal ----------------
export async function saveMedia(blob) {
  const id = uuid();
  await idb.put('media', { id, blob, type: blob.type, remote_url: null, created_at: nowISO() });
  emit('queue');
  return id;
}
export const getMedia = id => idb.get('media', id);

const urlCache = new Map();
/** Kembalikan URL yang bisa dipakai di <img>/<audio>: blob lokal dulu, lalu URL server. */
export async function mediaSrc(localId, remoteUrl) {
  if (localId) {
    if (urlCache.has(localId)) return urlCache.get(localId);
    const m = await idb.get('media', localId);
    if (m && m.blob) { const u = URL.createObjectURL(m.blob); urlCache.set(localId, u); return u; }
    if (m && m.remote_url) return m.remote_url;
  }
  return remoteUrl || null;
}

// ---------------- Pengaturan ----------------
const DEFAULT_SETTINGS = {
  volMusic: 0.35, volSfx: 0.9, muted: false, musicOn: true, tts: true,
  ttsRate: 0.9, retry: 1, timer: 0, noRepeat: true, mode: 'keduanya',
  customMusic: null,
};
export async function getSettings() { return { ...DEFAULT_SETTINGS, ...(await meta.get('settings', {})) }; }
export async function setSettings(patch) {
  const s = { ...(await getSettings()), ...patch };
  await meta.set('settings', s);
  emit('settings', s);
  return s;
}

/** Saat guru pertama kali login, data yang dibuat dalam mode lokal dipindah ke akunnya. */
export async function adoptLocalData(newTeacherId) {
  let n = 0;
  const at = nowISO();
  for (const t of TABLES) {
    const rows = (await idb.all(t)).filter(r => r.teacher_id === 'local');
    if (!rows.length) continue;
    for (const r of rows) { r.teacher_id = newTeacherId; r.updated_at = at; }
    await idb.putMany(t, rows);
    await idb.putMany('queue', rows.map(r => ({ key: `${t}:${r.id}`, table: t, id: r.id, at })));
    n += rows.length;
  }
  if (n) emit('queue');
  return n;
}
