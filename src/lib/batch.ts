// ============================================================================
// BATCHING
// Scales one drink to a pitcher and works out how much water to add.
//
// Workflow: spirit, juice and syrup go in the jug; water replaces the melt you
// would get from shaking or stirring; bubbles, egg, herbs and floats are held
// back and added glass by glass.
// ============================================================================
import type { Line, Recipe } from '../data/types';
import { ingredient } from '../data/ingredients';
import { analyse } from './strength';
import { volumeOz } from './units';

export interface Batch {
  jug: Line[];
  perGlass: Line[];
  waterOz: number;
  jugOz: number;
  /** How long it keeps in the fridge, limited by the most fragile part. */
  keeps: string;
  /** It keeps for days, so it can be made well before a party. */
  early: boolean;
}

/** Whether a pitcher version makes sense at all. */
export const canBatch = (recipe: Recipe): boolean => recipe.method !== 'blend' && recipe.method !== 'hot' && batchLines(recipe).jug.length > 1;

function batchLines(recipe: Recipe): { jug: Line[]; perGlass: Line[] } {
  const jug: Line[] = [];
  const perGlass: Line[] = [];
  for (const line of recipe.lines) {
    const fragile = line.id === 'egg-white' || line.id === 'egg' || volumeOz(line) === 0;
    (line.when || fragile ? perGlass : jug).push(line);
  }
  return { jug, perGlass };
}

export function batch(recipe: Recipe, servings: number): Batch {
  const { jug, perGlass } = batchLines(recipe);
  const { mixOz, waterOz } = analyse(jug, recipe.method);
  const has = (test: (line: Line) => boolean) => jug.some(test);
  const keeps = has((l) => ingredient(l.id).aisle === 'dairy' || l.id === 'irish-cream')
    ? 'Best the same day because of the dairy.'
    : has((l) => ingredient(l.id).role === 'sour' || Boolean(ingredient(l.id).from))
      ? 'Best the same day; fresh citrus fades overnight.'
      : has((l) => ingredient(l.id).aisle === 'wine')
        ? 'Keeps about 2 weeks in the fridge.'
        : 'Keeps for weeks in the fridge or freezer.';
  return { jug, perGlass, waterOz: waterOz * servings, jugOz: (mixOz + waterOz) * servings, keeps, early: keeps.startsWith('Keeps') };
}
