// ============================================================================
// ROUTER
// Uses the part of the address after "#", which works the same on GitHub Pages,
// offline and inside the phone apps, with no server rules.
//
//   #/            home            #/drink/negroni   one recipe
//   #/all         every drink     #/all/gin         the same, filtered
//   #/bar         my bar          #/lab             ratio lab
//   #/list        shopping list   #/learn/syrups    a guide
//   #/settings    settings        #/edit/my-123     recipe editor
//   #/sky         recipes tried   #/random          picks a random drink
//   #/random/negroni              a drink that was picked at random
//   #/party       host's menu     #/menu/<code>     what guests see
//   #/scan        read a menu or recipe from a photo
//   #/scan/bottles                find bottles in a photo
//   #/arrange     change the home page
// ============================================================================
import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { changeScreen } from '../lib/motion';

export interface Route {
  screen: string;
  param: string;
  /** The same part before decoding, for addresses that pack several things into it. */
  raw: string;
}

const read = (): string => window.location.hash || '#/';

// The address on screen. It changes a moment after the browser's own address, so
// the old screen can be photographed first.
let shown = read();

// --- What lies below --------------------------------------------------------
// The browser does not say which page Back would open, so each entry carries a note of
// it. The notes belong to the entries and survive a reload.
interface Entry {
  below?: string;
  place?: string;
}
const entry = (): Entry => (window.history.state as Entry | null) ?? {};
/** Set while an address takes the place of another: that one's note moves along. */
let inherited: string | null = null;
function write(more: Entry): void {
  try {
    window.history.replaceState({ ...entry(), ...more }, '');
  } catch {
    // Safari allows only so many of these at a time. Everything still works without them.
  }
}
function note(from: string): void {
  // Only random drinks ask, and each note counts toward Safari's limit.
  if (read().startsWith('#/random') && entry().below === undefined) write({ below: inherited ?? from });
  inherited = null;
}
/** A name for this spot in the history. Back returns to the same one; a new visit gets another. */
let places = Date.now();
export function place(): string {
  const known = entry().place;
  if (known) return known;
  const fresh = String((places += 1));
  write({ place: fresh });
  return fresh;
}
/** The address Back returns to, or an empty text when it leaves the app or is unknown. */
export function below(): string {
  const known = entry().below;
  if (known !== undefined) return known;
  // Newer browsers can look it up. The page before may be another site's, or Cosmic Zero.
  const { navigation } = window as { navigation?: { entries(): { url: string | null }[]; currentEntry: { index: number } | null } };
  const [page, hash] = navigation?.entries()[(navigation.currentEntry?.index ?? 0) - 1]?.url?.split('#') ?? [];
  return page === window.location.href.split('#')[0] ? `#${hash || '/'}` : '';
}
/** Opens an address in place of this one, so Back skips the current one. */
export const swap = (path: string): void => {
  inherited = below();
  window.location.replace(`#${path}`);
};

/** Opens the app on another screen than Home, unless an address was given. Only before the first screen is drawn. */
export function startAt(screen: string): void {
  if (!screen || window.location.hash.length > 2) return;
  window.history.replaceState(null, '', `#/${screen}`);
  shown = read();
}

const listeners = new Set<() => void>();
window.addEventListener('hashchange', () => {
  const next = read();
  note(shown);
  if (next === shown) return;
  changeScreen(shown, next, () => {
    shown = next;
    flushSync(() => listeners.forEach((listener) => listener()));
  });
});
const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => shown);
  const [screen = '', param = ''] = hash.replace(/^#\/?/, '').split('/');
  return { screen: decode(screen), param: decode(param), raw: param };
}

/** A hand-edited address can contain a broken escape; treat it as plain text. */
function decode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

export const go = (path: string): void => {
  window.location.hash = path;
};

/** Goes back inside the app, or home when this page was opened directly. */
let visited = 0;
export const canGoBack = (): boolean => visited > 1;
export const goBack = (): void => {
  if (canGoBack()) window.history.back();
  else go('/');
};

// --- Scroll position --------------------------------------------------------
// Each address remembers its scroll position, so returning from a recipe puts
// you back where you were in the list.
const positions = new Map<string, number>();
let current = '';

export function useScrollMemory(route: Route): void {
  const list = route.screen === 'all'; // opened again, it starts at the top
  const key = list ? place() : `${route.screen}/${route.param}`;
  useEffect(() => {
    const remember = () => positions.set(current, window.scrollY);
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, []);
  useLayoutEffect(() => {
    visited += 1;
    current = key;
    // Recipes and guides always open at the top; the tabs restore their place.
    window.scrollTo(0, route.param && !list ? 0 : (positions.get(key) ?? 0));
    // Screen readers and keyboards continue from the new screen, not the old link.
    if (visited > 1) document.getElementById('main')?.focus({ preventScroll: true });
  }, [key, route.param, list]);
}
