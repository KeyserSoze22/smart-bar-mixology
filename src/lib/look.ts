// ============================================================================
// HOW THE APP LOOKS: theme, text size, stars and less animation, chosen in Settings
//   Classic Cosmic   the styles in app.css
//   Pixel            src/looks/pixel.tsx and pixel.css, with its own drink pictures
//   Neon Noir        src/looks/noir.css, always dark
//
// A theme is fetched when it is first used. Its colors replace the names at the top of
// app.css. Every text size hangs on the page's, so one value changes all.
// Less animation switches the same rules as the device's own setting: blocks of styles for
// "prefers-reduced-motion" are turned off or on here.
// ============================================================================
import type { ComponentType } from 'react';
import type { DrinkArtProps } from '../data/shapes';
import type { Look, Settings } from '../state/saved';

type Art = ComponentType<DrinkArtProps>;
const root = document.documentElement;

// --- Theme ------------------------------------------------------------------
const FETCH: Record<Look, () => Promise<Art | null>> = {
  cosmic: () => Promise.resolve(null),
  pixel: async () => (await import('../looks/pixel')).default,
  noir: async () => (await import('../looks/noir'), null),
};
let art: Art | null = null;
const listeners = new Set<() => void>();
/** For DrinkArt: who draws the drinks, and when that changes. Null means the usual lines. */
export const drawnBy = (): Art | null => art;
export const onLook = (tell: () => void): (() => void) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};

/** The color of a glass's edge, for pictures that cannot see the styles. */
let line = '';
export const glassLine = (): string => line;

let latest = 0;
export async function applyLook({ look, textSize, sky, lessMotion }: Pick<Settings, 'look' | 'textSize' | 'sky' | 'lessMotion'>): Promise<void> {
  root.dataset.text = textSize;
  root.dataset.stars = sky ? 'on' : 'off';
  const turn = ++latest;
  let [shown, drawn]: [Look, Art | null] = [look, null];
  try {
    drawn = await FETCH[look]();
  } catch {
    shown = 'cosmic'; // not stored yet, and no connection
  }
  if (turn !== latest) return; // another one was chosen in the meantime
  root.dataset.look = shown;
  art = drawn;
  line = getComputedStyle(root).getPropertyValue('--glass-line').trim();
  listeners.forEach((tell) => tell());
  still(lessMotion);
  // The browser's own bar takes the page color.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim());
}

// --- Less animation ---------------------------------------------------------
/** What the changed blocks said before. */
const switched = new Map<CSSMediaRule, string>();

function still(less: boolean): void {
  root.dataset.motion = less ? 'less' : '';
  if (!less && !switched.size) return;
  for (const rule of [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules])) {
    if (!(rule instanceof CSSMediaRule)) continue;
    const wants = switched.get(rule) ?? /prefers-reduced-motion:\s*(reduce|no-preference)/.exec(rule.media.mediaText)?.[1];
    if (!wants) continue;
    switched.set(rule, wants);
    rule.media.mediaText = !less ? `(prefers-reduced-motion: ${wants})` : wants === 'reduce' ? 'all' : 'not all';
  }
}
