// ============================================================================
// SEARCH AND FILTERS
// Every word typed must match something: a name, another name for the drink,
// an ingredient, a style or a taste. Accents are ignored, common other words
// are understood ("mocktail", "triple sec"), and when nothing matches, closest()
// looks again and allows for typing mistakes.
// ============================================================================
import { ingredient } from '../data/ingredients';
import { BASE_LABELS, NEED_LABELS, STYLE_LABELS, TASTE_LABELS, type Need } from '../data/labels';
import { since } from '../data/originals';
import type { Base, Recipe, Style, Taste } from '../data/types';
import { canBatch } from './batch';
import { language, t as inLanguage } from './language';
import { analyseRecipe, STRENGTH_LABELS, strengthBand, type StrengthBand } from './strength';

export const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'“”"]/g, '')
    .toLowerCase();

/** Other words people use, turned into the ones this app uses. */
const SAME: [RegExp, string][] = [
  [/\bg ?(&|and|n|\+) ?t\b/g, 'gin tonic'],
  [/\b(triple sec|(?<!blue )curacao)\b/g, 'orange liqueur'],
  [/\bwhisky\b/g, 'whiskey'],
  [/\b(no alcohol|non[- ]?alcoholic|alcohol[- ]?free|mocktails?|virgin)\b/g, 'zero-proof'],
  [/\b(champagne|prosecco|cava|bubbly)\b/g, 'sparkling wine'],
  [/\bexpresso\b/g, 'espresso'],
  [/\bclub soda\b/g, 'soda water'],
  [/\b(sugar|bar) syrup\b/g, 'simple syrup'],
  [/\b(for (a )?(party|crowd)|pitcher|batch)\b/g, 'punch'],
  [/ ?& ?|\b(and|with|the|a|n)\b/g, ' '],
];
/** Small words that say nothing, in the other languages. */
const SMALL: Record<string, RegExp> = { es: /\b(con|de|del|y|e|el|la|los|las|un|una)\b/g };
export const normalize = (text: string): string => SAME.reduce((t, [from, to]) => t.replace(from, to), fold(text)).replace(SMALL[language()] ?? /$^/, ' ').replace(/\s+/g, ' ').trim();
/** A text in English and in the chosen language, because people search in either. */
export const both = (text: string): string => (language() === 'en' ? text : `${text} ${inLanguage(text)}`);

interface Indexed {
  name: string;
  all: string;
  words: string[];
}
let cache = new WeakMap<Recipe, Indexed>();
let cachedFor = language();

function indexOf(recipe: Recipe): Indexed {
  if (cachedFor !== language()) [cache, cachedFor] = [new WeakMap(), language()];
  let entry = cache.get(recipe);
  if (!entry) {
    const name = normalize([recipe.name, ...(recipe.aka ?? [])].join(' '));
    const rest = [BASE_LABELS[recipe.base], STYLE_LABELS[recipe.style], ...recipe.taste.map((t) => TASTE_LABELS[t]), ...recipe.lines.map((l) => ingredient(l.id).name)];
    const all = `${name} ${normalize(rest.map(both).join(' '))}`;
    entry = { name, all, words: [...new Set(all.split(/[\s,-]+/))] };
    cache.set(recipe, entry);
  }
  return entry;
}

export interface Filters {
  text: string;
  base: Base | null;
  style: Style | null;
  taste: Taste | null;
  strength: StrengthBand | null;
  need: Need | null;
  favourites: boolean;
  /** Only drinks the shelf can make right now. */
  ready: boolean;
  /** Only own recipes. */
  mine: boolean;
  sort: Sort;
}

export type Sort = 'name' | 'taste' | 'few' | 'light' | 'strong' | 'lean';
export const SORT_LABELS: Record<Sort, string> = { name: 'A to Z', taste: 'Your taste first', few: 'Fewest ingredients', light: 'Lightest first', strong: 'Strongest first', lean: 'Fewest calories' };

export const NO_FILTERS: Filters = { text: '', base: null, style: null, taste: null, strength: null, need: null, favourites: false, ready: false, mine: false, sort: 'name' };

/** The filters behind one word in the address: a spirit, a style, a taste, "ready"... */
export function startWith(word: string): Filters {
  const own = (labels: object) => Object.hasOwn(labels, word);
  if (word === 'ready') return { ...NO_FILTERS, ready: true };
  if (word === 'mine') return { ...NO_FILTERS, mine: true };
  if (word === 'for-you') return { ...NO_FILTERS, sort: 'taste' };
  if (word === 'favorites') return { ...NO_FILTERS, favourites: true };
  if (own(BASE_LABELS)) return { ...NO_FILTERS, base: word as Base };
  if (own(STYLE_LABELS)) return { ...NO_FILTERS, style: word as Style };
  if (own(NEED_LABELS)) return { ...NO_FILTERS, need: word as Need };
  if (own(TASTE_LABELS)) return { ...NO_FILTERS, taste: word as Taste };
  if (own(STRENGTH_LABELS)) return { ...NO_FILTERS, strength: word as StrengthBand };
  return NO_FILTERS;
}

const NEEDS: Record<Need, (recipe: Recipe) => boolean> = {
  original: (r) => since(r.id) !== undefined,
  // Sugar, water and optional extras do not count.
  few: (r) => r.lines.filter((l) => !l.optional && !['sugar', 'salt', 'water'].includes(l.id)).length <= 3,
  // Party drinks that can wait in a jug, with nothing fiddly per glass.
  crowd: (r) => ['tropical', 'highball', 'sparkling', 'margarita', 'minted'].includes(r.style) && canBatch(r) && !r.lines.some((l) => l.id === 'egg-white' || l.id === 'egg' || l.when === 'muddle'),
  noshaker: (r) => r.method === 'build' || r.method === 'stir' || r.method === 'hot',
};

const alcohol = (recipe: Recipe): number => analyseRecipe(recipe).alcoholGrams;
const ORDER: Record<Sort, ((a: Recipe, b: Recipe) => number) | null> = {
  name: null, // the list is already in this order
  taste: null, // Drinks.tsx does this one, because it depends on the person
  few: (a, b) => a.lines.length - b.lines.length,
  light: (a, b) => alcohol(a) - alcohol(b),
  strong: (a, b) => alcohol(b) - alcohol(a),
  lean: (a, b) => analyseRecipe(a).kcal - analyseRecipe(b).kcal,
};

const wordsIn = (text: string): string[] => normalize(text).split(' ').filter(Boolean);
const NOTHING: ReadonlySet<string> = new Set();

/** Everything except the text search. */
function passes(recipe: Recipe, filters: Filters, favourites: ReadonlySet<string>, ready: ReadonlySet<string>): boolean {
  if (filters.base && recipe.base !== filters.base) return false;
  if (filters.style && recipe.style !== filters.style) return false;
  if (filters.taste && !recipe.taste.includes(filters.taste)) return false;
  if (filters.strength && strengthBand(alcohol(recipe)) !== filters.strength) return false;
  if (filters.need && !NEEDS[filters.need](recipe)) return false;
  if (filters.ready && !ready.has(recipe.id)) return false;
  if (filters.mine && !recipe.custom) return false;
  return !(filters.favourites && !favourites.has(recipe.id));
}

export function filterRecipes(recipes: Recipe[], filters: Filters, favourites: ReadonlySet<string>, ready: ReadonlySet<string> = NOTHING): Recipe[] {
  const words = wordsIn(filters.text);
  const found = recipes.filter((recipe) => passes(recipe, filters, favourites, ready) && words.every((word) => indexOf(recipe).all.includes(word)));
  const order = ORDER[filters.sort];
  if (order) return found.sort(order);
  if (!words.length) return found;

  // Name matches first, then ingredient matches, each still alphabetical.
  const rank = (recipe: Recipe): number => {
    const { name } = indexOf(recipe);
    if (name.startsWith(words[0]!)) return 0;
    return words.every((word) => name.includes(word)) ? 1 : 2;
  };
  return found.sort((a, b) => rank(a) - rank(b));
}

// --- Typing mistakes --------------------------------------------------------
/** How many letters must be added, dropped, changed or swapped to match. */
export function distance(a: string, b: string): number {
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      row[j] = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j]!, before[j - 2]! + 1);
    }
    before = last;
    last = row;
  }
  return last[b.length]!;
}

/** Best matches for misspelled text. Short words must be right; long ones may be two letters off. */
export function closest(recipes: Recipe[], filters: Filters, favourites: ReadonlySet<string>, ready: ReadonlySet<string> = NOTHING): Recipe[] {
  const words = wordsIn(filters.text);
  const scored = recipes.flatMap((recipe) => {
    if (!passes(recipe, filters, favourites, ready)) return [];
    const index = indexOf(recipe);
    let total = 0;
    for (const word of words) {
      if (index.all.includes(word)) continue;
      const allowed = word.length < 4 ? 0 : word.length < 7 ? 1 : 2;
      const best = Math.min(...index.words.filter((w) => Math.abs(w.length - word.length) <= allowed).map((w) => distance(word, w)));
      if (best > allowed) return [];
      total += best + (index.name.split(' ').some((w) => distance(word, w) <= allowed) ? 0 : 5);
    }
    return [{ recipe, total }];
  });
  return scored.sort((a, b) => a.total - b.total).slice(0, 12).map((s) => s.recipe);
}

/** Drinks to try next: same style first, then shared base and tastes. */
export function similar(recipe: Recipe, recipes: Recipe[], limit = 4): Recipe[] {
  const score = (other: Recipe): number =>
    (other.style === recipe.style ? 3 : 0) + (other.base === recipe.base ? 2 : 0) + other.taste.filter((t) => recipe.taste.includes(t)).length;
  return recipes
    .filter((other) => other.id !== recipe.id)
    .sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name))
    .slice(0, limit);
}
