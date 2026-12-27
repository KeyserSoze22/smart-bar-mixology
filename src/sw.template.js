// ============================================================================
// OFFLINE WORKER (template; the build fills in the version and file list)
//
// Install:  download every file of this version into its own cache.
// Activate: delete all other caches, including those of the pre-v5 app.
// Fetch:    pages come from the network first so updates arrive promptly;
//           everything else has a hashed name, so the cache is always right.
//
// Smart Bar Zero lives inside this site's folder and shares its cache storage, so
// each edition has its own prefix and leaves the other's cache and pages alone.
// ============================================================================
const PREFIX = '__PREFIX__';
const CACHE = `${PREFIX}-${'__VERSION__'}`;
const OTHER_EDITION = new URL('./zero/', self.location.href).href;
const FILES = ['__FILES__'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin || request.url.startsWith(OTHER_EDITION)) return;

  if (request.mode === 'navigate') {
    // ignoreSearch lets a link with extra parameters still open offline.
    event.respondWith(fetch(request).catch(async () => (await caches.match(request, { ignoreSearch: true, ignoreVary: true })) ?? caches.match('./', { ignoreVary: true })));
    return;
  }
  // ignoreVary: some hosts send "Vary: Origin", which would make the cache miss its own files.
  event.respondWith(caches.match(request, { ignoreVary: true }).then((hit) => hit ?? fetch(request)));
});
