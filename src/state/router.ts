// ============================================================================
// ROUTER
// Uses the part of the address after "#", which works the same on GitHub Pages,
// offline and inside the phone apps, with no server rules.
//
//   #/            drinks          #/drink/negroni   one recipe
//   #/bar         my bar          #/lab             ratio lab
//   #/list        shopping list   #/learn/syrups    a guide
//   #/settings    settings        #/edit/my-123     recipe editor
//   #/sky         recipes tried   #/random          picks a random drink
//   #/random/negroni              a drink that was picked at random
//   #/party       host's menu     #/menu/<code>     what guests see
//   #/scan        read a menu from a photo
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
}
const entry = (): Entry => (window.history.state as Entry | null) ?? {};
/** Set while an address takes the place of another: that one's note moves along. */
let inherited: string | null = null;
function note(from: string): void {
  if (entry().below === undefined) {
    try {
      window.history.replaceState({ below: inherited ?? from }, '');
    } catch {
      // Safari allows only so many of these a minute. Back still works without a note.
    }
  }
  inherited = null;
}
/** The address Back returns to, or an empty text when it leaves the app or is unknown. */
export const below = (): string => entry().below ?? '';
/** Opens an address in place of this one, so Back skips the current one. */
export const swap = (path: string): void => {
  inherited = below();
  window.location.replace(`#${path}`);
};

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
export const goBack = (): void => {
  if (visited > 1) window.history.back();
  else go('/');
};

// --- Scroll position --------------------------------------------------------
// Each address remembers its scroll position, so returning from a recipe puts
// you back where you were in the list.
const positions = new Map<string, number>();
let current = '';

export function useScrollMemory(route: Route): void {
  const key = `${route.screen}/${route.param}`;
  useEffect(() => {
    const remember = () => positions.set(current, window.scrollY);
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, []);
  useLayoutEffect(() => {
    visited += 1;
    current = key;
    // Recipes and guides always open at the top; the tabs restore their place.
    window.scrollTo(0, route.param ? 0 : (positions.get(key) ?? 0));
    // Screen readers and keyboards continue from the new screen, not the old link.
    if (visited > 1) document.getElementById('main')?.focus({ preventScroll: true });
  }, [key, route.param]);
}
