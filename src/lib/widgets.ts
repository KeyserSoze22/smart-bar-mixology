// ============================================================================
// HOME PAGE WIDGETS
// The home page is a list of widgets. The person can move, change, remove and add them in
// Settings. This file knows which kinds there are, what the standard page looks like, how to
// check a saved page, and how the drink of the day is chosen.
//
// Workflow: Home.tsx draws the list, HomeEditor.tsx changes it, and saved.ts keeps it. As
// long as nothing was changed, null is kept, so the standard page can still get better.
// ============================================================================
import { BASE_LABELS, NEED_LABELS, STYLE_LABELS, TASTE_LABELS } from '../data/labels';
import type { Recipe } from '../data/types';
import type { Verdict } from '../state/saved';

// --- Kinds --------------------------------------------------------------------
export const KINDS = {
  today: { name: 'Drink of the day', about: 'A new one every day' },
  tiles: { name: 'Shortcuts', about: 'Big buttons for what you use most' },
  drinks: { name: 'Drinks', about: 'Any group you like, under your own title' },
  drink: { name: 'One drink', about: 'Always in view' },
  shopping: { name: 'Shopping list', about: 'What is still to buy' },
  moods: { name: 'What sounds good?', about: 'Kinds of drinks, with pictures' },
  bases: { name: 'Pick a base', about: 'Gin, rum, whiskey and the others' },
} as const;
export type Kind = keyof typeof KINDS;
/** These make sense more than once. */
export const MANY: readonly Kind[] = ['drinks', 'drink'];

export const TILES = {
  random: 'Surprise me',
  can: 'What can I make?',
  scan: 'Read a menu',
  edit: 'Add your own',
  party: 'Plan a party',
  bar: 'My bar',
  list: 'Shopping list',
  lab: 'Ratio lab',
  learn: 'Learn',
  taste: 'Your taste',
  sky: 'Your sky',
} as const;
export type TileId = keyof typeof TILES;
/** Both are about alcohol, so the zero-proof side leaves them out. */
export const NOT_IN_ZERO: readonly TileId[] = ['scan', 'lab'];

/** Where the drink of the day comes from. */
export const TODAY = { auto: 'What I can make', all: 'Any drink', favorites: 'My favorites', new: 'Not tried yet' } as const;
export type TodayFrom = keyof typeof TODAY;

export const LOOKS = { cards: 'Cards', small: 'Small', list: 'List' } as const;
export type Look = keyof typeof LOOKS;

/** Groups that belong to the person, by the word that stands for them. */
export const YOURS = { ready: 'Ready to make', likely: 'You would probably like', favorites: 'Favorites', mine: 'Your recipes', recent: 'Recent' } as const;
/** Everything else to choose from, under its heading. A word that is in two of them, such as "creamy", counts as in startWith(). */
export const OTHERS: Record<string, Record<string, string>> = {
  Base: BASE_LABELS,
  Style: STYLE_LABELS,
  'Good for': { ...NEED_LABELS, light: 'Light on alcohol' },
  Taste: Object.fromEntries(Object.entries(TASTE_LABELS).filter(([word]) => !Object.hasOwn(STYLE_LABELS, word))),
};
const GROUPS: Record<string, string> = Object.assign({}, ...Object.values(OTHERS), YOURS) as Record<string, string>;
export const groupName = (word: string): string => GROUPS[word] ?? '';

export interface Widget {
  id: string;
  kind: Kind;
  /** The person's own title. */
  title?: string;
  /** Which drinks: a word from the groups, or for the drink of the day one from TODAY. */
  of?: string;
  look?: Look;
  /** How many drinks at most. */
  most?: number;
  tiles?: TileId[];
  /** The one drink. */
  drink?: string;
}

export const FEWEST = 3;
export const MOST = 20;
export const USUAL_MOST = 10;
const MAX_WIDGETS = 30;

/** How the page looks until someone changes it. Groups without drinks stay hidden. */
export const STANDARD: readonly Widget[] = [
  { id: 'today', kind: 'today', of: 'auto' },
  { id: 'tiles', kind: 'tiles', tiles: ['random', 'can', 'scan', 'party'] },
  { id: 'ready', kind: 'drinks', of: 'ready' },
  { id: 'likely', kind: 'drinks', of: 'likely' },
  { id: 'mine', kind: 'drinks', of: 'mine' },
  { id: 'favorites', kind: 'drinks', of: 'favorites' },
  { id: 'recent', kind: 'drinks', of: 'recent', look: 'small' },
  { id: 'moods', kind: 'moods' },
  { id: 'bases', kind: 'bases' },
];

/** The title a widget has without an own one. */
export const usualTitle = ({ kind, of }: Widget): string => (kind === 'drinks' ? groupName(of ?? '') : kind === 'drink' ? 'Your pick' : KINDS[kind].name);

// --- Checking what was saved ----------------------------------------------------
const is = <T extends object>(options: T, value: unknown): value is keyof T & string => typeof value === 'string' && Object.hasOwn(options, value);

/** Saved data and backups are never trusted. Returns null for "the standard page". */
export function sanitizeHome(input: unknown): Widget[] | null {
  if (!Array.isArray(input)) return null;
  const ids = new Set<string>();
  const once = new Set<Kind>();
  return input.slice(0, MAX_WIDGETS).flatMap((raw: unknown): Widget[] => {
    if (typeof raw !== 'object' || raw === null) return [];
    const { id, kind, title, of, look, most, tiles, drink } = raw as Record<string, unknown>;
    if (typeof id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(id) || ids.has(id) || !is(KINDS, kind)) return [];
    if (!MANY.includes(kind) && once.has(kind)) return [];
    if (kind === 'drinks' && !is(GROUPS, of)) return [];
    if (kind === 'drink' && (typeof drink !== 'string' || !/^[a-z0-9-]{1,60}$/.test(drink))) return [];
    ids.add(id);
    once.add(kind);
    const own = typeof title === 'string' ? title.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 40) : '';
    return [{
      id,
      kind,
      ...(own ? { title: own } : {}),
      ...(kind === 'today' ? { of: is(TODAY, of) ? of : 'auto' } : {}),
      ...(kind === 'tiles' ? { tiles: Array.isArray(tiles) ? [...new Set(tiles.filter((t): t is TileId => is(TILES, t)))] : [] } : {}),
      ...(kind === 'drink' ? { drink: drink as string } : {}),
      ...(kind === 'drinks' ? { of: of as string, look: is(LOOKS, look) ? look : 'cards', most: typeof most === 'number' && Number.isFinite(most) ? Math.round(Math.min(MOST, Math.max(FEWEST, most))) : USUAL_MOST } : {}),
    }];
  });
}

/** A copy of the list with one widget in another place. */
export function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(Math.max(0, Math.min(next.length, to)), 0, ...next.splice(from, 1));
  return next;
}

// --- Drink of the day -------------------------------------------------------------
/** With fewer than this, a bar would show the same drink every other day. */
const ENOUGH = 3;

/** The drinks to choose from. An empty group falls back to all of them. */
export function todayPool(from: string | undefined, recipes: Recipe[], ready: ReadonlySet<string>, favourites: readonly string[], tried: Readonly<Record<string, Verdict>>): { pool: Recipe[]; fromBar: boolean } {
  const liked = recipes.filter((r) => tried[r.id] !== 'no');
  const can = liked.filter((r) => ready.has(r.id));
  if ((from ?? 'auto') === 'auto' && can.length >= ENOUGH) return { pool: can, fromBar: true };
  const group = from === 'favorites' ? liked.filter((r) => favourites.includes(r.id)) : from === 'new' ? liked.filter((r) => !tried[r.id]) : liked;
  return { pool: group.length ? group : liked.length ? liked : recipes, fromBar: false };
}

/** A number that looks random, but is always the same for this day and this drink. */
function lot(day: number, id: string): number {
  let h = 2166136261 ^ Math.imul(day, 2654435761);
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Each drink draws a lot for the day, and the highest wins. So the choice stays when a
 * bottle is added to the shelf, unless one of the new drinks happens to win. The two weeks
 * before are drawn as well, because no drink should win on two days in a row.
 */
export function drinkOfTheDay(pool: readonly Recipe[], day: number): Recipe | undefined {
  let winner: Recipe | undefined;
  for (let d = day - (day % 14) - 14; d <= day; d++) {
    const others: readonly Recipe[] = pool.length > 1 ? pool.filter((r) => r !== winner) : pool;
    winner = others.reduce<Recipe | undefined>((best, r) => (best && lot(d, best.id) >= lot(d, r.id) ? best : r), undefined);
  }
  return winner;
}
