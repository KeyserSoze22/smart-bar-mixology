// ============================================================================
// RECIPE LINE PARSER
// Recipes are written as short text so a bartender can read them:
//
//   'gin 2, lemon-juice 0.75, mint 8 leaf @muddle, soda-water 2 @top, egg-white 1 ?'
//
//   id amount [unit] [@timing] [?]      unit defaults to oz, ? means optional
//
// The parser throws on anything it does not recognise, so a typo fails the
// build instead of reaching a glass.
// ============================================================================
import { INGREDIENTS } from './ingredients';
import type { IngredientId, Line, Timing, Unit } from './types';

const UNITS: readonly Unit[] = ['oz', 'dash', 'drop', 'barspoon', 'tsp', 'pinch', 'leaf', 'sprig', 'slice', 'piece', 'cube', 'scoop'];
const TIMINGS: readonly Timing[] = ['muddle', 'top', 'float', 'sink', 'rinse', 'side'];

export function pour(spec: string): Line[] {
  return spec.split(',').map((part) => {
    const [id, amountText, ...rest] = part.trim().split(/\s+/);
    const amount = Number(amountText);
    if (!id || !(id in INGREDIENTS)) throw new Error(`Unknown ingredient "${id}" in "${spec}"`);
    if (!(amount > 0)) throw new Error(`Bad amount "${amountText}" in "${spec}"`);

    const line: Line = { id: id as IngredientId, amount, unit: 'oz' };
    for (const word of rest) {
      if (word === '?') line.optional = true;
      else if (word.startsWith('@') && TIMINGS.includes(word.slice(1) as Timing)) line.when = word.slice(1) as Timing;
      else if (UNITS.includes(word as Unit)) line.unit = word as Unit;
      else throw new Error(`Unknown word "${word}" in "${spec}"`);
    }
    return line;
  });
}

/** What a recipe file contains: the same as Recipe, but with text lines. */
export type Draft = Omit<import('./types').Recipe, 'lines' | 'base'> & { pour: string };

/** Turns one file of drafts into full recipes that share a base spirit. */
export const shelf = (base: import('./types').Base, drafts: Draft[]): import('./types').Recipe[] =>
  drafts.map(({ pour: spec, ...rest }) => ({ ...rest, base, lines: pour(spec) }));
