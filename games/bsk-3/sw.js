const CACHE_NAME = 'bsk3-v2';
const CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './main.js',
  './audio.js',
  './textures.js',
  './bus.js',
  './world.js',
  './traffic.js',
  './icon.svg',
  './manifest.webmanifest',
  './vendor/three.module.min.js',
  './vendor/GLTFLoader.js',
  './vendor/utils/BufferGeometryUtils.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('bsk3-') && k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      }).catch(() => cached);
    })
  );
});
