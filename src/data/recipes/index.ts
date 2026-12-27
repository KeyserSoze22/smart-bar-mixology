// ============================================================================
// RECIPE COLLECTION
// Joins every shelf into one list, sorted by name, plus a lookup by id. The zero-proof
// edition is built from one shelf, and the others do not ship with it at all.
// ============================================================================
import type { Recipe } from '../types';
import { agave } from './agave';
import { aperitif } from './aperitif';
import { brandy } from './brandy';
import { gin } from './gin';
import { rum } from './rum';
import { vodka } from './vodka';
import { whiskey } from './whiskey';
import { zero } from './zero';

export const RECIPES: Recipe[] = (__ZERO_EDITION__ ? [...zero] : [...gin, ...vodka, ...rum, ...agave, ...whiskey, ...brandy, ...aperitif, ...zero]).sort((a, b) =>
  a.name.localeCompare(b.name, 'en'),
);

export const RECIPE_BY_ID = new Map(RECIPES.map((recipe) => [recipe.id, recipe]));
