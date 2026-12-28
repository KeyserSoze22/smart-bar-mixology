// ============================================================================
// THE PHONE APP UPDATES ITSELF
// The finished app runs with Capacitor's own Android bridge, but the phone behind it is a
// stand-in: it keeps files in memory and restarts the page from them, as Android does. The
// website is a stand-in too, one version ahead. The real thing is tested on an emulator,
// see scripts/ci.
// ============================================================================
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import pkg from '../../package.json' with { type: 'json' };
import { expect, KEY, test as base } from './helpers';

const NEXT = '99.0.0';
const SITE = 'https://keysersoze22.github.io/smart-bar-mixology/';
const TYPES: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2', png: 'image/png' };
type Call = { callbackId: string; pluginId: string; methodName: string; options: Record<string, string> };

/** The website, with the next version on it. */
function nextVersion(change: (path: string, data: Buffer) => Buffer = (_, data) => data): Map<string, Buffer> {
  const { files, needs } = JSON.parse(readFileSync('dist/update.json', 'utf8')) as { files: [string][]; needs: string };
  // As in a real build, a script that changed has a new name, and everything that mentions it changes too.
  const scripts = files.flatMap(([path]) => /^assets\/(.+)\.js$/.exec(path)?.[1] ?? []);
  const renew = (text: string) => scripts.reduce((all, name) => all.replaceAll(`${name}.js`, `${name}-next.js`), text);
  const site = new Map(files.map(([path]) => {
    const data = readFileSync(`dist/${path}`);
    const next = /^(index\.html|assets\/.+\.js)$/.test(path) ? Buffer.from(renew(data.toString()).replaceAll(pkg.version, NEXT)) : data;
    return [renew(path), change(path, next)];
  }));
  const list = [...site].map(([path, data]) => [path, createHash('sha256').update(data).digest('hex'), data.length]);
  return site.set('update.json', Buffer.from(JSON.stringify({ version: NEXT, needs, files: list })));
}

const test = base.extend<{ phone: { site: Map<string, Buffer>; fetched: string[]; start: (page: Page) => Promise<void> } }>({
  phone: async ({ page }, provide) => {
    const disk = new Map<string, Buffer>();
    const notes = new Map<string, string>([[KEY, JSON.stringify({ version: 1, settings: { show: 'all' } })]]);
    let [open, kept] = ['', ''];
    const phone = { site: nextVersion(), fetched: [] as string[], start: async (p: Page) => { open = kept; await p.goto('./'); } };
    const FILES = '/data/files/';
    const answers: Record<string, (o: Record<string, string>) => unknown> = {
      'Preferences.get': ({ key }) => ({ value: notes.get(key!) ?? null }),
      'Preferences.set': ({ key, value }) => void notes.set(key!, value!),
      'App.getInfo': () => ({ version: pkg.version }),
      // Nothing to do with updates, but the app asks for them when it starts
      ...Object.fromEntries(['App.addListener', 'App.getLaunchUrl', 'SplashScreen.hide', 'SystemBars.setStyle', 'Haptics.impact', 'KeepAwake.allowSleep', 'KeepAwake.keepAwake'].map((name) => [name, () => ({})])),
      'Filesystem.writeFile': ({ path, data }) => void disk.set(FILES + path, Buffer.from(data!, 'base64')),
      'Filesystem.readdir': ({ path }) => ({ files: [...new Set([...disk.keys()].filter((f) => f.startsWith(`${FILES}${path}/`)).map((f) => f.slice(`${FILES}${path}/`.length).split('/')[0]))].map((name) => ({ name })) }),
      'Filesystem.rmdir': ({ path }) => void [...disk.keys()].filter((f) => f.startsWith(`${FILES}${path}/`)).forEach((f) => disk.delete(f)),
      'Filesystem.getUri': ({ path }) => ({ uri: `file://${FILES}${path}` }),
      'WebView.setServerBasePath': ({ path }) => { open = path!; setTimeout(() => void page.goto('./').catch(() => {}), 20); },
      'WebView.persistServerBasePath': () => { kept = open; },
    };
    await page.exposeFunction('phoneCall', ({ pluginId, methodName, options }: Call) => answers[`${pluginId}.${methodName}`]?.(options) ?? {});
    const methods: Record<string, string[]> = {};
    for (const name of Object.keys(answers)) (methods[name.split('.')[0]!] ??= []).push(name.split('.')[1]!);
    type Bridge = { androidBridge: { postMessage: (m: string) => void }; Capacitor: { PluginHeaders: object[]; fromNative: (r: object) => void }; phoneCall: (c: Call) => Promise<object> };
    // First the phone's side, then the script that Android puts in front of the app, then the list of plugins
    await page.addInitScript(() => {
      const w = window as unknown as Bridge;
      w.androidBridge = { postMessage: (message) => {
        const call = JSON.parse(message) as Call;
        if (call.pluginId && call.methodName !== 'addListener') void w.phoneCall(call).then((data) => w.Capacitor.fromNative({ ...call, success: true, data }));
      } };
    });
    await page.addInitScript({ path: 'node_modules/@capacitor/android/capacitor/src/main/assets/native-bridge.js' });
    await page.addInitScript((all) => {
      (window as unknown as Bridge).Capacitor.PluginHeaders = Object.entries(all).map(([name, list]) => ({ name, methods: list.map((m) => ({ name: m, rtype: m === 'addListener' ? 'callback' : 'promise' })) }));
    }, methods);
    // The website, and the phone's own files once it has switched
    await page.route(`${SITE}**`, (route) => {
      const path = route.request().url().slice(SITE.length);
      phone.fetched.push(path);
      const body = phone.site.get(path);
      return route.fulfill(body ? { body, headers: { 'access-control-allow-origin': '*' } } : { status: 404 });
    });
    await page.route('http://localhost:4173/**', (route) => {
      const path = new URL(route.request().url()).pathname.slice(1) || 'index.html';
      const body = open ? disk.get(`${open}/${path}`) : undefined;
      return open ? route.fulfill(body ? { body, contentType: TYPES[path.split('.').at(-1)!] ?? 'application/octet-stream' } : { status: 404 }) : route.continue();
    });
    await provide(phone);
  },
});
test.use({ serviceWorkers: 'block' });

const version = (page: Page) => page.getByText(/^Version \d/);

test('fetches a new version and opens it at the next start, without a tap', async ({ page, phone }) => {
  await phone.start(page);
  await expect(page.getByRole('status').filter({ hasText: 'A new version opens next time' })).toBeVisible();
  // Only what changed was fetched, not the big files of the menu reader.
  expect(phone.fetched).toContain('update.json');
  expect(phone.fetched.filter((path) => path.startsWith('reader/'))).toEqual([]);
  await page.goto('./#/settings');
  await expect(version(page)).toContainText(pkg.version);
  await phone.start(page);
  await expect(page.getByText(`Updated to version ${NEXT}`)).toBeVisible();
  await phone.start(page);
  await page.goto('./#/settings');
  await expect(version(page)).toContainText(NEXT);
  await page.getByRole('button', { name: 'Check for updates' }).click();
  await expect(page.getByText('You have the latest version.')).toBeVisible();
});

test('"Update now" switches at once and comes back to the same screen', async ({ page, phone }) => {
  await phone.start(page);
  await page.goto('./#/settings');
  await page.getByRole('button', { name: 'Update now' }).last().click();
  await expect(page.getByText(`Updated to version ${NEXT}`)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  await expect(version(page)).toContainText(NEXT);
});

test('goes back by itself when a new version does not start', async ({ page, phone, problems }) => {
  phone.site = nextVersion((path, data) => (path.startsWith('assets/index') && path.endsWith('.js') ? Buffer.from('throw new Error("broken")') : data));
  await phone.start(page);
  await expect(page.getByRole('status').filter({ hasText: 'A new version opens next time' })).toBeVisible();
  for (let i = 0; i < 2; i++) {
    await phone.start(page);
    await page.waitForTimeout(600);
    await expect(page.locator('h1')).toHaveCount(0);
  }
  await phone.start(page);
  await page.goto('./#/settings');
  await expect(version(page)).toContainText(pkg.version);
  expect(problems.splice(0)).toEqual(['broken', 'broken']);
});

test('with automatic updates off, it asks nothing until you tap', async ({ page, phone, problems }) => {
  phone.site = new Map();
  await phone.start(page);
  await page.goto('./#/settings');
  await page.getByRole('switch', { name: 'Update automatically' }).click();
  phone.fetched.length = 0;
  await phone.start(page);
  await page.waitForTimeout(500);
  expect(phone.fetched).toEqual([]);
  await page.goto('./#/settings');
  await page.getByRole('button', { name: 'Check for updates' }).click();
  await expect(page.getByText('could not be reached')).toBeVisible();
  phone.site = nextVersion();
  await page.getByRole('button', { name: 'Check for updates' }).click();
  await expect(page.getByText('A new version is ready.')).toBeVisible();
  problems.length = 0; // the browser notes each failed request
});
