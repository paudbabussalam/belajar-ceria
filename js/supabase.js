// Klien Supabase minimal via REST (tanpa library), cukup untuk Auth, Database & Storage.

const LS_CFG = 'ceria.supabase';
const LS_SESSION = 'ceria.session';

export function getConfig() {
  let local = {};
  try { local = JSON.parse(localStorage.getItem(LS_CFG) || '{}'); } catch { }
  const base = window.CERIA_CONFIG || {};
  const url = (local.url || base.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (local.key || base.SUPABASE_KEY || base.SUPABASE_ANON_KEY || '').trim();
  return { url, key, fromSettings: !!local.url };
}
export function setConfig(url, key) {
  if (!url) localStorage.removeItem(LS_CFG);
  else localStorage.setItem(LS_CFG, JSON.stringify({ url: url.trim().replace(/\/+$/, ''), key: key.trim() }));
}
export const isConfigured = () => { const c = getConfig(); return !!(c.url && c.key); };

export class SupabaseError extends Error {
  constructor(message, status, body) { super(message); this.status = status; this.body = body; }
}

function errorMessage(body, status) {
  const m = body && (body.error_description || body.msg || body.message || body.error);
  const map = {
    'Invalid login credentials': 'Email atau kata sandi salah.',
    'User already registered': 'Email ini sudah terdaftar. Silakan masuk.',
    'Email not confirmed': 'Email belum dikonfirmasi. Buka email Anda dan klik tautan konfirmasi.',
  };
  if (m && map[m]) return map[m];
  if (m && /Password should be at least/i.test(m)) return 'Kata sandi minimal 6 karakter.';
  return m || `Kesalahan server (${status})`;
}

async function request(path, { method = 'GET', headers = {}, body, auth = true, raw = false } = {}) {
  const { url, key } = getConfig();
  if (!url || !key) throw new SupabaseError('Supabase belum dikonfigurasi', 0);
  const h = { apikey: key, ...headers };
  if (auth) {
    // Header Authorization hanya berisi JWT login guru. Kunci publishable (sb_publishable_…)
    // bukan JWT dan akan ditolak jika dikirim di sini, jadi tanpa sesi header ini dikosongkan.
    const s = await getValidSession();
    if (s) h.Authorization = 'Bearer ' + s.access_token;
  }
  let payload = body;
  if (body !== undefined && !(body instanceof Blob) && !(body instanceof ArrayBuffer)) {
    h['Content-Type'] = h['Content-Type'] || 'application/json';
    payload = JSON.stringify(body);
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  let res;
  try {
    res = await fetch(url + path, { method, headers: h, body: payload, signal: ctrl.signal });
  } catch (e) {
    throw new SupabaseError(e.name === 'AbortError' ? 'Koneksi terlalu lama' : 'Tidak dapat terhubung ke server', 0);
  } finally { clearTimeout(timer); }
  if (raw) return res;
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) throw new SupabaseError(errorMessage(data, res.status), res.status, data);
  return data;
}

// ---------------- AUTH ----------------
export function loadSession() {
  try { return JSON.parse(localStorage.getItem(LS_SESSION) || 'null'); } catch { return null; }
}
function saveSession(data) {
  if (!data || !data.access_token) return null;
  const s = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
    user: data.user ? { id: data.user.id, email: data.user.email, meta: data.user.user_metadata || {} } : null,
  };
  localStorage.setItem(LS_SESSION, JSON.stringify(s));
  return s;
}
export function clearSession() { localStorage.removeItem(LS_SESSION); }

let refreshing = null;
/** Mengembalikan sesi yang token-nya masih berlaku; refresh jika hampir habis. */
export async function getValidSession() {
  const s = loadSession();
  if (!s) return null;
  if (s.expires_at - 60 > Date.now() / 1000) return s;
  if (!navigator.onLine) return s;
  if (!refreshing) {
    refreshing = request('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', auth: false, body: { refresh_token: s.refresh_token }
    }).then(d => saveSession({ ...d, user: d.user || { id: s.user.id, email: s.user.email, user_metadata: s.user.meta } }))
      .catch(e => {
        // Token refresh ditolak server (bukan masalah jaringan) -> sesi tidak berlaku lagi
        if (e.status === 400 || e.status === 401) { clearSession(); return null; }
        return s;
      })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

export async function signUp(email, password, meta = {}) {
  const d = await request('/auth/v1/signup', { method: 'POST', auth: false, body: { email, password, data: meta } });
  if (d && d.access_token) return { session: saveSession(d), needConfirm: false };
  return { session: null, needConfirm: true };
}
export async function signIn(email, password) {
  const d = await request('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: { email, password } });
  return saveSession(d);
}
export async function signOut() {
  try { if (navigator.onLine && loadSession()) await request('/auth/v1/logout', { method: 'POST' }); } catch { }
  clearSession();
}

// ---------------- DATABASE (PostgREST) ----------------
export function select(table, query = '') {
  return request(`/rest/v1/${table}${query ? '?' + query : ''}`);
}
/** Upsert banyak baris sekaligus (insert atau update jika id sudah ada). */
export function upsert(table, rows) {
  return request(`/rest/v1/${table}?on_conflict=id`, {
    method: 'POST', body: rows,
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }
  });
}

// ---------------- STORAGE ----------------
export const BUCKET = 'question-media';
export async function uploadFile(path, blob) {
  const { url } = getConfig();
  await request(`/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST', body: blob,
    headers: { 'Content-Type': blob.type || 'application/octet-stream', 'x-upsert': 'true', 'cache-control': '31536000' }
  });
  return `${url}/storage/v1/object/public/${BUCKET}/${path}`;
}

/** Cek cepat apakah server Supabase bisa dihubungi. */
export async function ping() {
  try {
    const res = await request('/auth/v1/health', { auth: false, raw: true });
    return res.ok;
  } catch { return false; }
}
