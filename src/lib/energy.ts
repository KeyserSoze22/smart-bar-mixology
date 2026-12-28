// ============================================================================
// CALORIES
// Estimates the calories in a drink from its parts: 7 for each gram of alcohol, 4 for each
// gram of sugar, 2.5 for each gram of fruit acid, and a short list for whatever has fat,
// protein or starch as well. Garnishes and sugar rims are left out.
//
// The unit tests hold the results against published values: about 100 for a shot of
// spirits and about 165 for a Manhattan. Bottles differ, so the app always says "about".
// ============================================================================
import { ingredient, kindOf } from '../data/ingredients';
import type { IngredientId, Line } from '../data/types';
import { volumeOz } from './units';

const PER_GRAM = { alcohol: 6.93, sugar: 4, acid: 2.5 };
/** What one ounce of pure alcohol weighs, in grams. */
export const GRAMS_PER_OZ_ALCOHOL = 23.3;

/** Calories in one ounce that do not come from alcohol, sugar or acid. */
const MORE: Partial<Record<IngredientId, number>> = {
  cream: 100, milk: 13, butter: 204, 'vanilla-ice-cream': 68, 'irish-cream': 41, 'cream-of-coconut': 55, 'chocolate-sauce': 35, orgeat: 8, sugar: 97, lager: 3.4, stout: 0.7, 'egg-white': 16,
};
/** Calories in one piece, slice or cube. */
const EACH: Partial<Record<IngredientId, number>> = { egg: 72, 'egg-white': 17, 'sugar-cube': 16, strawberry: 4, blueberry: 0.8, cucumber: 1, orange: 5, lime: 8, lemon: 8, grapefruit: 8 };

export function calories(line: Line): number {
  const { abv, sugar = 0, acid = 0 } = ingredient(line.id);
  const kind = kindOf(line.id);
  const oz = volumeOz(line);
  if (!oz) return ['piece', 'slice', 'cube'].includes(line.unit) ? line.amount * (EACH[kind] ?? 0) : 0;
  return oz * ((abv / 100) * GRAMS_PER_OZ_ALCOHOL * PER_GRAM.alcohol + sugar * PER_GRAM.sugar + acid * PER_GRAM.acid + (MORE[kind] ?? 0));
}

/** To the nearest five: more would pretend to be exact. */
export const roundCalories = (kcal: number): number => Math.round(kcal / 5) * 5;
