// Service Worker: membuat aplikasi tetap terbuka & berjalan tanpa internet.
// Naikkan VERSION setiap kali merilis perubahan agar cache diperbarui.
const VERSION = 'v1.1.0';
const SHELL_CACHE = 'ceria-shell-' + VERSION;
const MEDIA_CACHE = 'ceria-media-v1';

const SHELL = [
  './', 'index.html', 'config.js', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/audio.js', 'js/auth.js', 'js/confetti.js', 'js/db.js', 'js/mascot.js', 'js/qview.js',
  'js/seed.js', 'js/store.js', 'js/supabase.js', 'js/sync.js', 'js/util.js',
  'js/pages/classes.js', 'js/pages/dashboard.js', 'js/pages/login.js', 'js/pages/play.js', 'js/pages/questions.js',
  'js/pages/reports.js', 'js/pages/sets.js', 'js/pages/settings.js', 'js/pages/students.js',
  'assets/fonts/ComicRelief-Regular.ttf', 'assets/fonts/ComicRelief-Bold.ttf',
  'assets/bank-soal-paud.json', 'assets/template-import-murid.xlsx', 'js/xlsx.js',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/icon-maskable-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // cache: 'reload' → selalu ambil versi terbaru dari server, bukan dari cache HTTP browser
    await cache.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('ceria-shell-') && key !== SHELL_CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Gambar & audio soal dari Supabase Storage (publik): ambil dari cache dulu
  if (url.pathname.includes('/storage/v1/object/public/')) {
    event.respondWith(cacheFirst(req, MEDIA_CACHE));
    return;
  }
  // API Supabase (data & login) tidak pernah di-cache
  if (url.origin !== self.location.origin) return;

  // config.js: utamakan jaringan (agar kunci baru langsung terpakai), cadangan dari cache
  if (url.pathname.endsWith('/config.js')) { event.respondWith(networkFirst(req)); return; }

  // Navigasi halaman → selalu index.html (aplikasi satu halaman)
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      const cached = await cache.match('index.html');
      const network = fetch(req).then(res => { if (res.ok) cache.put('index.html', res.clone()); return res; }).catch(() => null);
      return cached || (await network) || new Response('Offline', { status: 503 });
    })());
    return;
  }
  // File aplikasi lain: tampilkan dari cache, perbarui diam-diam di latar
  event.respondWith(staleWhileRevalidate(req));
});

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req, { ignoreVary: true });
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
    return res;
  } catch {
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(SHELL_CACHE);
  const hit = await cache.match(req, { ignoreSearch: true });
  const network = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
  return hit || (await network) || new Response('', { status: 504, statusText: 'Offline' });
}

async function networkFirst(req) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req, { ignoreSearch: true })) || new Response('', { status: 504 });
  }
}
