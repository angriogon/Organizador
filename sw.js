'use strict';

/* Al publicar una versión nueva, cambia VERSION aquí, en core.js y en index.html.
   `npm test` comprueba que las tres coinciden y que existe cada archivo de la lista. */
const VERSION = '7.2.0';
const CACHE_NAME = `opi-v${VERSION}-shell`;
const APP_SHELL = [
  './', './index.html',
  ...['styles.css', 'flow.css', 'home.css', 'desktop.css', 'config.js', 'core.js', 'platform.js', 'model.js', 'privacy.js', 'parser.js', 'sync-core.js', 'sync.js', 'flow-ui.js', 'home.js', 'app.js', 'manifest.webmanifest',
    'vendor/firebase-app-compat.js', 'vendor/firebase-auth-compat.js', 'vendor/firebase-firestore-compat.js'].map(file => `./${file}?v=${VERSION}`),
  './favicon-v313.ico', './icons/favicon-32-v313.png', './icons/favicon-64-v313.png', './icons/icon-192-v313.png', './icons/icon-512-v313.png',
  './icons/icon-192-maskable-v313.png', './icons/icon-512-maskable-v313.png', './icons/apple-touch-icon-v313.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL.map(url => new Request(url, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith('opi-') && key !== CACHE_NAME).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

/* La página se pide siempre a la red para que las actualizaciones lleguen; sin conexión, o si
   el servidor devuelve un error, se usa la copia. El resto lleva versión en la URL: caché primero. */
async function handlePage(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request, { cache: 'no-store' });
    if (response.ok) { await cache.put('./index.html', response.clone()); return response; }
    return (await cache.match('./index.html')) || response;
  } catch (error) {
    const cached = await cache.match('./index.html');
    if (cached) return cached;
    throw error;
  }
}
async function handleAsset(request) {
  const cache = await caches.open(CACHE_NAME), cached = await cache.match(request);
  if (cached) return cached;
  return fetch(request);
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(request.mode === 'navigate' ? handlePage(request) : handleAsset(request));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then(list => list.length ? list[0].focus() : self.clients.openWindow('./')));
});
