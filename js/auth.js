// Status login guru: akun Supabase, mode lokal (tanpa akun), dan PIN.
import * as sb from './supabase.js';
import { meta, wipeAll } from './db.js';
import { setTeacherId, adoptLocalData, emit } from './store.js';
import { sha256, uuid } from './util.js';

const LS_LOCAL = 'ceria.localMode';
const LS_PIN = 'ceria.pin';
const LS_LAST_USER = 'ceria.lastUser';
const SS_UNLOCK = 'ceria.unlocked';

export const auth = {
  user: null,          // {id, email, meta} atau null
  localMode: false,

  /** Dipanggil saat aplikasi dibuka. */
  init() {
    const s = sb.loadSession();
    if (s && s.user && sb.isConfigured()) {
      this.user = s.user; this.localMode = false;
      setTeacherId(s.user.id);
    } else if (localStorage.getItem(LS_LOCAL) === '1') {
      this.user = null; this.localMode = true;
      setTeacherId('local');
    }
    return this.isLoggedIn();
  },
  isLoggedIn() { return !!this.user || this.localMode; },
  displayName() {
    if (this.user) return this.user.meta?.nama_guru || this.user.email;
    return 'Guru (mode lokal)';
  },

  async login(email, password) {
    const s = await sb.signIn(email, password);
    await this._afterLogin(s.user);
  },
  async register(email, password, nama_guru, nama_sekolah) {
    const r = await sb.signUp(email, password, { nama_guru, nama_sekolah });
    if (r.session) await this._afterLogin(r.session.user);
    return r;
  },
  async _afterLogin(user) {
    const last = localStorage.getItem(LS_LAST_USER);
    // Jika perangkat sebelumnya dipakai akun lain, bersihkan data lokal akun lama.
    if (last && last !== user.id) await wipeAll();
    localStorage.setItem(LS_LAST_USER, user.id);
    this.user = user; this.localMode = false;
    setTeacherId(user.id);
    const moved = await adoptLocalData(user.id); // data dari mode lokal ikut dipindah ke akun
    localStorage.removeItem(LS_LOCAL);
    sessionStorage.setItem(SS_UNLOCK, '1');
    emit('auth', { user, moved });
  },
  useLocalMode() {
    localStorage.setItem(LS_LOCAL, '1');
    this.user = null; this.localMode = true;
    setTeacherId('local');
    sessionStorage.setItem(SS_UNLOCK, '1');
    emit('auth', { user: null });
  },
  async logout() {
    await sb.signOut();
    localStorage.removeItem(LS_LOCAL);
    this.user = null; this.localMode = false;
    setTeacherId('local');
    emit('auth', { user: null });
  },

  // ---------- PIN guru (4 digit) ----------
  hasPin() { return !!localStorage.getItem(LS_PIN); },
  async setPin(pin) {
    if (!pin) { localStorage.removeItem(LS_PIN); return; }
    const salt = uuid();
    localStorage.setItem(LS_PIN, JSON.stringify({ salt, hash: await sha256(salt + pin) }));
  },
  async checkPin(pin) {
    try {
      const { salt, hash } = JSON.parse(localStorage.getItem(LS_PIN));
      return (await sha256(salt + pin)) === hash;
    } catch { return true; }
  },
  isUnlocked() { return !this.hasPin() || sessionStorage.getItem(SS_UNLOCK) === '1'; },
  unlock() { sessionStorage.setItem(SS_UNLOCK, '1'); },
  lock() { sessionStorage.removeItem(SS_UNLOCK); },
};

export async function getProfile() {
  return meta.get('profile', null);
}
