// Service worker: keeps the app working with no signal (e.g. on a sleepover shift).
// Bump VERSION when the list of files changes.

const VERSION = 'carenotes-v0.7.0';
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
  './src/lib/naming.js',
  './src/lib/wav.js',
  './src/lib/csv.js',
  './src/lib/checklist.js',
  './src/lib/checks.js',
  './src/lib/trends.js',
  './src/lib/sync.js',
  './src/lib/alerts.js',
  './src/config.js',
  './src/cloud.js',
  './src/syncer.js',
  './vendor/supabase-js-2.119.2.umd.js',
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

// App files: network first, so a new version shows up on the next open.
// With no signal (or a slow one, over 3 seconds) the saved copy is used instead.
const TIMEOUT_MS = 3000;

async function networkFirst(request) {
  const cache = await caches.open(VERSION);
  try {
    const response = await Promise.race([
      fetch(request, { cache: 'no-cache' }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS)),
    ]);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const hit = await cache.match(request, { ignoreSearch: true });
    return hit ?? (request.mode === 'navigate' ? cache.match('./index.html') : Response.error());
  }
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(networkFirst(event.request));
});
