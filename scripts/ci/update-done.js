// ============================================================================
// UPDATE CHECK, NEW VERSION (never shipped). Counts its starts in the phone's storage and
// writes the number on the screen. "Start 2" proves that the app kept the new version.
// ============================================================================
const timer = setInterval(async () => {
  if (!document.querySelector('h1')) return;
  clearInterval(timer);
  const { nativePromise } = window.Capacitor;
  const { value } = await nativePromise('Preferences', 'get', { key: 'update-check' });
  const text = `Updated copy, start ${Number(/\d+$/.exec(value ?? '')?.[0] ?? 0) + 1}`;
  await nativePromise('Preferences', 'set', { key: 'update-check', value: text });
  document.querySelector('h1').textContent = text;
}, 200);
