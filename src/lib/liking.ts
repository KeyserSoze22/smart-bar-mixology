// ============================================================================
// YOUR TASTE
// Guesses how much you would like a drink from the ones you have rated. It all happens
// here on the device, from "Have you tried it?" and your favorites.
//
// Workflow: every drink becomes a list of traits: its tastes, style, base, ingredients, and
// how strong, sweet, sour and bitter it is. Drinks that share rare traits count as alike. A
// drink's score is what you thought of the ones like it, with few ratings pulled toward the
// middle (kernel ridge regression). tests/unit/liking.test.ts measures it with made-up people.
// ============================================================================
import { ingredient } from '../data/ingredients';
import type { Recipe } from '../data/types';
import type { Verdict } from '../state/saved';
import { analyseRecipe } from './strength';

/** What each answer is worth. Most drinks are fine, so an unknown one starts a little above zero. */
const WORTH: Record<Verdict, number> = { great: 1, good: 0.4, no: -1 };
const FAVOURITE = 0.8;
const USUAL = 0.15;
/** How far a few ratings are pulled back to the middle. */
const CAUTION = 0.35;
/** Fewer ratings than this say nothing about a person. */
export const ENOUGH = 3;
const LATEST = 150;
/** From here on a drink is worth pointing out. */
const LIKELY = 0.42;

type Traits = Map<string, number>;
export interface Liking {
  recipe: Recipe;
  score: number;
  /** The drink they liked that is most like it. */
  because: Recipe | undefined;
}

/** Everything in the kitchen says little; a shared bitter aperitivo says a lot. */
const PLAIN = new Set(['simple-syrup', 'sugar', 'salt', 'water', 'soda-water', 'lemon-juice', 'lime-juice']);

/** How often drinks with an ingredient have each taste. Own drinks and menu guesses carry no tastes, so theirs come from this. */
type Tastes = Map<string, Map<string, number>>;
function tastesByIngredient(recipes: Recipe[]): Tastes {
  const all: Tastes = new Map();
  const count = new Map<string, number>();
  for (const { lines, taste } of recipes) {
    if (!taste.length) continue;
    for (const { id } of lines) {
      if (PLAIN.has(id)) continue;
      count.set(id, (count.get(id) ?? 0) + 1);
      const tastes = all.get(id) ?? new Map<string, number>();
      for (const t of taste) tastes.set(t, (tastes.get(t) ?? 0) + 1);
      all.set(id, tastes);
    }
  }
  for (const [id, tastes] of all) for (const [t, n] of tastes) tastes.set(t, n / count.get(id)!);
  return all;
}
function tastesOf(recipe: Recipe, byIngredient: Tastes): [string, number][] {
  if (recipe.taste.length) return recipe.taste.map((t) => [t, 1]);
  const known = recipe.lines.flatMap(({ id }) => byIngredient.get(id) ?? []);
  const names = new Set(known.flatMap((tastes) => [...tastes.keys()]));
  // The strongest hint counts: one bitter bottle makes a bitter drink.
  return [...names].map((t): [string, number] => [t, Math.max(...known.map((tastes) => tastes.get(t) ?? 0))]).filter(([, part]) => part >= 0.4);
}

const cache = new WeakMap<Recipe, Traits>();
function traitsOf(recipe: Recipe, byIngredient: Tastes): Traits {
  const before = cache.get(recipe);
  if (before) return before;
  const traits: Traits = new Map();
  for (const [taste, part] of tastesOf(recipe, byIngredient)) traits.set(`taste ${taste}`, part);
  traits.set(`style ${recipe.style}`, 0.8);
  traits.set(`base ${recipe.base}`, 0.9);
  for (const { id, optional } of recipe.lines) if (!PLAIN.has(id) && !optional) traits.set(`has ${id}`, ingredient(id).role === 'bitter' ? 0.7 : 0.5);
  const { finalOz, abv, sugar, acid, byRole } = analyseRecipe(recipe);
  const bitter = byRole.find((r) => r.role === 'bitter')?.oz ?? 0;
  // Scales: each number from "not at all" to "a lot", as two opposite traits.
  const scale = (name: string, value: number, much: number, weight: number) => {
    const part = Math.min(1, value / much);
    traits.set(`${name} high`, part * weight);
    traits.set(`${name} low`, (1 - part) * weight);
  };
  scale('strong', abv, 30, 0.9);
  scale('sweet', sugar / Math.max(1, finalOz), 4, 0.5);
  scale('sour', acid / Math.max(1, finalOz), 0.35, 0.5);
  scale('bitter', bitter / Math.max(1, finalOz), 0.25, 0.5);
  scale('long', finalOz, 8, 0.4);
  const length = Math.hypot(...traits.values());
  for (const [name, value] of traits) traits.set(name, value / length);
  cache.set(recipe, traits);
  return traits;
}

/** 0 for no more in common than any two drinks have, 1 for the same drink. */
function likeness(a: Traits, b: Traits): number {
  let sum = 0;
  for (const [name, value] of a) sum += value * (b.get(name) ?? 0);
  return Math.max(0, sum - 0.15) / 0.85;
}

/** Solves m·x = y for a symmetric, positive m. */
function solve(m: number[][], y: number[]): number[] {
  const n = y.length;
  const [a, x] = [m.map((row) => [...row]), [...y]];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const f = a[j]![i]! / a[i]![i]!;
      if (!f) continue;
      for (let k = i; k < n; k++) a[j]![k]! -= f * a[i]![k]!;
      x[j]! -= f * x[i]!;
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    for (let k = i + 1; k < n; k++) x[i]! -= a[i]![k]! * x[k]!;
    x[i]! /= a[i]![i]!;
  }
  return x;
}

export interface Judge {
  /** How many ratings it knows. */
  ratings: number;
  judge(recipe: Recipe): Liking;
  /** The drinks worth pointing out, best first. */
  picks(recipes: Recipe[], most: number): Liking[];
}

/** Learns from the ratings. Null while there are too few, or all say the same about nothing. */
export function learn(recipes: Recipe[], tried: Record<string, Verdict>, favourites: readonly string[]): Judge | null {
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const rated = new Map<Recipe, number>();
  for (const id of favourites) if (byId.has(id)) rated.set(byId.get(id)!, FAVOURITE);
  for (const [id, verdict] of Object.entries(tried)) {
    const recipe = byId.get(id);
    if (recipe) rated.set(recipe, verdict === 'no' ? WORTH.no : Math.max(WORTH[verdict], rated.get(recipe) ?? -1));
  }
  if (rated.size < ENOUGH) return null;
  const byIngredient = tastesByIngredient(recipes);
  const known = [...rated].slice(-LATEST).map(([other, worth]) => ({ other, worth, traits: traitsOf(other, byIngredient) }));
  const weights = solve(
    known.map((a, i) => known.map((b, j) => likeness(a.traits, b.traits) + (i === j ? CAUTION : 0))),
    known.map(({ worth }) => worth - USUAL),
  );
  const judge = (recipe: Recipe): Liking => {
    let score = USUAL;
    const mine = traitsOf(recipe, byIngredient);
    let because: { recipe: Recipe; part: number } | undefined;
    known.forEach(({ other, worth, traits }, i) => {
      const alike = likeness(mine, traits);
      score += weights[i]! * alike;
      // People compare drinks by the bottles they share, so those decide which one is named.
      const shared = recipe.lines.filter((l) => !PLAIN.has(l.id) && other.lines.some((o) => o.id === l.id)).length;
      const part = alike * worth * (1 + shared);
      if (other !== recipe && part > 0.1 && part > (because?.part ?? 0)) because = { recipe: other, part };
    });
    return { recipe, score, because: because?.recipe };
  };
  return {
    ratings: known.length,
    judge,
    picks: (list, most) =>
      list
        .filter((r) => !rated.has(r))
        .map(judge)
        .filter(({ score, because }) => score >= LIKELY && because)
        .sort((a, b) => b.score - a.score)
        .slice(0, most),
  };
}
