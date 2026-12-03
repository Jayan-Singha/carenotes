// Service worker: keeps the app working with no signal (e.g. on a sleepover shift).
// Bump VERSION when any app file changes so phones pick up the new copy.

const VERSION = 'carenotes-v0.1.0';
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './src/styles.css',
  './src/app.js',
  './src/db.js',
  './src/recorder.js',
  './src/demo.js',
  './src/lib/naming.js',
  './src/lib/wav.js',
  './src/lib/csv.js',
  './src/lib/checklist.js',
  './src/lib/checks.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// App files: cache first, then network. Other requests go straight to the network.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(
      (hit) => hit ?? fetch(event.request).catch(() => caches.match('./index.html')),
    ),
  );
});
