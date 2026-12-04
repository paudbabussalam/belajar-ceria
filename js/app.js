// Titik masuk aplikasi: router, kerangka tampilan, status online/offline.
import { h, $, toast } from './util.js';
import { openDB } from './db.js';
import { auth } from './auth.js';
import { bus } from './store.js';
import { sync } from './sync.js';
import { audio } from './audio.js';

const NAV = [
  ['#/', '🏠 Beranda'],
  ['#/kelas', '🏫 Kelas & Murid'],
  ['#/soal', '📚 Bank Soal'],
  ['#/paket', '🎁 Paket Soal'],
  ['#/main', '🎮 Main'],
  ['#/laporan', '📊 Laporan'],
  ['#/pengaturan', '⚙️ Pengaturan'],
];

// rute -> modul halaman (dimuat saat dibutuhkan)
const ROUTES = [
  [/^\/$/, 'dashboard'],
  [/^\/kelas$/, 'classes'],
  [/^\/kelas\/([\w-]+)$/, 'students'],
  [/^\/soal$/, 'questions'],
  [/^\/paket$/, 'sets'],
  [/^\/main$/, 'play'],
  [/^\/laporan$/, 'reports'],
  [/^\/pengaturan$/, 'settings'],
];

let cleanup = null;
let renderToken = 0;
let onFullscreenPage = false;

function parseHash() {
  const raw = (location.hash || '#/').slice(1);
  const [path, qs] = raw.split('?');
  return { path: path || '/', query: new URLSearchParams(qs || '') };
}

async function route() {
  const token = ++renderToken;
  // dialog yang masih terbuka (mis. guru menekan tombol Kembali) ditutup saat pindah halaman
  document.querySelectorAll('.modal-overlay').forEach(o => o.remove());
  if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.error(e); } }
  cleanup = null;
  const app = $('#app');

  if (!auth.isLoggedIn()) {
    const m = await import('./pages/login.js');
    if (token !== renderToken) return;
    app.replaceChildren(); m.render(app); return;
  }
  if (!auth.isUnlocked()) {
    const m = await import('./pages/login.js');
    if (token !== renderToken) return;
    app.replaceChildren(); m.renderPinLock(app, () => route()); return;
  }

  const { path, query } = parseHash();
  let page = null, params = [];
  for (const [re, name] of ROUTES) {
    const m = path.match(re);
    if (m) { page = name; params = m.slice(1); break; }
  }
  if (!page) { location.hash = '#/'; return; }

  let mod;
  try { mod = await import(`./pages/${page}.js`); }
  catch (e) { console.error(e); toast('Halaman gagal dimuat', 'error'); return; }
  if (token !== renderToken) return;

  onFullscreenPage = !!mod.fullscreen;
  if (mod.fullscreen) {
    app.replaceChildren();
    cleanup = await mod.render(app, params, query);
    return;
  }
  let main = $('#view');
  if (!main) { app.replaceChildren(renderShell()); main = $('#view'); }
  updateNav(path);
  main.replaceChildren();
  window.scrollTo(0, 0);
  try { cleanup = await mod.render(main, params, query); }
  catch (e) { console.error(e); main.replaceChildren(h('div', { class: 'card empty' }, h('div', { class: 'big' }, '😵'), h('p', 'Terjadi kesalahan: ' + e.message))); }
}

function renderShell() {
  return h('div', { class: 'shell' },
    h('header', { class: 'topbar' },
      h('a', { class: 'brand', href: '#/' }, h('span', { class: 'brand-logo' }, '🦉'), 'Ceria Belajar'),
      h('nav', { class: 'nav', 'aria-label': 'Menu utama' }, NAV.map(([href, label]) => h('a', { href }, label))),
      h('button', { class: 'status-pill', id: 'status-pill', title: 'Status sinkronisasi', onclick: () => sync.syncNow(true) },
        h('span', { class: 'dot' }), h('span', { class: 'label' }, '…'))),
    h('main', { class: 'main', id: 'view' }));
}

function updateNav(path) {
  document.querySelectorAll('.nav a').forEach(a => {
    const p = a.getAttribute('href').slice(1);
    a.classList.toggle('active', p === '/' ? path === '/' : path.startsWith(p));
  });
  updateStatus();
}

export function updateStatus() {
  const pill = $('#status-pill');
  if (!pill) return;
  const st = sync.status();
  pill.className = 'status-pill status-' + st.state;
  pill.querySelector('.label').textContent = st.label;
  pill.title = st.detail || '';
}

async function boot() {
  try { await openDB(); }
  catch (e) {
    $('#app').replaceChildren(h('div', { class: 'boot' }, h('p', 'Browser ini tidak mendukung penyimpanan offline (IndexedDB). Coba Chrome/Edge terbaru, dan jangan gunakan mode penyamaran.')));
    return;
  }
  auth.init();
  audio.attachUnlock();
  window.__ceria = { audio, sync }; // untuk diagnosa/pengujian
  window.addEventListener('hashchange', route);
  bus.addEventListener('auth', () => {
    $('#app').replaceChildren();
    if (auth.isLoggedIn() && location.hash && location.hash !== '#/') location.hash = '#/'; // memicu route()
    else route();
    sync.start();
  });
  bus.addEventListener('sync-status', updateStatus);
  // data baru dari perangkat lain → segarkan halaman guru (bukan saat anak sedang bermain / dialog terbuka)
  bus.addEventListener('remote-change', () => {
    if (!onFullscreenPage && !document.querySelector('.modal-overlay') && auth.isLoggedIn()) route();
  });
  bus.addEventListener('queue', updateStatus);
  await route();
  sync.start();
  registerSW();
}

function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  // Saat versi baru aplikasi aktif, muat ulang sekali agar guru langsung memakai versi terbaru
  // (tidak dilakukan saat anak sedang bermain, supaya permainan tidak terputus).
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    if (onFullscreenPage) { toast('Versi baru siap. Akan dipakai setelah permainan selesai & aplikasi dibuka ulang.', 'info', 5000); return; }
    reloading = true;
    location.reload();
  });
  navigator.serviceWorker.register('./sw.js').then(reg => {
    reg.update().catch(() => { }); // selalu cek versi baru saat aplikasi dibuka
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw && nw.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          toast('Memperbarui aplikasi…', 'info', 3000);
        }
      });
    });
  }).catch(e => console.warn('SW gagal didaftarkan', e));
}

boot();
