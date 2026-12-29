// ============================================================================
// STAY HERE: locks a background worker in
// Workers open photos and PDFs that strangers made, with large libraries that could have a
// flaw. The page's content security policy does not reach into them: browsers take a worker's
// policy from the web server, and neither GitHub Pages nor the phone apps can send one. So
// before anything else runs, this takes away what a worker needs to send something out, to
// run text as code, or to change the app's saved files.
//
// Our own workers import this file first. The build puts it in front of the others (textReader
// in vite.config.ts). On the website the offline worker adds a real policy as a second lock.
// ============================================================================
(() => {
  // --- Only this site. Compared as text, because iPhones give the app's own address no origin.
  const { protocol, host, href } = self.location;
  const home = `${protocol}//${host}/`;
  const check = (address) => {
    const full = new URL(address, href).href;
    if (!full.startsWith(home) && !/^(data|blob):/.test(full)) throw new TypeError('Blocked: another site');
    return address;
  };
  const { fetch, importScripts } = self;
  const { open } = XMLHttpRequest.prototype;
  // A redirect could still lead elsewhere, and none of our files has one.
  const lockedFetch = async (request, options) => fetch(check(request instanceof Request ? request.url : request), { ...options, redirect: 'error' });
  const locked = {
    fetch: lockedFetch,
    ...(importScripts && { importScripts: (...addresses) => importScripts.apply(self, addresses.map(check)) }),
  };
  const lock = (object, name, value) => Object.defineProperty(object, name, { value, writable: false, configurable: false });
  for (const [name, value] of Object.entries(locked)) lock(self, name, value);
  lock(XMLHttpRequest.prototype, 'open', function (method, address, ...rest) {
    return open.call(this, method, check(address), ...rest);
  });

  // --- Nothing here uses these: other ways out, further workers, and the app's stored files
  for (const name of ['WebSocket', 'WebSocketStream', 'EventSource', 'WebTransport', 'Worker', 'SharedWorker', 'BroadcastChannel', 'caches', 'indexedDB']) if (name in self) lock(self, name, undefined);

  // --- Text never becomes code, also not through the constructor of some function
  const refuse = function () {
    throw new EvalError('Blocked: text as code');
  };
  lock(self, 'eval', refuse);
  // Writable, because libraries set a "constructor" on functions of their own, which a fixed one
  // here would forbid. The real one is gone either way.
  for (const kind of [function () {}, async function () {}, function* () {}, async function* () {}]) Object.defineProperty(Object.getPrototypeOf(kind), 'constructor', { value: refuse, writable: true, configurable: false });
  refuse.prototype = Function.prototype; // so "x instanceof Function" still works
  lock(self, 'Function', refuse);
})();
