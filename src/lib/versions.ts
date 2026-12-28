// ============================================================================
// VERSIONS OF A DRINK
// A changed drink is saved next to the original, like another card on the same stack.
// One of them is the main one: lists, the home page and the dice show that card only.
// ============================================================================
import type { Recipe } from '../data/types';

/** The stack a recipe belongs to, named after the original. */
export const stackOf = (recipe: Recipe): string => recipe.from ?? recipe.id;

/** Every version of a drink, the original first. The original may be hidden or deleted. */
export const versionsOf = (recipe: Recipe, recipes: Recipe[]): Recipe[] =>
  recipes.filter((r) => stackOf(r) === stackOf(recipe)).sort((a, b) => Number(Boolean(a.from)) - Number(Boolean(b.from)));

/** The card on top: the chosen one if it is there, otherwise the original. */
export const topOf = (versions: Recipe[], main: Record<string, string>): Recipe => versions.find((r) => r.id === main[stackOf(r)]) ?? versions[0]!;

/** One card for each stack. It lies where the original was, so a Negroni stays under N. */
export function topCards(recipes: Recipe[], main: Record<string, string>): Recipe[] {
  if (!recipes.some((r) => r.from)) return recipes;
  const seen = new Set<string>();
  const originals = new Set(recipes.filter((r) => !r.from).map((r) => r.id));
  return recipes.flatMap((r) => {
    const stack = stackOf(r);
    // A version waits for its original to come by. Without one, the first version stands in.
    if (seen.has(stack) || (r.from && originals.has(stack))) return [];
    seen.add(stack);
    return [topOf(versionsOf(r, recipes), main)];
  });
}

/** "My Negroni", from the original's name and without a second "My". */
export function ownName(recipe: Recipe, recipes: Recipe[]): string {
  const { name } = recipes.find((r) => r.id === recipe.from) ?? recipe;
  return /^my /i.test(name) ? name : `My ${name}`.slice(0, 60);
}
