// ============================================================================
// SELF-UPDATE (phone apps only)
// The installed app is a shell with a copy of the website in it. This fetches a newer
// copy from the app's own website, so nobody has to install a file again.
//
// Workflow: the website lists its files with their fingerprints in update.json. When its
// version is newer, every file is fetched, or copied from this app if it did not change,
// and checked against its fingerprint. The new copy opens the next time the app does.
// Only once it has drawn a screen is it kept. If it never gets that far, the next start
// is the old copy again, and after two failures that version is left alone.
//
// Everything the phone has to do is behind `Phone`, so tests can stand in for it.
// ============================================================================
export interface FileList {
  version: string;
  /** The oldest installed app that can run these files. */
  needs: string;
  /** Path, fingerprint (SHA-256) and size of each file. */
  files: [path: string, hash: string, size: number][];
}

/** What is remembered between starts. */
export interface Note {
  /** Fetched and checked, to be opened at the next start. */
  ready?: string | undefined;
  /** Opened, but it has not drawn a screen yet. */
  trying?: string | undefined;
  tries?: number | undefined;
  /** Did not start twice. */
  bad?: string | undefined;
  /** The screen to come back to. */
  screen?: string | undefined;
}

export interface Phone {
  /** The version that is running now, and that of the installed app around it. */
  running: string;
  installed(): Promise<string>;
  /** A file of the copy that is running, or null. */
  own(path: string): Promise<ArrayBuffer | null>;
  /** A file from the website. */
  fetch(path: string): Promise<ArrayBuffer>;
  save(version: string, path: string, data: ArrayBuffer): Promise<void>;
  /** Deletes every downloaded copy but these. */
  clear(keep: (string | undefined)[]): Promise<void>;
  /** Restarts the page from a downloaded copy. It is forgotten unless it is kept. */
  open(version: string): Promise<void>;
  keep(): Promise<void>;
  readNote(): Promise<Note>;
  writeNote(note: Note): Promise<void>;
}

export type Outcome = 'latest' | 'ready' | 'install' | 'offline' | 'failed';

const LIST = 'update.json';
const MOST_FILES = 500;
const MOST_BYTES = 40_000_000;
const TRIES = 2;

/** 5.10.0 is newer than 5.9.2. */
export function isNewer(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number)) as [number[], number[]];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

/** Reads the website's list and refuses anything that could write outside its own folder. */
export function readList(data: ArrayBuffer): FileList | null {
  try {
    const { version, needs, files } = JSON.parse(new TextDecoder().decode(data)) as FileList;
    const plain = (v: unknown) => typeof v === 'string' && /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(v);
    const fine = ([path, hash, size]: FileList['files'][number]) => /^[\w-][\w.-]*(\/[\w-][\w.-]*)*$/.test(path) && /^[\da-f]{64}$/.test(hash) && Number.isInteger(size) && size >= 0;
    if (!plain(version) || !plain(needs) || !files.length || files.length > MOST_FILES || !files.every(fine)) return null;
    if (files.reduce((sum, [, , size]) => sum + size, 0) > MOST_BYTES || !files.some(([path]) => path === 'index.html')) return null;
    return { version, needs, files };
  } catch {
    return null;
  }
}

async function fingerprint(data: ArrayBuffer): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Looks for a newer version and fetches it. `asked` means a person tapped the button, so a failed version gets another chance. */
export async function lookForUpdate(phone: Phone, asked = false, onProgress: (part: number) => void = () => {}): Promise<Outcome> {
  let raw: ArrayBuffer;
  try {
    raw = await phone.fetch(LIST);
  } catch {
    return 'offline';
  }
  const list = readList(raw);
  if (!list) return 'failed';
  const { version, needs, files } = list;
  const note = await phone.readNote();
  if (!isNewer(version, phone.running) || (note.bad === version && !asked)) return 'latest';
  if (note.ready === version) return 'ready';
  if (isNewer(needs, await phone.installed())) return 'install';
  try {
    // The note first: what it names must exist, or the next start opens nothing.
    await phone.writeNote({ bad: note.bad });
    await phone.clear([phone.running]); // an older copy, or half of one
    const own = new Map((readList((await phone.own(LIST)) ?? new ArrayBuffer(0))?.files ?? []).map(([path, hash]) => [path, hash]));
    const total = files.reduce((sum, [, , size]) => sum + size, 0) || 1;
    let done = 0;
    for (const [path, hash, size] of files) {
      let data = own.get(path) === hash ? await phone.own(path) : null;
      if (!data || (await fingerprint(data)) !== hash) {
        data = await phone.fetch(path);
        if (data.byteLength !== size || (await fingerprint(data)) !== hash) return 'failed'; // cut short, or the website changed meanwhile
      }
      await phone.save(version, path, data);
      onProgress((done += size) / total);
    }
    await phone.save(version, LIST, raw); // so that copy can tell what changed next time
    await phone.writeNote({ ready: version });
    return 'ready';
  } catch {
    return 'failed';
  }
}

/** Opens the version that is ready. The page restarts, so nothing after this counts. */
export async function openUpdate(phone: Phone, screen = ''): Promise<boolean> {
  const note = await phone.readNote();
  if (!note.ready || !isNewer(note.ready, phone.running)) return false;
  await phone.writeNote({ ...note, trying: note.ready, tries: (note.trying === note.ready ? (note.tries ?? 0) : 0) + 1, screen });
  await phone.open(note.ready);
  return true;
}

/** Before the first screen: sorts out what happened last time, and opens a version that is ready. */
export async function startUp(phone: Phone, automatic: boolean): Promise<'opening' | 'stay'> {
  const note = await phone.readNote();
  if (note.trying === phone.running) return 'stay'; // a new version is starting right now
  if (note.trying && (note.tries ?? 0) >= TRIES) {
    // Its files stay until the next download: never delete what the page may be running from.
    await phone.writeNote({ bad: note.trying });
    return 'stay';
  }
  return automatic && (await openUpdate(phone)) ? 'opening' : 'stay';
}

/** After the first screen: a new version that got this far stays. Gives the screen to return to, or null if nothing is new. */
export async function settle(phone: Phone): Promise<string | null> {
  const note = await phone.readNote();
  if (note.trying !== phone.running) return null;
  await phone.keep();
  await phone.writeNote({});
  await phone.clear([phone.running]);
  return note.screen ?? '';
}
