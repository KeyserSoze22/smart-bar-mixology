// ============================================================================
// OFFLINE WORKER (template; the build fills in the version and file list)
//
// Install:  download every file of this version into its own cache.
// Activate: delete all other caches, including those of the pre-v5 app.
// Fetch:    pages come from the network first so updates arrive promptly;
//           everything else has a hashed name, so the cache is always right.
//
// The files that read menu photos are about 4 MB and those for bottles 17 MB, so they are
// not downloaded with the app. The first use keeps them in a cache of their own, which survives updates until
// the reader itself changes.
//
// Cosmic Zero lives inside this site's folder and shares its cache storage, so
// each edition has its own prefix and leaves the other's cache and pages alone.
// ============================================================================
const PREFIX = '__PREFIX__';
const CACHE = `${PREFIX}-${'__VERSION__'}`;
const READER = '__READER__';
const READER_CACHE = `${PREFIX}-${READER}`;
const OTHER_EDITION = new URL('./zero/', self.location.href).href;
const FILES = ['__FILES__'];
// The page's own policy does not reach into workers, so theirs is added here. They load files
// from this site and run WebAssembly, and nothing else. See also src/lib/stayHere.js.
const WORKER_POLICY = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'";
function guarded(answer, request) {
  if (request.destination !== 'worker' || !answer.ok) return answer;
  const headers = new Headers(answer.headers);
  headers.set('Content-Security-Policy', WORKER_POLICY);
  return new Response(answer.body, { status: answer.status, statusText: answer.statusText, headers });
}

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
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE && key !== READER_CACHE).map((key) => caches.delete(key))))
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
  if (request.url.includes(`/${READER}`)) {
    event.respondWith(
      caches.open(READER_CACHE).then(async (cache) => {
        const hit = await cache.match(request, { ignoreVary: true });
        if (hit) return guarded(hit, request);
        const answer = await fetch(request);
        if (answer.ok) event.waitUntil(cache.put(request, answer.clone()));
        return guarded(answer, request);
      }),
    );
    return;
  }
  // ignoreVary: some hosts send "Vary: Origin", which would make the cache miss its own files.
  event.respondWith(caches.match(request, { ignoreVary: true }).then((hit) => hit ?? fetch(request)).then((answer) => guarded(answer, request)));
});
