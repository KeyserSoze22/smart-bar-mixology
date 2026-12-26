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
  // DARK means light icons for a dark page.
  const style = { auto: SystemBarsStyle.Default, light: SystemBarsStyle.Light, dark: SystemBarsStyle.Dark }[theme];
  void SystemBars.setStyle({ style }).catch(() => {});
}

// --- Start-up ---------------------------------------------------------------
/** Android's back button goes back in the app, then leaves from the home screen. */
export function setUpDevice(): void {
  if (isNative) {
    // Two frames, so the first screen is on the glass before the splash fades.
    requestAnimationFrame(() => requestAnimationFrame(() => void SplashScreen.hide().catch(() => {})));
    void App.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack && window.location.hash !== '#/' && window.location.hash !== '') window.history.back();
      else void App.exitApp();
    });
  } else if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    void navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}
