// Penyimpanan lokal (IndexedDB). Semua data dibaca/ditulis di sini dulu (offline-first).

export const TABLES = [
  // urutan = urutan ketergantungan (induk dulu) untuk sinkronisasi
  'classes', 'students', 'categories', 'questions',
  'question_sets', 'question_set_items', 'game_sessions', 'answers'
];
const DB_NAME = 'ceria-belajar';
const DB_VERSION = 1;
let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const t of TABLES) if (!db.objectStoreNames.contains(t)) db.createObjectStore(t, { keyPath: 'id' });
      if (!db.objectStoreNames.contains('queue')) db.createObjectStore('queue', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('media')) db.createObjectStore('media', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'k' });
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); location.reload(); };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => console.warn('IndexedDB terblokir oleh tab lain');
  });
  return dbPromise;
}

function tx(store, mode, fn) {
  return openDB().then(db => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    let result;
    const s = Array.isArray(store) ? store.map(n => t.objectStore(n)) : t.objectStore(store);
    Promise.resolve(fn(s, t)).then(r => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Transaksi dibatalkan'));
  }));
}
const reqP = req => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

export const idb = {
  get: (store, key) => tx(store, 'readonly', s => reqP(s.get(key))),
  all: (store) => tx(store, 'readonly', s => reqP(s.getAll())),
  put: (store, value) => tx(store, 'readwrite', s => { s.put(value); return value; }),
  putMany: (store, values) => tx(store, 'readwrite', s => { for (const v of values) s.put(v); return values.length; }),
  del: (store, key) => tx(store, 'readwrite', s => { s.delete(key); }),
  clear: (store) => tx(store, 'readwrite', s => { s.clear(); }),
  count: (store) => tx(store, 'readonly', s => reqP(s.count())),
};

export const meta = {
  async get(k, def = null) { const r = await idb.get('meta', k); return r ? r.v : def; },
  set(k, v) { return idb.put('meta', { k, v }); },
  del(k) { return idb.del('meta', k); },
};

/** Hapus seluruh data lokal (dipakai saat ganti akun). */
export async function wipeAll() {
  for (const s of [...TABLES, 'queue', 'media', 'meta']) await idb.clear(s);
}
