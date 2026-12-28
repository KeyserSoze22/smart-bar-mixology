// ============================================================================
// STRENGTH, DILUTION AND BALANCE
// Estimates what ends up in the glass: volume, alcohol and sweet/sour balance.
//
// Dilution uses the curve fits published by Dave Arnold for stirred and shaken
// drinks. Stronger mixes melt more ice. Results are checked in the unit tests
// against his published finished ranges: about 21 to 29% for stirred drinks and
// 15 to 20% for shaken ones. Treat every number as an estimate, not a
// measurement: ice, time and bottle strength all move it.
// ============================================================================
import { ingredient } from '../data/ingredients';
import type { Line, Method, Recipe, Role } from '../data/types';
import { calories, GRAMS_PER_OZ_ALCOHOL } from './energy';
import { volumeOz } from './units';

export type Region = 'us' | 'uk' | 'au';

/** Grams of pure alcohol in one official standard drink or unit. */
export const REGIONS: Record<Region, { grams: number; one: string; many: string; title: string; label: string }> = {
  us: { grams: 14, one: 'standard drink', many: 'standard drinks', title: 'Standard drinks', label: 'United States (14 g)' },
  uk: { grams: 8, one: 'unit', many: 'units', title: 'Alcohol units', label: 'United Kingdom (8 g)' },
  au: { grams: 10, one: 'standard drink', many: 'standard drinks', title: 'Standard drinks', label: 'Australia (10 g)' },
};

/** Water added by mixing, as a fraction of the starting volume. abv is 0 to 1. */
export function dilution(method: Method, abv: number): number {
  const stirred = -1.21 * abv ** 2 + 1.246 * abv + 0.145;
  const shaken = -1.567 * abv ** 2 + 1.742 * abv + 0.203;
  switch (method) {
    case 'stir':
      return stirred;
    case 'shake':
    case 'swizzle':
      return shaken;
    case 'blend':
      return 0.7; // the ice becomes part of the drink
    case 'build':
      return abv > 0.25 ? 0.24 : 0.1; // short and strong, or tall and topped up
    case 'hot':
      return 0;
  }
}

export interface Analysis {
  /** Everything before ice or bubbles, in oz. */
  mixOz: number;
  /** Estimated melt water per drink, in oz. */
  waterOz: number;
  /** What lands in the glass, in oz, not counting ice. */
  finalOz: number;
  /** Finished strength, 0 to 100. */
  abv: number;
  alcoholGrams: number;
  sugar: number;
  acid: number;
  kcal: number;
  byRole: { role: Role; oz: number }[];
}

const ROLE_ORDER: Role[] = ['base', 'modifier', 'bitter', 'sour', 'sweet', 'cream', 'length', 'accent'];

/** Works out the numbers for a list of lines mixed one way. */
export function analyse(lines: Line[], method: Method): Analysis {
  let mixOz = 0;
  let mixAlcohol = 0;
  let topOz = 0;
  let topAlcohol = 0;
  let sideAlcohol = 0;
  let sugar = 0;
  let acid = 0;
  let kcal = 0;
  const roles = new Map<Role, number>();

  for (const line of lines) {
    // Optional parts are left out, and a rinse is mostly poured away.
    if (line.optional || line.when === 'rinse') continue;
    kcal += calories(line);
    const item = ingredient(line.id);
    const oz = volumeOz(line);
    const alcohol = (oz * item.abv) / 100;

    if (line.when === 'side') {
      sideAlcohol += alcohol;
      continue;
    }
    if (line.when === 'top' || line.when === 'float' || line.when === 'sink') {
      topOz += oz;
      topAlcohol += alcohol;
    } else {
      mixOz += oz;
      mixAlcohol += alcohol;
    }
    sugar += oz * (item.sugar ?? 0);
    acid += oz * (item.acid ?? 0);
    if (oz >= 0.1) roles.set(item.role, (roles.get(item.role) ?? 0) + oz);
  }

  const waterOz = mixOz ? mixOz * dilution(method, mixAlcohol / mixOz) : 0;
  const finalOz = mixOz + waterOz + topOz;
  const alcohol = mixAlcohol + topAlcohol;
  return {
    mixOz,
    waterOz,
    finalOz,
    abv: finalOz ? (alcohol / finalOz) * 100 : 0,
    alcoholGrams: (alcohol + sideAlcohol) * GRAMS_PER_OZ_ALCOHOL,
    sugar,
    acid,
    kcal,
    byRole: ROLE_ORDER.filter((role) => roles.has(role)).map((role) => ({ role, oz: roles.get(role)! })),
  };
}

export const analyseRecipe = (recipe: Recipe): Analysis => analyse(recipe.lines, recipe.method);

/** "1.6 standard drinks" in the chosen country's terms. */
export const drinkCount = (grams: number, region: Region): number => Math.round((grams / REGIONS[region].grams) * 10) / 10;

export function standardDrinks(grams: number, region: Region): string {
  const { one, many } = REGIONS[region];
  const count = drinkCount(grams, region);
  return `${count} ${count === 1 ? one : many}`;
}

export type StrengthBand = 'zero' | 'light' | 'medium' | 'strong';

/** Buckets by total alcohol, because a small Martini beats a tall Spritz. */
export function strengthBand(grams: number): StrengthBand {
  if (grams < 1) return 'zero';
  if (grams < 15) return 'light';
  if (grams < 24) return 'medium';
  return 'strong';
}

export const STRENGTH_LABELS: Record<StrengthBand, string> = {
  zero: 'Alcohol-free',
  light: 'Light',
  medium: 'Medium',
  strong: 'Strong',
};

export interface Balance {
  /** Grams of sugar per gram of acid. */
  ratio: number;
  /** 0 is all tart, 0.5 is centred, 1 is all sweet. */
  position: number;
  verdict: 'Dry and tart' | 'Balanced' | 'On the sweet side' | 'Sweet, cut by bitterness';
}

/**
 * Sweet against sour, only for drinks built around a sour ingredient. Sugar per
 * acid says nothing useful about a Garibaldi or a glass of sparkling wine. The
 * bounds are a house rule of thumb: a 2 : 3/4 : 3/4 sour comes out near 10, the
 * middle of the range.
 */
export function balance({ sugar, acid, byRole }: Pick<Analysis, 'sugar' | 'acid' | 'byRole'>): Balance | null {
  const amountOf = (role: Role): number => byRole.find((r) => r.role === role)?.oz ?? 0;
  if (amountOf('sour') < 0.4) return null;
  const ratio = sugar / acid;
  // Log scale: going from 5 to 10 feels as big as going from 10 to 20.
  const position = Math.min(1, Math.max(0, (Math.log2(ratio / 9) + 2) / 4));
  // Half an ounce of something bitter keeps a sweet drink from tasting sweet.
  const bitter = amountOf('bitter') + amountOf('accent') >= 0.5;
  const verdict = ratio < 6.5 ? 'Dry and tart' : ratio <= 13 ? 'Balanced' : bitter ? 'Sweet, cut by bitterness' : 'On the sweet side';
  return { ratio, position, verdict };
}
