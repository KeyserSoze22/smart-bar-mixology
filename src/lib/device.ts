// ============================================================================
// DEVICE FEATURES
// One place for everything that differs between a browser and a phone app:
// vibration, sharing, keeping the screen on and saving a file.
// Each function fails quietly, because none of them is essential.
// ============================================================================
import { useSyncExternalStore } from 'react';
import { App } from '@capacitor/app';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { getSettings } from '../state/store';
import { WEB_URL, ZERO_EDITION } from './edition';
import { shortcutScreen } from './shortcuts';
import { t } from './language';

export const isNative = Capacitor.isNativePlatform();
/** Installed from a file and not from a store: see updates.ts. */
export const updatesItself = isNative && __SELF_UPDATE__;

/**
 * Where a guest's phone should open a menu. On the web that is this very site, so test
 * copies link to themselves. A phone app has no address, so it uses the public one.
 */
export function siteUrl(zero: boolean): string {
  const here = isNative ? WEB_URL : new URL('.', window.location.href).href;
  return zero && !ZERO_EDITION ? `${here}zero/` : here;
}

// --- Vibration --------------------------------------------------------------
export function tap(): void {
  if (isNative && getSettings().haptics) void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
}
/** Something was switched while the finger is still down, so the hand should feel it. */
export function thud(): void {
  tap();
  if (!isNative && getSettings().haptics) navigator.vibrate?.(25);
}
export function buzz(): void {
  if (!getSettings().haptics) return;
  if (isNative) void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
  else navigator.vibrate?.([120, 60, 120]);
}

// --- Timer tone -------------------------------------------------------------
let audio: AudioContext | null = null;
/** Browsers only allow sound that starts with a tap, so call this from one. */
export function prepareSound(): void {
  if (!getSettings().sound) return;
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    // No audio on this device; the vibration and the screen still tell you.
  }
}
/** Two soft notes. Made here, so there is no sound file to load. */
export function chime(): void {
  if (!audio || !getSettings().sound) return;
  for (const [i, pitch] of [880, 1318.5].entries()) {
    const start = audio.currentTime + i * 0.16;
    const note = audio.createOscillator();
    const volume = audio.createGain();
    note.frequency.value = pitch;
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(0.3, start + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
    note.connect(volume).connect(audio.destination);
    note.start(start);
    note.stop(start + 0.55);
  }
}

// --- Installing the web app -------------------------------------------------
interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
}
let installEvent: InstallEvent | null = null;
const installChanged = new Set<() => void>();
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // offered on the home page and in Settings instead of as a banner
  installEvent = e as InstallEvent;
  installChanged.forEach((tell) => tell());
});
window.addEventListener('appinstalled', () => {
  installEvent = null;
  installChanged.forEach((tell) => tell());
});
/** How this browser can install the app, if it can. */
export function installMethod(): 'installed' | 'button' | 'ios' | 'none' {
  if (isNative || window.matchMedia('(display-mode: standalone)').matches) return 'installed';
  if (installEvent) return 'button';
  return /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : 'none';
}
export const install = (): void => void installEvent?.prompt();
/**
 * TEMPORARY, until the app is in a store: the newest Android file on GitHub, offered on the
 * website to Android phones. To remove it, delete this and the two places that use it.
 */
export const apkUrl: string | null = !isNative && !ZERO_EDITION && /Android/.test(navigator.userAgent) ? 'https://github.com/KeyserSoze22/smart-bar-mixology/releases/latest/download/cosmic-mixology.apk' : null;
/** The browser decides a moment after the start whether it can install. */
export const useInstallMethod = (): ReturnType<typeof installMethod> => useSyncExternalStore((tell) => { installChanged.add(tell); return () => installChanged.delete(tell); }, installMethod);

// --- Photos -----------------------------------------------------------------
/**
 * Android's camera hands its picture over as a file in this app's own folder, and
 * leaves it there. We promise not to keep photos, so it is deleted. iPhones use a
 * temporary folder that the system empties.
 */
export async function dropCameraPhotos(): Promise<void> {
  if (Capacitor.getPlatform() !== 'android') return;
  try {
    const { files } = await Filesystem.readdir({ path: 'Pictures', directory: Directory.External });
    await Promise.all(files.map(({ name }) => Filesystem.deleteFile({ path: `Pictures/${name}`, directory: Directory.External })));
  } catch {
    // No photo was ever taken, so there is no folder.
  }
}

// --- Sharing ----------------------------------------------------------------
/** Text that leaves the app, line by line in the chosen language. */
const inLanguage = (text: string): string => text.split('\n').map((line) => /^(\d+\. |- |)(.*)$/.exec(line)!).map(([, mark, rest]) => mark! + t(rest!)).join('\n');

/** Opens the share sheet, or copies the text. Says which one happened. */
export async function shareText(name: string, english: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const [title, text] = [t(name), inLanguage(english)];
  try {
    if (isNative || ('share' in navigator && navigator.maxTouchPoints > 0)) {
      await Share.share({ title, text });
      return 'shared';
    }
  } catch {
    return 'cancelled'; // closing the share sheet counts as an error
  }
  return (await copyPlain(text)) ? 'copied' : 'failed';
}

/** Whether this device's share menu accepts pictures. */
export const canSharePictures = (): boolean => isNative || Boolean(navigator.canShare?.({ files: [new File([], 'a.png', { type: 'image/png' })] }));

/** Sends a picture through the share menu, or saves it where there is none. */
export async function sharePicture(title: string, name: string, picture: Blob): Promise<'shared' | 'saved' | 'cancelled' | 'failed'> {
  try {
    if (isNative) {
      const bytes = new Uint8Array(await picture.arrayBuffer());
      let text = '';
      for (const byte of bytes) text += String.fromCharCode(byte);
      const { uri } = await Filesystem.writeFile({ path: name, data: btoa(text), directory: Directory.Cache });
      try {
        await Share.share({ title, files: [uri] });
      } catch {
        return 'cancelled'; // closing the share sheet counts as an error
      }
      return 'shared';
    }
    if (canSharePictures()) {
      await navigator.share({ title, files: [new File([picture], name, { type: 'image/png' })] });
      return 'shared';
    }
    download(name, picture);
    return 'saved';
  } catch (error) {
    return error instanceof DOMException && error.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

function download(name: string, contents: Blob): void {
  const url = URL.createObjectURL(contents);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const copyText = (text: string): Promise<boolean> => copyPlain(inLanguage(text));
async function copyPlain(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// --- Keep the screen on -----------------------------------------------------
let lock: WakeLockSentinel | null = null;
let wanted = false;

async function applyWakeLock(): Promise<void> {
  try {
    if (isNative) await (wanted ? KeepAwake.keepAwake() : KeepAwake.allowSleep());
    else if (wanted && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen');
    else if (!wanted) {
      await lock?.release();
      lock = null;
    }
  } catch {
    // Unsupported, or refused because the battery is low.
  }
}
export function keepScreenOn(on: boolean): void {
  if (on === wanted) return;
  wanted = on;
  void applyWakeLock();
}
// Browsers drop the lock when the tab is hidden, so ask again on return.
document.addEventListener('visibilitychange', () => {
  if (wanted && document.visibilityState === 'visible') void applyWakeLock();
});

// --- Files ------------------------------------------------------------------
export async function saveFile(name: string, contents: string): Promise<boolean> {
  try {
    if (isNative) {
      const { uri } = await Filesystem.writeFile({ path: name, data: contents, directory: Directory.Cache, encoding: Encoding.UTF8 });
      await Share.share({ title: name, files: [uri] });
      return true;
    }
    download(name, new Blob([contents], { type: 'application/json' }));
    return true;
  } catch {
    return false;
  }
}

// --- Status bar -------------------------------------------------------------
/** Keeps the clock and battery readable when the app's theme differs from the phone's. */
export function matchStatusBar(theme: 'auto' | 'light' | 'dark'): void {
  if (!isNative) return;
  // Before version 140, Android's WebView stops short of the clock, which then sits on
  // the window's own dark color whatever the theme is.
  const webView = Number(/Chrome\/(\d+)/.exec(navigator.userAgent)?.[1] ?? 999);
  // DARK means light icons for a dark page.
  const style = webView < 140 ? SystemBarsStyle.Dark : { auto: SystemBarsStyle.Default, light: SystemBarsStyle.Light, dark: SystemBarsStyle.Dark }[theme];
  void SystemBars.setStyle({ style }).catch(() => {});
}

// --- New versions of the website (the phone apps have phoneUpdates.ts) --------
const CHECK_EVERY = 60 * 60 * 1000;
let tellNewVersion = (): void => {};
/** Calls back when a newer version has been downloaded and a reload would show it. */
export const onNewVersion = (tell: () => void): void => {
  tellNewVersion = tell;
};

function watchForNewVersions(): void {
  const worker = navigator.serviceWorker;
  // The very first visit also gets a new worker, but there is nothing to update from.
  const updating = worker.controller !== null;
  worker.addEventListener('controllerchange', () => {
    if (updating) tellNewVersion();
  });
  worker
    .register('./sw.js')
    .then((registration) => {
      // An app left open on a home screen can go weeks without loading a page, so it
      // looks again when you come back to it.
      let checked = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || Date.now() - checked < CHECK_EVERY) return;
        checked = Date.now();
        registration.update().catch(() => {}); // offline
      });
    })
    .catch(() => {});
}

// --- Start-up ---------------------------------------------------------------
const openShortcut = (url: string | undefined): void => {
  const screen = url && shortcutScreen(url);
  if (screen) window.location.hash = `/${screen}`;
};

/** Android's back button goes back in the app, then leaves from the home screen. */
export function setUpDevice(): void {
  if (isNative) {
    // Two frames, so the first screen is on the glass before the splash fades.
    requestAnimationFrame(() => requestAnimationFrame(() => void SplashScreen.hide().catch(() => {})));
    // Shortcuts on the app's icon, whether the app was closed or already open.
    void App.getLaunchUrl().then((launch) => openShortcut(launch?.url)).catch(() => {});
    void App.addListener('appUrlOpen', ({ url }) => openShortcut(url));
    void App.addListener('backButton', ({ canGoBack }) => {
      const sheetOpen = document.querySelector('dialog[open]') !== null;
      if (sheetOpen || (canGoBack && window.location.hash !== '#/' && window.location.hash !== '')) window.history.back();
      else void App.exitApp();
    });
  } else if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    watchForNewVersions();
  }
}
