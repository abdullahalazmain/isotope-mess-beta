// Isotope Mess v4 — Service Worker
const CACHE_NAME = 'isotope-mess-v5.6';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/css/fonts.css',
  '/css/tokens.css',
  '/css/app.css',
  '/fonts/jakarta-latin-400.woff2',
  '/fonts/jakarta-latin-500.woff2',
  '/fonts/jakarta-latin-600.woff2',
  '/fonts/jakarta-latin-700.woff2',
  '/fonts/hindsiliguri-bengali-400.woff2',
  '/fonts/hindsiliguri-bengali-500.woff2',
  '/fonts/hindsiliguri-bengali-600.woff2',
  '/fonts/hindsiliguri-bengali-700.woff2',
  '/js/config.js',
  '/js/security.js',
  '/js/store.js',
  '/js/db.js',
  '/js/features.js',
  '/js/ui.js',
  '/js/app.js',
  '/assets/favicon-16.svg',
  '/assets/isotope-mark.svg',
  '/assets/isotope-mark-reverse.svg',
  '/assets/icon-192.png',
  '/assets/icon-512.png',
  '/assets/icon-maskable-512.png',
  '/assets/icon-monochrome-512.png',
  '/assets/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (!request || request.method !== 'GET') return;
  try {
    const url = new URL(request.url);
    if (!['http:', 'https:'].includes(url.protocol)) return;
    if (url.hostname.includes('firebase') || url.hostname.includes('gstatic.com') || url.hostname.includes('googleapis.com')) return;

    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy).catch(() => {}));
          }
          return res;
        })
        .catch(() => caches.match(request).then((c) => c || (request.headers.get('accept')?.includes('text/html') ? caches.match('/index.html') : undefined)))
    );
  } catch (_) {}
});
