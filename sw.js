// Network first, so a new version shows up on the next online load.
// The saved copy is used when the network or the server fails.
const CACHE = 'gridly-v1';
const START = ['./', 'styles.css', 'manifest.webmanifest', 'src/app.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];

// Saves the start files and every module they import, so new games need no entry here.
async function precache() {
  const cache = await caches.open(CACHE);
  const queue = START.map((path) => new URL(path, self.location).href);
  const seen = new Set(queue);
  for (const url of queue) { // the queue grows while we walk it
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`${response.status} for ${url}`);
    await cache.put(url, response.clone());
    if (!url.endsWith('.js')) continue;
    for (const [, path] of (await response.text()).matchAll(/^\s*(?:import|export)\b[^'"]*?['"](\.[^'"]+)['"]/gm)) {
      const next = new URL(path, url).href;
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Other sites can share this origin (github.io), so only remove our own old caches.
    for (const name of await caches.keys()) {
      if (name.startsWith('gridly-') && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request, { cache: 'no-cache' });
      if (response.ok) await cache.put(request, response.clone()).catch(() => {});
      if (response.status < 500) return response;
      return (await cache.match(request, { ignoreSearch: true })) ?? response;
    } catch (error) {
      const saved = await cache.match(request, { ignoreSearch: true });
      if (saved) return saved;
      throw error;
    }
  })());
});
