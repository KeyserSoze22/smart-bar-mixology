// ============================================================================
// SELF-UPDATE: the phone's side
// Where downloaded copies of the app are kept, how the app switches to one, and when it
// looks for a new one. The rules are in updates.ts. Loaded in the phone apps only.
//
// Workflow: main.tsx calls `openIfReady` before drawing and `watch` after. The section in
// Settings shows `status` and has the button.
// ============================================================================
import { App } from '@capacitor/app';
import { WebView } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Preferences } from '@capacitor/preferences';
import { getSettings } from '../state/store';
import { WEB_URL } from './edition';
import { lookForUpdate, openUpdate, settle, startUp, type Note, type Outcome, type Phone } from './updates';

const NOTE = 'smart-bar-update';
/** iPhones only open copies from this folder. */
const FOLDER = 'NoCloud/ionic_built_snapshots';
const directory = Directory.Library;
const LOOK_EVERY = 60 * 60 * 1000;
/** Away this long, nobody is in the middle of anything. */
const LONG_AWAY = 60 * 60 * 1000;

const asText = (data: ArrayBuffer): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error ?? new Error('unreadable'));
    reader.readAsDataURL(new Blob([data]));
  });

const phone: Phone = {
  running: __APP_VERSION__,
  installed: async () => (await App.getInfo()).version,
  own: async (path) => {
    const answer = await fetch(`./${path}`).catch(() => null);
    return answer?.ok ? answer.arrayBuffer() : null;
  },
  fetch: async (path) => {
    const answer = await fetch(WEB_URL + path, { cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(60_000) });
    if (!answer.ok) throw new Error(String(answer.status));
    return answer.arrayBuffer();
  },
  save: async (version, path, data) => {
    await Filesystem.writeFile({ directory, path: `${FOLDER}/${version}/${path}`, data: await asText(data), recursive: true });
  },
  clear: async (keep) => {
    const { files } = await Filesystem.readdir({ directory, path: FOLDER }).catch(() => ({ files: [] }));
    for (const { name } of files) if (!keep.includes(name)) await Filesystem.rmdir({ directory, path: `${FOLDER}/${name}`, recursive: true });
  },
  open: async (version) => {
    const { uri } = await Filesystem.getUri({ directory, path: `${FOLDER}/${version}` });
    document.documentElement.dataset.leaving = ''; // this page's own files are out of reach from here on
    await WebView.setServerBasePath({ path: decodeURI(uri.replace(/^file:\/\//, '')) });
  },
  keep: () => WebView.persistServerBasePath(),
  readNote: async () => JSON.parse((await Preferences.get({ key: NOTE })).value ?? '{}') as Note,
  writeNote: (note) => Preferences.set({ key: NOTE, value: JSON.stringify(note) }),
};

// --- What Settings shows ------------------------------------------------------
export type Status = Outcome | 'looking' | 'idle';
let status: { is: Status; part: number } = { is: 'idle', part: 0 };
const watchers = new Set<() => void>();
const show = (is: Status, part = 0): void => {
  status = { is, part };
  watchers.forEach((w) => w());
};
export const subscribe = (w: () => void): (() => void) => (watchers.add(w), () => watchers.delete(w));
export const currentStatus = (): typeof status => status;

let lastLook = 0;
let looking: Promise<Outcome> | null = null;
/** Looks for a new version. A second call while one is running waits for the same answer. */
export function look(asked = false): Promise<Outcome> {
  looking ??= (async () => {
    lastLook = Date.now();
    show('looking');
    const outcome = await lookForUpdate(phone, asked, (part) => show('looking', part)).catch(() => 'failed' as const);
    show(outcome);
    looking = null;
    return outcome;
  })();
  return looking;
}
/** Switches to the new version and comes back to the same screen. */
export const openNow = (): Promise<boolean> => openUpdate(phone, window.location.hash);

// --- When --------------------------------------------------------------------
/** True when the page is about to restart, so there is no point in drawing it. */
export async function openIfReady(): Promise<boolean> {
  if ((await startUp(phone, getSettings().autoUpdate)) === 'stay') return false;
  // Should the phone refuse to switch, the app must still open.
  await new Promise((next) => setTimeout(next, 4000));
  return false;
}

/** Someone is typing a recipe, mixing or reading a menu. */
const busy = (): boolean => /^#\/(edit|scan)/.test(window.location.hash) || document.querySelector('dialog[open]') !== null;

/** Once the first screen is there. `onReady` and `onUpdated` tell the person. */
export function watch(onReady: () => void, onUpdated: () => void): void {
  const lookQuietly = async () => {
    if (getSettings().autoUpdate && Date.now() - lastLook > LOOK_EVERY && (await look()) === 'ready') onReady();
  };
  void settle(phone)
    .then((screen) => {
      if (screen !== null) {
        if (screen) window.location.hash = screen;
        onUpdated();
      }
      return lookQuietly();
    })
    .catch(() => {});
  let left = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') return void (left = Date.now());
    if (getSettings().autoUpdate && status.is === 'ready' && Date.now() - left > LONG_AWAY && !busy()) void openNow();
    else void lookQuietly();
  });
}
