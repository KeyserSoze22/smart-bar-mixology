// ============================================================================
// UPDATE CHECK, OLD VERSION (runs inside a copy of the phone app on the build server, never
// shipped). Answers the app's requests to its website from next/, and writes on the screen
// when the app says that a new version is ready.
// ============================================================================
const SITE = 'https://keysersoze22.github.io/smart-bar-mixology/';
const realFetch = window.fetch;
window.fetch = (address, options) => (typeof address === 'string' && address.startsWith(SITE) ? realFetch(`./next/${address.slice(SITE.length)}`) : realFetch(address, options));

const timer = setInterval(() => {
  if (!document.querySelector('.toast')?.textContent.includes('opens next time')) return;
  clearInterval(timer);
  document.querySelector('h1').textContent = 'Update is ready';
}, 200);
