// ============================================================================
// COST PER DRINK
// Adds up what a drink costs from the prices the person typed in. The app has no
// prices of its own, because they differ by shop, country and bottle.
//
// Workflow: find how much of a pack each line uses, multiply by what the pack cost,
// and list whatever has no price yet, so a total never pretends to be complete.
// Sugar, salt, water and simple syrup are pennies and are left out, like garnishes.
// ============================================================================
import { ingredient } from '../data/ingredients';
import type { Line, Recipe } from '../data/types';
import { shelfId } from './match';
import { FRUIT, SLICES_PER_FRUIT } from './shopping';
import { volumeOz } from './units';

export interface Price {
  /** What one pack, or one fruit, cost. */
  paid: number;
  /** Size of the pack in oz. Left out when it is the usual size. */
  oz?: number;
}
export type Prices = Record<string, Price>;

/** The exact figure: labels use it, although bars round it to 30. */
export const LABEL_ML = 29.5735;

// --- Money ------------------------------------------------------------------
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'MXN', 'BRL', 'INR', 'JPY', 'SGD', 'ZAR'] as const;
export type Currency = (typeof CURRENCIES)[number];
const EURO = ['AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK'];
const LOCAL: Record<string, Currency> = { GB: 'GBP', CA: 'CAD', AU: 'AUD', NZ: 'NZD', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', MX: 'MXN', BR: 'BRL', IN: 'INR', JP: 'JPY', SG: 'SGD', ZA: 'ZAR' };
export const currencyOf = (country = 'US'): Currency => (EURO.includes(country) ? 'EUR' : (LOCAL[country] ?? 'USD'));

export const money = (amount: number, currency: Currency, language?: string): string => new Intl.NumberFormat(language, { style: 'currency', currency }).format(amount);

/** Reads "24.99" or "24,99". Anything that is not a price above zero gives null. */
export function readNumber(typed: string): number | null {
  const value = Number(typed.trim().replace(',', '.'));
  return typed.trim() && Number.isFinite(value) && value > 0 ? value : null;
}

// --- Packs ------------------------------------------------------------------
/** Packs that come in more than one size. A bunch of mint or a dozen eggs does not. */
const SIZED = new Set(['bottle', 'can', 'carton', 'pouch', 'tub', 'pack']);

export interface Pack {
  word: string;
  oz: number;
  sized: boolean;
}
/** How an ingredient is sold, or null when it is not worth pricing. */
export function packOf(id: string): Pack | null {
  const { staple, packOz, pack = 'pack' } = ingredient(id);
  if (FRUIT.has(id)) return { word: 'each', oz: 1, sized: false };
  return staple || !packOz ? null : { word: pack, oz: packOz, sized: SIZED.has(pack) };
}

/** Everything in these recipes that can have a price, in recipe order. */
export const pricedIds = (recipes: Recipe[]): string[] =>
  [...new Set(recipes.flatMap((r) => r.lines.filter((l) => !l.optional).map((l) => shelfId(l.id))))].filter((id) => packOf(id));

/** The part of one pack, or one fruit, that a line uses. */
function share(line: Line, prices: Prices): number {
  const id = shelfId(line.id);
  const { from } = ingredient(line.id);
  if (from) return volumeOz(line) / from.perPieceOz;
  if (FRUIT.has(id)) return line.amount / (line.unit === 'slice' ? SLICES_PER_FRUIT : 1);
  return (volumeOz(line) || line.amount) / (prices[id]?.oz ?? packOf(id)!.oz);
}

export interface Cost {
  total: number;
  drinks: number;
  /** Ingredients that still need a price. */
  missing: string[];
}
/** The cost of some drinks, or null when nothing in them has a price yet. */
export function costOf(entries: { recipe: Recipe; servings: number }[], prices: Prices): Cost | null {
  const ids = pricedIds(entries.map((e) => e.recipe));
  const missing = ids.filter((id) => !prices[id]);
  if (missing.length === ids.length) return null;
  let total = 0;
  for (const { recipe, servings } of entries) {
    for (const line of recipe.lines) {
      const price = prices[shelfId(line.id)];
      if (price && !line.optional && packOf(shelfId(line.id))) total += share(line, prices) * price.paid * servings;
    }
  }
  return { total, drinks: entries.reduce((sum, e) => sum + e.servings, 0), missing };
}
