// ============================================================================
// WHAT CAN I MAKE?
// Compares recipes with the ingredients a person has.
//
// Fresh juice counts as its fruit (owning limes means having lime juice), and
// staples such as sugar, salt and water are always assumed.
// ============================================================================
import { INGREDIENTS, ingredient, standIns } from '../data/ingredients';
import type { Recipe } from '../data/types';

/** The id you would actually buy: "lime-juice" becomes "lime". */
export const shelfId = (id: string): string => ingredient(id).from?.id ?? id;

export interface Match {
  status: 'ready' | 'swap' | 'missing';
  missing: string[];
  swaps: { need: string; use: string }[];
}

const has = (have: ReadonlySet<string>, id: string): boolean => Boolean(ingredient(id).staple) || have.has(shelfId(id));

/** Plain syrup for brown sugar syrup is close enough. Honey or vanilla is the point of a drink, so those still count. */
export const matters = ({ need, use }: Match['swaps'][number]): boolean => !(need === 'demerara-syrup' && use === 'simple-syrup');

export function matchRecipe(recipe: Recipe, have: ReadonlySet<string>): Match {
  const missing: string[] = [];
  const swaps: Match['swaps'] = [];
  for (const line of recipe.lines) {
    if (line.optional || has(have, line.id)) continue;
    const use = [...standIns(line.id, shelfId(line.id)), ...(ingredient(line.id).subs ?? [])].find((sub) => has(have, sub));
    if (use) swaps.push({ need: line.id, use });
    else if (!missing.includes(shelfId(line.id))) missing.push(shelfId(line.id));
  }
  return { status: missing.length ? 'missing' : swaps.some(matters) ? 'swap' : 'ready', missing, swaps };
}

export interface NextBuy {
  id: string;
  unlocks: Recipe[];
}

/** Single purchases that unlock the most drinks, best first. */
export function bestNextBuys(recipes: Recipe[], have: ReadonlySet<string>, limit = 5): NextBuy[] {
  const unlocks = new Map<string, Recipe[]>();
  for (const recipe of recipes) {
    const { missing } = matchRecipe(recipe, have);
    if (missing.length !== 1) continue;
    const id = missing[0]!;
    unlocks.set(id, [...(unlocks.get(id) ?? []), recipe]);
  }
  return [...unlocks]
    .map(([id, list]) => ({ id, unlocks: list }))
    .sort((a, b) => b.unlocks.length - a.unlocks.length || ingredient(a.id).name.localeCompare(ingredient(b.id).name))
    .slice(0, limit);
}

/** Everything that belongs on the My Bar checklist: buyable, not a staple. */
export const STOCKABLE: string[] = Object.keys(INGREDIENTS).filter((id) => !ingredient(id).staple && !ingredient(id).from);
