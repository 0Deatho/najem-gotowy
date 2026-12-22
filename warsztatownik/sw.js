// Po każdej zmianie plików podnieś numer, żeby telefon pobrał nową wersję.
const CACHE = 'warsztatownik-1';
const FILES = ['./', 'index.html', 'styl.css', 'dane.js', 'app.js', 'manifest.json', 'lib/pdf.js', 'lib/pdf.worker.js',
  'font/b-latin-500.woff2', 'font/b-latin-700.woff2', 'font/b-latin-ext-500.woff2', 'font/b-latin-ext-700.woff2',
  'font/bsc-latin-700.woff2', 'font/bsc-latin-ext-700.woff2', 'ikony/180.png', 'ikony/192.png', 'ikony/512.png'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('warsztatownik-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
