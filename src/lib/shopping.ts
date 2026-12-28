// ============================================================================
// SHOPPING LIST
// Adds up every drink on the menu into things you can buy: juice becomes whole
// fruit, and spirits become bottles.
// ============================================================================
import { AISLE_LABELS, ingredient } from '../data/ingredients';
import type { Aisle, Recipe } from '../data/types';
import { shelfId } from './match';
import { formatVolume, volumeOz, type UnitSystem } from './units';
import { t } from './language';

/** How many slices come out of one fruit. */
export const SLICES_PER_FRUIT = 8;
export const FRUIT: ReadonlySet<string> = new Set(['lime', 'lemon', 'orange', 'grapefruit']);
const AISLES = Object.keys(AISLE_LABELS) as Aisle[];

export interface MenuEntry {
  recipe: Recipe;
  servings: number;
}

export interface ShoppingItem {
  id: string;
  name: string;
  /** "3", "1 bottle", or empty when any small amount will do. */
  buy: string;
  /** How much the recipes use in total, when that helps. */
  uses: string;
  aisle: Aisle;
  have: boolean;
}

const PLURAL: Record<string, string> = { Lime: 'Limes', Lemon: 'Lemons', Orange: 'Oranges', Grapefruit: 'Grapefruit' };

/** "2 bottles", "2 bunches", "2 boxes of tea bags"; "dozen eggs" stays put. */
export function plural(count: number, word: string): string {
  if (count === 1 || word === 'dozen eggs') return word;
  const [head = '', ...rest] = word.split(' ');
  return [/(ch|x)$/.test(head) ? `${head}es` : `${head}s`, ...rest].join(' ');
}

export function shoppingList(menu: MenuEntry[], have: ReadonlySet<string>, system: UnitSystem): ShoppingItem[] {
  // --- Total up every ingredient -------------------------------------------
  const totals = new Map<string, { oz: number; count: number; fruit: number }>();
  for (const { recipe, servings } of menu) {
    for (const line of recipe.lines) {
      const item = ingredient(line.id);
      if (item.staple || line.optional) continue;
      const id = shelfId(line.id);
      const total = totals.get(id) ?? { oz: 0, count: 0, fruit: 0 };
      const oz = volumeOz(line) * servings;
      if (item.from) total.fruit += oz / item.from.perPieceOz;
      else if (FRUIT.has(id)) total.fruit += (line.amount * servings) / (line.unit === 'slice' ? SLICES_PER_FRUIT : 1);
      else if (oz > 0) total.oz += oz;
      else total.count += line.amount * servings;
      totals.set(id, total);
    }
  }

  // --- Turn totals into something to put in a basket -----------------------
  return [...totals]
    .map(([id, { oz, count, fruit }]): ShoppingItem => {
      const item = ingredient(id);
      let buy = '';
      let uses = '';
      if (FRUIT.has(id)) {
        buy = String(Math.ceil(fruit - 0.01));
      } else if (item.packOz) {
        const packs = Math.max(1, Math.ceil((oz + count) / item.packOz - 0.01));
        buy = `${packs} ${plural(packs, item.pack ?? 'pack')}`;
        if (oz >= 0.25) uses = formatVolume(oz, system);
      }
      const name = FRUIT.has(id) && buy !== '1' ? PLURAL[item.name]! : item.name;
      return { id, name, buy, uses, aisle: item.aisle, have: have.has(id) };
    })
    .sort((a, b) => AISLES.indexOf(a.aisle) - AISLES.indexOf(b.aisle) || t(a.name).localeCompare(t(b.name)));
}

/** Plain text, one item per line, so it pastes cleanly into any notes app. */
export const listAsText = (items: Pick<ShoppingItem, 'name' | 'buy'>[]): string =>
  items.map(({ name, buy }) => (buy ? `${name}: ${buy}` : name)).join('\n');
