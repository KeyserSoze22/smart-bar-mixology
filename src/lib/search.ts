// ============================================================================
// SEARCH AND FILTERS
// Every word typed must match something: a name, another name for the drink,
// an ingredient, a style or a taste. Accents are ignored.
// ============================================================================
import { ingredient } from '../data/ingredients';
import { BASE_LABELS, STYLE_LABELS, TASTE_LABELS, type Need } from '../data/labels';
import type { Base, Recipe, Style, Taste } from '../data/types';
import { canBatch } from './batch';
import { analyseRecipe, strengthBand, type StrengthBand } from './strength';

export const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'“”"]/g, '')
    .toLowerCase();

interface Indexed {
  name: string;
  all: string;
}
const cache = new WeakMap<Recipe, Indexed>();

function indexOf(recipe: Recipe): Indexed {
  let entry = cache.get(recipe);
  if (!entry) {
    const name = fold([recipe.name, ...(recipe.aka ?? [])].join(' '));
    const rest = [BASE_LABELS[recipe.base], STYLE_LABELS[recipe.style], ...recipe.taste.map((t) => TASTE_LABELS[t]), ...recipe.lines.map((l) => ingredient(l.id).name)];
    entry = { name, all: `${name} ${fold(rest.join(' '))}` };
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
}

export const NO_FILTERS: Filters = { text: '', base: null, style: null, taste: null, strength: null, need: null, favourites: false };

const NEEDS: Record<Need, (recipe: Recipe) => boolean> = {
  // Sugar, water and optional extras do not count.
  few: (r) => r.lines.filter((l) => !l.optional && !['sugar', 'salt', 'water'].includes(l.id)).length <= 3,
  // Batches well: most of the drink can wait in a jug.
  crowd: (r) => canBatch(r) && !r.lines.some((l) => l.id === 'egg-white' || l.id === 'egg' || l.when === 'muddle'),
  noshaker: (r) => r.method === 'build' || r.method === 'stir' || r.method === 'hot',
};

export function filterRecipes(recipes: Recipe[], filters: Filters, favourites: ReadonlySet<string>): Recipe[] {
  const words = fold(filters.text).split(/\s+/).filter(Boolean);
  const found = recipes.filter((recipe) => {
    if (filters.base && recipe.base !== filters.base) return false;
    if (filters.style && recipe.style !== filters.style) return false;
    if (filters.taste && !recipe.taste.includes(filters.taste)) return false;
    if (filters.strength && strengthBand(analyseRecipe(recipe).alcoholGrams) !== filters.strength) return false;
    if (filters.need && !NEEDS[filters.need](recipe)) return false;
    if (filters.favourites && !favourites.has(recipe.id)) return false;
    return words.every((word) => indexOf(recipe).all.includes(word));
  });
  if (!words.length) return found;

  // Name matches first, then ingredient matches, each still alphabetical.
  const rank = (recipe: Recipe): number => {
    const { name } = indexOf(recipe);
    if (name.startsWith(words[0]!)) return 0;
    return words.every((word) => name.includes(word)) ? 1 : 2;
  };
  return found.sort((a, b) => rank(a) - rank(b));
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
