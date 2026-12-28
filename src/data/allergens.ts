// ============================================================================
// ALLERGENS
// The common ones that an ingredient clearly contains, for the guests' menu. It is
// a help, not a guarantee: brands differ, so the menu always says to ask the host.
// ============================================================================
import { kindOf } from './ingredients';
import type { IngredientId } from './types';

const ALLERGENS: Partial<Record<IngredientId, string>> = {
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

export const allergensIn = (ids: IngredientId[]): string[] => [...new Set(ids.flatMap((id) => ALLERGENS[kindOf(id)] ?? []))];
