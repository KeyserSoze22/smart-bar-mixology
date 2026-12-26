// ============================================================================
// ONE SWAP AWAY
// Many classics are the same drink with one part changed: a Daiquiri with gin is a
// Gimlet, and a Negroni with bourbon is a Boulevardier. This finds those pairs from
// the recipes themselves, so a new recipe joins in without any list to maintain.
//
// Workflow: keep only the parts that make the ratio, compare each as a share of the
// drink, and accept another recipe when exactly one ingredient differs, both do the
// same job, and the proportions stay close.
// ============================================================================
import { ingredient } from '../data/ingredients';
import type { IngredientId, Recipe } from '../data/types';

export interface Swap {
  /** What this recipe uses, and what takes its place. */
  out: IngredientId;
  in: IngredientId;
  makes: Recipe;
}

/** How far a part may move, as a share of the whole drink, and still be "the same ratio". */
const CLOSE = 0.12;

/** The measured parts and their share of the drink. Dashes, garnishes and extras do not count. */
function shares(recipe: Recipe): Map<IngredientId, number> {
  const parts = recipe.lines.filter((l) => l.unit === 'oz' && !l.optional && ingredient(l.id).role !== 'accent');
  const total = parts.reduce((sum, l) => sum + l.amount, 0);
  const result = new Map<IngredientId, number>();
  for (const l of parts) result.set(l.id, (result.get(l.id) ?? 0) + l.amount / total);
  return result;
}

/** Herbs and fruit that flavor the drink. A Gimlet with rosemary is not a plain Gimlet. */
const fresh = (recipe: Recipe): string =>
  recipe.lines.filter((l) => !l.optional && ['leaf', 'sprig', 'slice', 'piece'].includes(l.unit)).map((l) => l.id).sort().join();

export function oneSwapAway(recipe: Recipe, recipes: Recipe[], limit = 4): Swap[] {
  const mine = shares(recipe);
  if (mine.size < 2) return [];
  return recipes
    .flatMap((other) => {
      if (other.id === recipe.id) return [];
      const theirs = shares(other);
      if (theirs.size !== mine.size || fresh(other) !== fresh(recipe)) return [];
      const [gone, ...moreGone] = [...mine.keys()].filter((id) => !theirs.has(id));
      const added = [...theirs.keys()].find((id) => !mine.has(id));
      if (!gone || !added || moreGone.length || ingredient(gone).role !== ingredient(added).role) return [];
      const apart = Math.max(...[...mine].map(([id, share]) => Math.abs(share - theirs.get(id === gone ? added : id)!)));
      return apart <= CLOSE ? [{ swap: { out: gone, in: added, makes: other }, apart }] : [];
    })
    .sort((a, b) => a.apart - b.apart || a.swap.makes.name.localeCompare(b.swap.makes.name, 'en'))
    .slice(0, limit)
    .map((found) => found.swap);
}
