// Offline-first service worker. Bump VERSION whenever any cached file changes.
// Other apps on this origin delete every cache but their own when they update,
// so a page load re-adds anything of ours that went missing.
importScripts('./version.js');
const PREFIX = 'lpz-';
const VERSION = PREFIX + 'v' + self.APP_VERSION;
const RUNTIME = PREFIX + 'runtime-v1'; // MediaPipe runtime + model
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './version.js',
  './css/app.css',
  './js/app.js',
  './js/recon.js',
  './js/mask.js',
  './js/paint.js',
  './js/capture.js',
  './js/segment.js',
  './js/viewer.js',
  './js/db.js',
  './js/box.js',
  './js/gif.js',
  './js/motion.js',
  './js/craft.js',
  './vendor/vendor.js',
  './vendor/extra.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './fonts/dotgothic16/font.css',
];
const RUNTIME_HOSTS = ['cdn.jsdelivr.net', 'storage.googleapis.com'];

async function precache() {
  const c = await caches.open(VERSION);
  const have = await c.keys();
  if (have.length >= ASSETS.length) return;
  await c.addAll(ASSETS);
}

self.addEventListener('install', (e) => {
  e.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== VERSION && k !== RUNTIME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === location.origin) {
    if (req.mode === 'navigate') e.waitUntil(precache().catch(() => {}));
    e.respondWith(
      caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))),
    );
    return;
  }

  if (RUNTIME_HOSTS.includes(url.hostname)) {
    e.respondWith((async () => {
      const c = await caches.open(RUNTIME);
      const hit = await c.match(req);
      // an opaque copy cannot answer a CORS request
      if (hit && !(hit.type === 'opaque' && req.mode === 'cors')) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone()).catch(() => {});
      return res;
    })());
  }
});
