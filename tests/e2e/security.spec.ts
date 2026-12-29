// ============================================================================
// SECURITY: tries what an attacker would try
// The finished app runs with its own protections, and each test does the forbidden thing.
// "Another site" is never really contacted: the browser is told to answer for it.
// ============================================================================
import { readdirSync, readFileSync } from 'node:fs';
import { expect, open, test } from './helpers';

const LOCK = readFileSync('src/lib/stayHere.js', 'utf8');
/** Tries every way out of a worker and tells what worked. */
const PROBE = `(async () => {
  const worked = [];
  const attempt = async (name, what) => { try { if ((await what()) !== undefined) worked.push(name); } catch {} };
  await attempt('fetch', () => fetch('https://elsewhere.example/fetch', { mode: 'no-cors' }));
  await attempt('fetch with a request', () => fetch(new Request('https://elsewhere.example/request', { mode: 'no-cors' })));
  await attempt('XMLHttpRequest', () => new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open('GET', 'https://elsewhere.example/xhr'); x.onload = () => ok(1); x.onerror = no; x.send(); }));
  await attempt('importScripts', () => (importScripts('https://elsewhere.example/script.js'), 1));
  await attempt('WebSocket', () => self.WebSocket);
  await attempt('Worker', () => self.Worker);
  await attempt('caches', () => self.caches);
  await attempt('indexedDB', () => self.indexedDB);
  await attempt('eval', () => (0, eval)('1'));
  await attempt('Function', () => new Function('return 1')());
  await attempt('constructor', () => (() => {}).constructor('return 1')());
  await attempt('async constructor', () => (async () => {}).constructor('return 1')());
  const own = await fetch('./update.json').then((r) => r.ok, () => false);
  postMessage({ worked, own });
})();`;
type Result = { worked: string[]; own: boolean };

test.describe('workers', () => {
  test.use({ serviceWorkers: 'block' });
  test('a worker cannot send anything out, run text as code or touch saved files', async ({ page, context }) => {
    const reached: string[] = [];
    await context.route('https://elsewhere.example/**', (route) => { reached.push(route.request().url()); return route.fulfill({ body: '', headers: { 'access-control-allow-origin': '*' } }); });
    await context.route('**/probe.js', (route) => route.fulfill({ contentType: 'text/javascript', body: LOCK + PROBE }));
    await open(page);
    const result = await page.evaluate(() => new Promise<Result>((done, fail) => {
      const worker = new Worker('./probe.js');
      worker.onmessage = ({ data }) => done(data as Result);
      worker.onerror = (e) => fail(new Error(e.message));
    }));
    expect(result).toEqual({ worked: [], own: true });
    expect(reached).toEqual([]);
  });

  test('every worker of the finished app has the lock', () => {
    const files = readdirSync('dist', { recursive: true, encoding: 'utf8' }).filter((f) => /worker[\w.-]*\.js$/.test(f));
    expect(files.length).toBeGreaterThanOrEqual(4);
    for (const file of files) expect(readFileSync(`dist/${file}`, 'utf8'), file).toContain('Blocked: another site');
  });
});

test('the offline worker gives workers a policy that the browser enforces', async ({ page, context, browserName, baseURL }) => {
  test.skip(browserName !== 'chromium', 'only Chromium lets a test answer for the offline worker');
  await context.route('**/probe.js', (route) => route.fulfill({ contentType: 'text/javascript', body: PROBE })); // without our own lock
  await context.route('https://elsewhere.example/**', (route) => route.fulfill({ body: '', headers: { 'access-control-allow-origin': '*' } }));
  await open(page);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const result = await page.evaluate((url) => new Promise<Result>((done, fail) => {
    const worker = new Worker(url);
    worker.onmessage = ({ data }) => done(data as Result);
    worker.onerror = (e) => fail(new Error(e.message));
  }), `${baseURL}/probe.js`);
  expect(result.own).toBe(true);
  expect(result.worked.filter((name) => /fetch|XML|import|eval|Function|constructor/.test(name))).toEqual([]);
});

test('text never becomes part of the page, and only the app\'s own scripts start', async ({ page, browserName, problems }) => {
  test.skip(browserName !== 'chromium', 'Trusted Types are newer in other browsers');
  await open(page);
  const worked = await page.evaluate(() => {
    const attempts: Record<string, () => unknown> = {
      innerHTML: () => { document.createElement('div').innerHTML = '<img src=x>'; },
      'script address': () => { document.createElement('script').src = 'https://elsewhere.example/x.js'; },
      'worker of another site': () => new Worker('https://elsewhere.example/x.js'),
      'second policy': () => (window as unknown as { trustedTypes: { createPolicy: (n: string, r: object) => unknown } }).trustedTypes.createPolicy('other', {}),
    };
    return Object.entries(attempts).filter(([, attempt]) => { try { attempt(); return true; } catch { return false; } }).map(([name]) => name);
  });
  expect(worked).toEqual([]);
  problems.length = 0; // the browser reports each refusal
});

test('does not start inside another page', async ({ page, baseURL }) => {
  await page.route('**/frame.html', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>x</title><iframe src="./#/settings" width="800" height="600"></iframe>' }));
  await page.goto(`${baseURL}/frame.html`);
  const inside = page.frameLocator('iframe');
  await expect(inside.getByRole('link', { name: 'Open the app' })).toBeVisible();
  await expect(inside.getByRole('navigation')).toHaveCount(0);
});
