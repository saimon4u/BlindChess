/* Blindfold — service worker: cache-first app shell so the trainer works offline.
   Bump CACHE (e.g. blindfold-v2) whenever the app shell files change, so returning
   visitors pick up the new HTML, CSS, JS and assets on their next load. */
const CACHE = 'blindfold-v1';

const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'css/trainer.css',
  'js/chess.js',
  'js/store.js',
  'js/app.js',
  'js/trainer.js',
  'assets/favicon.svg',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon-maskable-512.png',
  'assets/fonts/dm-sans-latin.woff2',
  'assets/fonts/fraunces-latin.woff2',
  'assets/pieces/wK.svg', 'assets/pieces/wQ.svg', 'assets/pieces/wR.svg',
  'assets/pieces/wB.svg', 'assets/pieces/wN.svg', 'assets/pieces/wP.svg',
  'assets/pieces/bK.svg', 'assets/pieces/bQ.svg', 'assets/pieces/bR.svg',
  'assets/pieces/bB.svg', 'assets/pieces/bN.svg', 'assets/pieces/bP.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(cached => {
      if (cached) return cached;
      return fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy));
        }
        return res;
      }).catch(() => {
        if (req.mode === 'navigate') return caches.match('index.html');
        return Response.error();
      });
    })
  );
});
