// ============================================================================
// SAVED DATA SHAPE AND VALIDATION
// Everything the app remembers, and the gatekeeper that checks it.
//
// Saved data can be damaged, come from an older version, or arrive in a backup
// file somebody else made. sanitize() never trusts it: anything with the wrong
// type, an unknown ingredient or an absurd size is dropped, and the rest is kept.
// ============================================================================
import { LANGUAGES, type Language } from '../lib/language';
import { ALLERGEN_LABELS, type Allergen } from '../data/allergens';
import { AISLE_LABELS, ingredient, INGREDIENTS, isFizzy, isIngredient as known, setOwnItems } from '../data/ingredients';
import { GLASSES } from '../data/glassware';
import { BASE_LABELS, METHOD_LABELS, STYLE_LABELS } from '../data/labels';
import type { GarnishArt, Line, OwnItem, Recipe } from '../data/types';
import { CURRENCIES, currencyOf, packOf, type Currency, type Prices } from '../lib/cost';
import { distinctItems } from '../lib/items';
import type { Region } from '../lib/strength';
import type { UnitSystem } from '../lib/units';
import { sanitizeHome, type Widget } from '../lib/widgets';

export type Theme = 'auto' | 'light' | 'dark';
/** What you thought of a drink you have tried. */
export type Verdict = 'no' | 'good' | 'great';

/** Screens the app can open with. The empty word is Home. */
export const STARTS = { '': 'Home', random: 'A random drink', scan: 'Scan', bar: 'My bar', list: 'Shopping list' } as const;
export type Start = keyof typeof STARTS;

/** What the random button chooses from. */
export type Pick = 'all' | 'ready' | 'new';

/** Themes. The first is what everyone starts with. */
export const LOOKS = { cosmic: 'Classic Cosmic', pixel: 'Pixel', noir: 'Neon Noir' } as const;
export type Look = keyof typeof LOOKS;
export type TextSize = 'small' | 'normal' | 'large' | 'largest';
/** The most a recipe can open with. */
export const MOST_SERVINGS = 12;
/** The ends of the strength slider, in grams of alcohol. The upper end means any strength. */
export const GRAMS = { least: 7, any: 31 };

export interface Settings {
  /** English unless changed here, whatever the device says. */
  language: Language;
  units: UnitSystem;
  region: Region;
  currency: Currency;
  look: Look;
  /** Dark, light, or as the device. Neon Noir is always dark. */
  theme: Theme;
  textSize: TextSize;
  /** Less animation, whatever the device says. A device that asks for less always gets it. */
  lessMotion: boolean;
  /** The stars and clouds of light behind every screen. */
  sky: boolean;
  /** Whether a swipe on a recipe opens another drink. The Random tab always swipes. */
  swipe: boolean;
  /** Whether "Start mixing" goes to the next step when a timer ends. */
  goOn: boolean;
  /** Whether opened and randomly picked drinks are kept for the next visit. */
  remember: boolean;
  /** Drinks with more grams of alcohol than this are left out of lists and random picks. */
  strongest: number | null;
  /** How many drinks a recipe shows amounts for when it opens. */
  servings: number;
  keepAwake: boolean;
  haptics: boolean;
  /** A short tone when a timer ends. */
  sound: boolean;
  /** Phone apps only: fetch newer versions from the app's own website. */
  autoUpdate: boolean;
  /** Whether drinks show their calories. */
  calories: boolean;
  /** Whether ingredients name a product or two as an example. */
  brands: boolean;
  /** Drinks that need one of these are left out of lists and random picks. */
  avoid: Allergen[];
  /** The screen the app opens with. */
  start: Start;
  /** How the list of all drinks looks. */
  view: 'list' | 'cards';
  /** Whether the home page still offers to install the app. */
  offer: boolean;
  /** null until the first-run question is answered. */
  show: null | 'all' | 'zero';
}

export interface Saved {
  version: 1;
  have: string[];
  favourites: string[];
  /** Last drinks opened, newest first. */
  recent: string[];
  /** Drinks the random button picked, newest first, each one once. */
  rolled: string[];
  pick: Pick;
  /** On the shelf, but nearly empty. */
  low: string[];
  /** Used up: no longer on the shelf, and to be bought again. */
  out: string[];
  menu: { id: string; servings: number }[];
  ticked: string[];
  extras: string[];
  custom: Recipe[];
  /** Ingredients the person added. */
  items: OwnItem[];
  /** Drink -> the version of it that lists show. Only when it is not the original. */
  main: Record<string, string>;
  notes: Record<string, string>;
  /** Recipes tried, oldest first. One entry each, however often it is made. */
  tried: Record<string, Verdict>;
  /** What the person paid for things, by ingredient. */
  prices: Prices;
  /** Title of the party menu. */
  party: string;
  /** How many people come, and how many drinks to plan for each. */
  guests: number;
  each: number;
  /** The home page as the person arranged it. null is the standard one. */
  home: Widget[] | null;
  settings: Settings;
}

/** Limits for planning a party. */
export const GUESTS = { least: 1, most: 50 };
export const EACH = { least: 1, most: 5 };

export const EMPTY: Saved = {
  version: 1,
  have: [],
  low: [],
  out: [],
  favourites: [],
  recent: [],
  rolled: [],
  pick: 'all',
  menu: [],
  ticked: [],
  extras: [],
  custom: [],
  items: [],
  main: {},
  notes: {},
  tried: {},
  prices: {},
  party: '',
  guests: 6,
  each: 3,
  home: null,
  settings: { language: 'en', units: 'oz', region: 'us', currency: 'USD', look: 'cosmic', theme: 'dark', textSize: 'normal', lessMotion: false, sky: true, swipe: true, goOn: true, remember: true, strongest: null, servings: 1, keepAwake: false, haptics: true, sound: true, autoUpdate: true, calories: true, brands: true, avoid: [], start: '', view: 'list', offer: true, show: null },
};

export const MAX_RECENT = 8;
/** Room for every recipe and hundreds of the person's own. */
export const MAX_ROLLED = 1000;

/** First-run units, drink sizes and money for the person's own country. */
export function localSettings(language: string): Settings {
  const country = /-([A-Z]{2})\b/.exec(language)?.[1];
  return {
    ...EMPTY.settings,
    units: !country || country === 'US' ? 'oz' : 'ml',
    currency: currencyOf(country),
    region: country === 'GB' ? 'uk' : country === 'AU' || country === 'NZ' ? 'au' : 'us',
  };
}

// --- Small checkers ---------------------------------------------------------
type Unknown = Record<string, unknown>;
const isObject = (v: unknown): v is Unknown => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Invisible characters, and those that reverse the reading order and so can disguise a name. Lines and tabs stay. */
const HIDDEN = /(?![\n\t])\p{Cc}|[\u202a-\u202e\u2066-\u2069]/gu;
const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max * 2).replace(HIDDEN, '').slice(0, max) : '');
const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);
const strings = (v: unknown, maxItems: number, maxLength = 80): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0).map((x) => x.slice(0, maxLength)))].slice(0, maxItems) : [];
const number = (v: unknown, min: number, max: number, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback);

const UNITS = ['oz', 'dash', 'drop', 'barspoon', 'tsp', 'pinch', 'leaf', 'sprig', 'slice', 'piece', 'cube', 'scoop'] as const;
const TIMINGS = ['muddle', 'top', 'float', 'sink', 'rinse', 'side'] as const;
export const ART: readonly GarnishArt[] = ['none', 'lime', 'lemon', 'orange', 'grapefruit', 'peel', 'cherry', 'mint', 'olive', 'celery', 'pineapple', 'berry', 'strawberry', 'cucumber', 'dust', 'beans', 'chili', 'basil', 'rosemary', 'cinnamon'];
const VERDICTS = ['no', 'good', 'great'] as const satisfies readonly Verdict[];
const RIMS = ['salt', 'chili', 'sugar'] as const;
/** What a drink's id looks like. */
const ID = /^[a-z0-9-]{1,60}$/;
const ids = (v: unknown, most: number): string[] => strings(v, most * 2).filter((id) => ID.test(id)).slice(0, most);
const keys = <T extends string>(o: Record<T, unknown>): T[] => Object.keys(o) as T[];

/** Checks one of the user's own ingredients. Returns null if it cannot be used. */
export function sanitizeItem(input: unknown): OwnItem | null {
  if (!isObject(input)) return null;
  const [id, name] = [text(input.id, 60), text(input.name, 60).replace(/[\p{Cc}\p{Cf}]/gu, '').trim()];
  if (!/^x-[a-z0-9-]{1,50}$/.test(id) || !/[\p{L}\p{N}]/u.test(name)) return null;
  const like = text(input.like, 60);
  return {
    id,
    name,
    aisle: oneOf(input.aisle, keys(AISLE_LABELS), 'pantry'),
    abv: number(input.abv, 0, 95, 0),
    ...(Object.hasOwn(INGREDIENTS, like) ? { like: like as NonNullable<OwnItem['like']> } : {}),
    ...(input.fizzy === true ? { fizzy: true } : {}),
  };
}

/** Checks one of the user's own recipes. Returns null if it cannot be used. */
export function sanitizeRecipe(input: unknown): Recipe | null {
  if (!isObject(input)) return null;
  const name = text(input.name, 60).trim();
  const id = text(input.id, 60);
  if (!name || !/^my-[a-z0-9-]+$/.test(id) || !Array.isArray(input.lines)) return null;

  const from = text(input.from, 60);

  const lines = input.lines.slice(0, 20).flatMap((raw): Line[] => {
    if (!isObject(raw) || typeof raw.id !== 'string' || !known(raw.id)) return [];
    const line: Line = { id: raw.id as Line['id'], amount: number(raw.amount, 0.01, 64, 1), unit: oneOf(raw.unit, UNITS, 'oz') };
    if (TIMINGS.includes(raw.when as never)) line.when = raw.when as Line['when'];
    if (raw.optional === true) line.optional = true;
    return [line];
  });
  if (!lines.length) return null;

  // Never shake, stir or blend anything fizzy: add it at the end instead.
  const method = oneOf(input.method, keys(METHOD_LABELS), 'shake');
  if (method !== 'build') for (const line of lines) if (isFizzy(line.id) && (!line.when || line.when === 'muddle')) line.when = 'top';

  // "Alcohol-free" is decided by what is in the glass, not by what the file claims.
  const base = oneOf(input.base, keys(BASE_LABELS), 'aperitif');
  const alcohol = lines.some((l) => ingredient(l.id).abv > 0);

  const colors = strings(input.colors, 4).filter((c) => /^#[0-9a-f]{6}$/i.test(c));
  return {
    id,
    name,
    custom: true,
    ...(ID.test(from) && from !== id ? { from } : {}),
    base: !alcohol ? 'none' : base === 'none' ? 'aperitif' : base,
    style: oneOf(input.style, keys(STYLE_LABELS), 'sour'),
    method,
    glass: oneOf(input.glass, keys(GLASSES), 'rocks'),
    ice: oneOf(input.ice, ['none', 'cubes', 'large', 'crushed', 'blended'] as const, 'cubes'),
    taste: [],
    lines,
    garnish: text(input.garnish, 80) || 'None',
    blurb: text(input.blurb, 400),
    why: '',
    colors: colors.length ? colors : ['#d9a45c', '#ecc890'],
    art: oneOf(input.art, ART, 'none'),
    ...(input.foam === true ? { foam: true } : {}),
    ...(RIMS.includes(input.rim as never) ? { rim: input.rim as Recipe['rim'] } : {}),
    ref: 'house',
  };
}

/**
 * Turns anything into valid saved data. The own ingredients come first and count from then
 * on, because the shelf, the prices and the recipes are checked against them. Data from before 5.2 has no
 * currency, so it gets the local one.
 */
export function sanitize(input: unknown, currency: Currency = 'USD'): Saved {
  const items = isObject(input) && Array.isArray(input.items) ? distinctItems([...new Map(input.items.slice(0, 300).flatMap((i) => sanitizeItem(i) ?? []).map((i) => [i.id, i])).values()]) : [];
  setOwnItems(items);
  if (!isObject(input)) return structuredClone(EMPTY);
  const s = isObject(input.settings) ? input.settings : {};
  const notes: Record<string, string> = {};
  if (isObject(input.notes)) {
    for (const [id, note] of Object.entries(input.notes).slice(0, 1000)) {
      // Own keys only, so a crafted "__proto__" entry cannot do anything.
      if (ID.test(id) && text(note, 2000)) notes[id] = text(note, 2000);
    }
  }
  const tried: Record<string, Verdict> = {};
  if (isObject(input.tried)) {
    for (const [id, verdict] of Object.entries(input.tried).slice(0, 1000)) {
      if (ID.test(id) && VERDICTS.includes(verdict as never)) tried[id] = verdict as Verdict;
    }
  }
  const main: Record<string, string> = {};
  if (isObject(input.main)) {
    for (const [id, version] of Object.entries(input.main).slice(0, 500)) {
      if (ID.test(id) && typeof version === 'string' && ID.test(version)) main[id] = version;
    }
  }
  const prices: Prices = {};
  if (isObject(input.prices)) {
    for (const [id, price] of Object.entries(input.prices).slice(0, 500)) {
      if (!known(id) || !packOf(id) || !isObject(price) || number(price.paid, 0, 1e6, 0) <= 0) continue;
      prices[id] = { paid: number(price.paid, 0, 1e6, 0), ...(typeof price.oz === 'number' && price.oz > 0 ? { oz: number(price.oz, 0.1, 1000, 1) } : {}) };
    }
  }
  const have = strings(input.have, 500).filter(known);
  return {
    version: 1,
    have,
    low: strings(input.low, 500).filter((id) => have.includes(id)),
    out: strings(input.out, 500).filter((id) => known(id) && !have.includes(id)),
    favourites: ids(input.favourites, 1000),
    recent: ids(input.recent, MAX_RECENT),
    rolled: ids(input.rolled, MAX_ROLLED),
    pick: oneOf(input.pick, ['all', 'ready', 'new'] as const, 'all'),
    menu: Array.isArray(input.menu)
      ? input.menu.slice(0, 60).flatMap((m) => (isObject(m) && ID.test(text(m.id, 60)) ? [{ id: text(m.id, 60), servings: Math.round(number(m.servings, 1, 99, 1)) }] : []))
      : [],
    ticked: strings(input.ticked, 500),
    extras: [...new Set(strings(input.extras, 100, 60).map((x) => text(x, 60)).filter(Boolean))],
    custom: Array.isArray(input.custom) ? input.custom.slice(0, 500).flatMap((r) => sanitizeRecipe(r) ?? []) : [],
    items,
    main,
    notes,
    tried,
    prices,
    party: text(input.party, 40),
    guests: Math.round(number(input.guests, GUESTS.least, GUESTS.most, EMPTY.guests)),
    each: Math.round(number(input.each, EACH.least, EACH.most, EMPTY.each)),
    home: sanitizeHome(input.home),
    settings: {
      language: oneOf(s.language, keys(LANGUAGES), 'en'),
      units: oneOf(s.units, ['oz', 'ml', 'cl'] as const, 'oz'),
      region: oneOf(s.region, ['us', 'uk', 'au'] as const, 'us'),
      currency: oneOf(s.currency, CURRENCIES, currency),
      look: oneOf(s.look, keys(LOOKS), 'cosmic'),
      theme: oneOf(s.theme, ['auto', 'light', 'dark'] as const, 'dark'),
      textSize: oneOf(s.textSize, ['small', 'normal', 'large', 'largest'] as const, 'normal'),
      lessMotion: s.lessMotion === true,
      sky: s.sky !== false,
      swipe: s.swipe !== false,
      goOn: s.goOn !== false,
      remember: s.remember !== false,
      strongest: typeof s.strongest === 'number' && s.strongest >= GRAMS.least && s.strongest < GRAMS.any ? s.strongest : null,
      servings: Number.isInteger(s.servings) ? Math.min(MOST_SERVINGS, Math.max(1, s.servings as number)) : 1,
      keepAwake: s.keepAwake === true,
      haptics: s.haptics !== false,
      sound: s.sound !== false,
      autoUpdate: s.autoUpdate !== false,
      calories: s.calories !== false,
      brands: s.brands !== false,
      avoid: strings(s.avoid, 20).filter((a): a is Allergen => Object.hasOwn(ALLERGEN_LABELS, a)),
      start: oneOf(s.start, keys(STARTS), ''),
      offer: s.offer !== false,
      view: oneOf(s.view, ['list', 'cards'] as const, 'list'),
      show: s.show === 'all' || s.show === 'zero' ? s.show : null,
    },
  };
}
