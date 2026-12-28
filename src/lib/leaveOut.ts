// ============================================================================
// DRINKS LEFT OUT in Settings: by ingredient, and by strength
// Lists and random picks skip them. A search by name still finds every drink, and a
// person's own recipes always stay.
// ============================================================================
import { needsAny } from '../data/allergens';
import type { Recipe } from '../data/types';
import type { Settings } from '../state/saved';
import { analyseRecipe } from './strength';

export type LeaveOut = Pick<Settings, 'avoid' | 'strongest'>;

export const isLeftOut = (recipe: Recipe, { avoid, strongest }: LeaveOut): boolean =>
  !recipe.custom && (needsAny(recipe, avoid) || (strongest !== null && analyseRecipe(recipe).alcoholGrams > strongest));
