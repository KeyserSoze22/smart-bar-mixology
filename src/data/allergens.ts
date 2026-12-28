// ============================================================================
// ALLERGENS
// The common ones that an ingredient clearly contains, for the guests' menu. It is
// a help, not a guarantee: brands differ, so the menu always says to ask the host.
// ============================================================================
import { kindOf } from './ingredients';
import type { IngredientId, Recipe } from './types';

/** What someone can leave out in Settings, and its name there. */
export const ALLERGEN_LABELS = { egg: 'Egg', milk: 'Milk and cream', nuts: 'Nuts', coconut: 'Coconut', fish: 'Fish', gluten: 'Gluten' } as const;
export type Allergen = keyof typeof ALLERGEN_LABELS;

const ALLERGENS: Partial<Record<IngredientId, Allergen>> = {
  'egg-white': 'egg',
  egg: 'egg',
  cream: 'milk',
  milk: 'milk',
  butter: 'milk',
  'vanilla-ice-cream': 'milk',
  'irish-cream': 'milk',
  orgeat: 'nuts',
  amaretto: 'nuts',
  falernum: 'nuts',
  'cream-of-coconut': 'coconut',
  'coconut-rum': 'coconut',
  worcestershire: 'fish',
  stout: 'gluten',
  lager: 'gluten',
};

/** Whether a drink needs something the person leaves out. An optional line does not count: it can be skipped. */
export const needsAny = (recipe: Recipe, avoid: readonly Allergen[]): boolean => avoid.length > 0 && allergensIn(recipe.lines.filter((l) => !l.optional).map((l) => l.id)).some((a) => avoid.includes(a));

export const allergensIn = (ids: IngredientId[]): Allergen[] => [...new Set(ids.flatMap((id) => ALLERGENS[kindOf(id)] ?? []))];
