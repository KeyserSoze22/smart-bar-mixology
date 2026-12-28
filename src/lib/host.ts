// ============================================================================
// PLANNING A PARTY
// Picks drinks that suit a group, shares out how many of each to make, and says what
// can be done before the guests arrive.
//
// Workflow
//   1. suggest() finds one drink for each part of a good menu: something with bubbles,
//      something sour, something without alcohol. What the shelf can make comes first,
//      then what needs the fewest new bottles.
//   2. share() turns "18 drinks" into whole drinks, in the proportions chosen so far.
//   3. ahead() sorts the work into the day before, the day itself and the glass.
// ============================================================================
import { ingredient, isFizzy } from '../data/ingredients';
import { since } from '../data/originals';
import type { Recipe } from '../data/types';
import { batch, canBatch } from './batch';
import type { Judge } from './liking';
import { matchRecipe } from './match';
import { allZero } from './party';
import type { MenuEntry } from './shopping';
import { volumeOz, type UnitSystem } from './units';

// --- The menu ---------------------------------------------------------------
/** Parts of a good menu, in the order they are filled. */
export const PARTS = { bubbles: 'With bubbles', sour: 'Fresh and sour', zero: 'Without alcohol', strong: 'Short and strong', fruity: 'Fruity' } as const;
export type Part = keyof typeof PARTS;
/** Without alcohol, the third part and the strong one have nothing to add. */
export const partsFor = (zero: boolean): Part[] => (Object.keys(PARTS) as Part[]).filter((p) => !zero || !['zero', 'strong'].includes(p));
export const MOST_DRINKS = 6;

const isZero = (r: Recipe): boolean => allZero([r]);
const hasFizz = (r: Recipe): boolean => r.lines.some((l) => isFizzy(l.id));
const FITS: Record<Part, (r: Recipe) => boolean> = {
  bubbles: hasFizz,
  sour: (r) => !hasFizz(r) && r.style !== 'tropical' && r.lines.some((l) => ingredient(l.id).role === 'sour'),
  zero: isZero,
  strong: (r) => r.style === 'stirred',
  fruity: (r) => r.taste.includes('fruity') || r.style === 'tropical',
};
/** Whether a drink fills a part. With alcohol about, the alcohol-free one only counts as that. */
const fits = (part: Part, r: Recipe, zero: boolean): boolean => FITS[part](r) && isZero(r) === (zero || part === 'zero');

/** Hot, blended and egg drinks are made one at a time, so the host never leaves the kitchen. */
const easy = (r: Recipe): boolean => r.method !== 'hot' && r.method !== 'blend' && r.style !== 'savory' && r.lines.length <= 6 && !r.lines.some((l) => l.id === 'egg' || l.id === 'egg-white');

export interface Taste {
  recipes: readonly Recipe[];
  have: ReadonlySet<string>;
  /** Already on the menu. What they need is bought anyway. */
  chosen: readonly Recipe[];
  /** Turned down before. */
  seen: ReadonlySet<string>;
  zero: boolean;
  judge: Judge | null;
}

/** The part a drink on the menu fills, so that another can take its place. */
export const partOf = (recipe: Recipe, zero: boolean): Part | undefined => partsFor(zero).find((p) => fits(p, recipe, zero));

/** What the menu still lacks. When it has everything, it starts over with bubbles. */
export function nextPart(chosen: readonly Recipe[], zero: boolean): Part {
  const parts = partsFor(zero);
  const filled = chosen.map((r) => partOf(r, zero));
  return parts.find((p) => !filled.includes(p)) ?? parts[chosen.length % parts.length]!;
}

/** The best drink for one part of the menu. Undefined when every one was seen. */
export function suggest(part: Part, { recipes, have, chosen, seen, zero, judge }: Taste): Recipe | undefined {
  const bought = new Set([...have, ...chosen.flatMap((r) => matchRecipe(r, have).missing)]);
  let best: { recipe: Recipe; score: number } | undefined;
  for (const recipe of recipes) {
    if (seen.has(recipe.id) || chosen.some((c) => c.id === recipe.id) || !easy(recipe) || !fits(part, recipe, zero)) continue;
    const { missing, swaps } = matchRecipe(recipe, bought);
    const score = -2 * missing.length - 0.7 * swaps.length - 0.3 * recipe.lines.length + (since(recipe.id) ? 0.6 : 0) + (canBatch(recipe) ? 0.5 : 0) + (judge ? 1.5 * judge.judge(recipe).score : 0);
    if (!best || score > best.score) best = { recipe, score };
  }
  return best?.recipe;
}

// --- How many ---------------------------------------------------------------
const MOST_OF_ONE = 99;

/** Shares out whole drinks by weight, at least one of each. They add up to the total. */
export function share(weights: readonly number[], total: number): number[] {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const exact = weights.map((w) => (w / sum) * total);
  const whole = exact.map((x) => Math.max(1, Math.floor(x)));
  let left = total - whole.reduce((a, b) => a + b, 0);
  // The largest remainders get what is left over.
  for (const i of exact.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0]).map(([, i]) => i)) {
    if (left <= 0) break;
    whole[i]! += 1;
    left -= 1;
  }
  return whole.map((n) => Math.min(MOST_OF_ONE, n));
}

/** Between one and two pounds each, as the guide says. */
export const iceFor = (guests: number, units: UnitSystem): number => Math.ceil(guests * (units === 'oz' ? 1.5 : 0.7));

// --- Before they arrive -----------------------------------------------------
export interface Ahead {
  /** Syrups to make or buy, in ounces. */
  syrups: { id: string; oz: number }[];
  /** Pitchers that keep, for the day before. */
  early: Recipe[];
  /** Fruit to squeeze. */
  squeeze: { id: string; count: number }[];
  /** Pitchers with fresh juice, for the same day. */
  sameDay: Recipe[];
  /** Bubbles, for the last moment. */
  bubbles: string[];
  /** Drinks that cannot be made in a pitcher. */
  single: Recipe[];
}

export function ahead(menu: readonly MenuEntry[]): Ahead {
  const syrups = new Map<string, number>();
  const fruit = new Map<string, number>();
  const bubbles = new Set<string>();
  for (const { recipe, servings } of menu) {
    for (const line of recipe.lines) {
      if (line.optional) continue;
      const item = ingredient(line.id);
      const oz = volumeOz(line) * servings;
      if (item.aisle === 'syrups') syrups.set(line.id, (syrups.get(line.id) ?? 0) + oz);
      if (item.from) fruit.set(item.from.id, (fruit.get(item.from.id) ?? 0) + oz / item.from.perPieceOz);
      if (isFizzy(line.id)) bubbles.add(line.id);
    }
  }
  const drinks = menu.map((m) => m.recipe);
  const jugs = drinks.filter(canBatch);
  return {
    syrups: [...syrups].map(([id, oz]) => ({ id, oz: Math.ceil(oz) })),
    early: jugs.filter((r) => batch(r, 1).early),
    squeeze: [...fruit].map(([id, count]) => ({ id, count: Math.ceil(count - 0.01) })),
    sameDay: jugs.filter((r) => !batch(r, 1).early),
    bubbles: [...bubbles],
    single: drinks.filter((r) => !canBatch(r)),
  };
}
