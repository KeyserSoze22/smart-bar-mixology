// ============================================================================
// UPDATE CHECK, OLD VERSION (runs inside a copy of the phone app on the build server, never
// shipped). Answers the app's requests to its website from next/, and writes on the screen
// once the app has noted that a new version is ready. It reads the note and not the message,
// because a new installation starts with the age question, which shows no messages.
// ============================================================================
const SITE = 'https://keysersoze22.github.io/smart-bar-mixology/';
const realFetch = window.fetch;
window.fetch = (address, options) => (typeof address === 'string' && address.startsWith(SITE) ? realFetch(`./next/${address.slice(SITE.length)}`) : realFetch(address, options));

const timer = setInterval(async () => {
  const title = document.querySelector('h1');
  if (!title) return;
  const { value } = await window.Capacitor.nativePromise('Preferences', 'get', { key: 'smart-bar-update' });
  if (!JSON.parse(value ?? '{}').ready) return;
  clearInterval(timer);
  title.textContent = 'Update is ready';
}, 500);
