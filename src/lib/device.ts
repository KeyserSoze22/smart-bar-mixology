// ============================================================================
// DEVICE FEATURES
// One place for everything that differs between a browser and a phone app:
// vibration, sharing, keeping the screen on and saving a file.
// Each function fails quietly, because none of them is essential.
// ============================================================================
import { App } from '@capacitor/app';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { getSettings } from '../state/store';

export const isNative = Capacitor.isNativePlatform();

/** Public address of the web app, used in shared links. */
export const WEB_URL = 'https://keysersoze22.github.io/smart-bar-mixology/';

// --- Vibration --------------------------------------------------------------
export function tap(): void {
  if (isNative && getSettings().haptics) void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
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
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // offered in Settings instead of as a banner
  installEvent = e as InstallEvent;
});
/** How this browser can install the app, if it can. */
export function installMethod(): 'installed' | 'button' | 'ios' | 'none' {
  if (isNative || window.matchMedia('(display-mode: standalone)').matches) return 'installed';
  if (installEvent) return 'button';
  return /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : 'none';
}
export const install = (): void => void installEvent?.prompt();

// --- Sharing ----------------------------------------------------------------
/** Opens the share sheet, or copies the text. Says which one happened. */
export async function shareText(title: string, text: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  try {
    if (isNative || ('share' in navigator && navigator.maxTouchPoints > 0)) {
      await Share.share({ title, text });
      return 'shared';
    }
  } catch {
    return 'cancelled'; // closing the share sheet counts as an error
  }
  return (await copyText(text)) ? 'copied' : 'failed';
}

export async function copyText(text: string): Promise<boolean> {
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
    const url = URL.createObjectURL(new Blob([contents], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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

// --- Start-up ---------------------------------------------------------------
/** Android's back button goes back in the app, then leaves from the home screen. */
export function setUpDevice(): void {
  if (isNative) {
    // Two frames, so the first screen is on the glass before the splash fades.
    requestAnimationFrame(() => requestAnimationFrame(() => void SplashScreen.hide().catch(() => {})));
    void App.addListener('backButton', ({ canGoBack }) => {
      const sheetOpen = document.querySelector('dialog[open]') !== null;
      if (sheetOpen || (canGoBack && window.location.hash !== '#/' && window.location.hash !== '')) window.history.back();
      else void App.exitApp();
    });
  } else if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    void navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}
