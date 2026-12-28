// ============================================================================
// SELF-UPDATE
// A stand-in phone and website play every case: a normal update, a bad download, a new
// version that does not start, and a list that tries to write where it should not.
// ============================================================================
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import pkg from '../../package.json';
import shell from '../../shell.json';
import { isNewer, lookForUpdate, openUpdate, readList, settle, startUp, type Note, type Phone } from '../../src/lib/updates';

const bytes = (text: string): ArrayBuffer => new Uint8Array(Buffer.from(text)).buffer;
const text = (data: ArrayBuffer): string => Buffer.from(data).toString();
const hash = (data: string): string => createHash('sha256').update(data).digest('hex');
type Site = Record<string, string>;
const site = (version: string, files: Site, needs = '5.6.0'): Site => ({ ...files, 'update.json': JSON.stringify({ version, needs, files: Object.entries(files).map(([path, data]) => [path, hash(data), Buffer.byteLength(data)]) }) });

const OLD = site('5.6.0', { 'index.html': 'old page', 'assets/a.js': 'old code', 'reader/words.gz': 'big and unchanged' });
const NEW = site('5.7.0', { 'index.html': 'new page', 'assets/b.js': 'new code', 'reader/words.gz': 'big and unchanged' });

/** An installed app at 5.6.0. `start` is what closing and opening it does. */
function pocket(web: Site) {
  const disk = new Map<string, string>();
  let note: Note = {};
  let kept: string | null = null;
  let open: string | null = null;
  const world = { web, disk, fetched: [] as string[], broken: new Set<string>(), get note() { return note; }, get running() { return phone.running; } };
  const phone: Phone = {
    running: '5.6.0',
    installed: () => Promise.resolve('5.6.0'),
    own: (path) => Promise.resolve(open ? (disk.has(`${open}/${path}`) ? bytes(disk.get(`${open}/${path}`)!) : null) : OLD[path] === undefined ? null : bytes(OLD[path])),
    fetch: (path) => {
      world.fetched.push(path);
      return world.web[path] === undefined ? Promise.reject(new Error('404')) : Promise.resolve(bytes(world.web[path]));
    },
    save: (version, path, data) => Promise.resolve(void disk.set(`${version}/${path}`, text(data))),
    clear: (keep) => {
      for (const name of disk.keys()) if (!keep.includes(name.split('/')[0])) disk.delete(name);
      return Promise.resolve();
    },
    open: (version) => {
      if (!disk.has(`${version}/index.html`)) throw new Error('nothing there');
      open = version;
      phone.running = version;
      return Promise.resolve();
    },
    keep: () => Promise.resolve(void (kept = open)),
    readNote: () => Promise.resolve({ ...note }),
    writeNote: (next) => Promise.resolve(void (note = JSON.parse(JSON.stringify(next)) as Note)),
  };
  const draw = async () => (world.broken.has(phone.running) ? null : settle(phone));
  const start = async (automatic = true) => {
    open = kept;
    phone.running = kept ?? '5.6.0';
    if ((await startUp(phone, automatic)) === 'opening') await startUp(phone, automatic); // the new page starts too
    return draw();
  };
  return Object.assign(world, { phone, start, draw });
}

describe('a phone app that updates itself', () => {
  it('fetches only what changed, and opens it at the next start', async () => {
    const p = pocket(NEW);
    const parts: number[] = [];
    expect(await lookForUpdate(p.phone, false, (part) => parts.push(part))).toBe('ready');
    expect(p.fetched).toEqual(['update.json', 'index.html', 'assets/b.js']);
    expect(parts.at(-1)).toBe(1);
    expect(p.running).toBe('5.6.0'); // nothing changes under your fingers
    expect(await p.start()).toBe('');
    expect(p.running).toBe('5.7.0');
    await p.start();
    expect(p.running).toBe('5.7.0');
    expect(p.note).toEqual({});
  });
  it('updates again from an updated copy, and tidies up', async () => {
    const p = pocket(NEW);
    await lookForUpdate(p.phone);
    await p.start();
    p.web = site('5.8.0', { 'index.html': 'newer page', 'assets/b.js': 'new code', 'reader/words.gz': 'big and unchanged' });
    p.fetched = [];
    expect(await lookForUpdate(p.phone)).toBe('ready');
    expect(p.fetched).toEqual(['update.json', 'index.html']);
    await p.start();
    expect(p.running).toBe('5.8.0');
    expect(new Set([...p.disk.keys()].map((name) => name.split('/')[0]))).toEqual(new Set(['5.8.0']));
  });
  it('comes back to the same screen after "Update now"', async () => {
    const p = pocket(NEW);
    await lookForUpdate(p.phone);
    expect(await openUpdate(p.phone, '#/settings')).toBe(true);
    expect(await startUp(p.phone, true)).toBe('stay');
    expect(await p.draw()).toBe('#/settings');
  });
  it('waits for a tap when automatic updates are off', async () => {
    const p = pocket(NEW);
    await lookForUpdate(p.phone, true);
    expect(await p.start(false)).toBeNull();
    expect(p.running).toBe('5.6.0');
    expect(await openUpdate(p.phone)).toBe(true);
  });
  it('goes back to the copy that worked, tries once more, then leaves that version alone', async () => {
    const p = pocket(NEW);
    p.broken.add('5.7.0');
    await lookForUpdate(p.phone);
    await p.start();
    expect(p.running).toBe('5.7.0'); // a page that never draws
    await p.start();
    expect(p.running).toBe('5.7.0'); // someone may have closed it too soon, so once more
    await p.start();
    expect(p.running).toBe('5.6.0');
    expect(await lookForUpdate(p.phone)).toBe('latest');
    await p.start();
    expect(p.running).toBe('5.6.0');
    // The next version is a new chance, and so is asking for it.
    expect(await lookForUpdate(p.phone, true)).toBe('ready');
    p.web = site('5.7.1', { 'index.html': 'repaired' });
    expect(await lookForUpdate(p.phone)).toBe('ready');
    await p.start();
    expect(p.running).toBe('5.7.1');
    expect([...p.disk.keys()].every((name) => name.startsWith('5.7.1/'))).toBe(true);
  });
  it('never opens a file that is not what the list says', async () => {
    for (const wrong of ['new cod', 'evil cod', '']) {
      const p = pocket({ ...NEW, 'assets/b.js': wrong });
      expect(await lookForUpdate(p.phone)).toBe('failed');
      await p.start();
      expect(p.running).toBe('5.6.0');
    }
  });
  it('forgets an older copy that was ready when a newer download stops halfway', async () => {
    const p = pocket(NEW);
    await lookForUpdate(p.phone);
    const next = site('5.8.0', { 'index.html': 'newer page', 'assets/c.js': 'gone' });
    delete next['assets/c.js'];
    p.web = next;
    expect(await lookForUpdate(p.phone)).toBe('failed');
    await p.start();
    expect(p.running).toBe('5.6.0');
  });
  it('says so when the installed app is too old, offline, or up to date', async () => {
    expect(await lookForUpdate(pocket(site('6.0.0', { 'index.html': 'x' }, '6.0.0')).phone)).toBe('install');
    expect(await lookForUpdate(pocket({}).phone)).toBe('offline');
    expect(await lookForUpdate(pocket(OLD).phone)).toBe('latest');
    expect(await lookForUpdate(pocket(site('5.5.0', { 'index.html': 'x' })).phone)).toBe('latest');
  });
});

describe('the list of files', () => {
  const list = (change: object) => readList(bytes(JSON.stringify({ version: '5.7.0', needs: '5.6.0', files: [['index.html', hash('x'), 1]], ...change })));
  it('is refused when it could write outside its own folder, or makes no sense', () => {
    expect(list({})).not.toBeNull();
    for (const path of ['../index.html', 'a/../../b', '/etc/x', 'a//b', '.hidden', 'a\\\\b', 'https://x/y', '']) expect(list({ files: [['index.html', hash('x'), 1], [path, hash('x'), 1]] })).toBeNull();
    for (const change of [{ version: '../x' }, { version: 6 }, { needs: undefined }, { files: [] }, { files: [['a.js', hash('x'), 1]] }, { files: [['index.html', 'abc', 1]] }, { files: [['index.html', hash('x'), 9e9]] }]) expect(list(change)).toBeNull();
    expect(readList(bytes('<html>'))).toBeNull();
  });
  it('compares versions by number', () => {
    expect(isNewer('5.10.0', '5.9.2')).toBe(true);
    expect(isNewer('5.9.2', '5.10.0')).toBe(false);
    expect(isNewer('5.6.0', '5.6.0')).toBe(false);
  });
});

it('knows which phone features the installed app has: when this changes, raise "needs" in shell.json', () => {
  const plugins = Object.entries(pkg.dependencies).filter(([name]) => name.startsWith('@capacitor') && !/\/(ios|android)$/.test(name));
  expect(plugins.map(([name, range]) => `${name} ${/\d+/.exec(range)?.[0]}`)).toEqual(shell.plugins);
});
