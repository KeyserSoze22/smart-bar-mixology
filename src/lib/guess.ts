// ============================================================================
// BEST GUESS
// A menu says what is in a drink, almost never how much. This works out likely
// amounts, in three ways, best first:
//
//   same    a recipe here has exactly these ingredients, or the drink's own name
//   swap    a recipe here differs by one ingredient that does the same job
//   ratio   no recipe is close, so the ingredients decide the family (sour, highball,
//           stirred, creamy…) and the family decides the amounts
//
// The result is a starting point. `how` and `note` tell people which of the three it
// was, and tests/unit/guess.test.ts measures how far off the ratio path usually is.
// ============================================================================
import { ingredient, isFizzy } from '../data/ingredients';
import type { GlassId, Ice, IngredientId, Line, Method, Recipe, Style, Timing } from '../data/types';
import { blend } from './blend';
import { analyse } from './strength';

export interface Guess {
  /** `printed`: nothing was guessed, the amounts were on the page (recipeText.ts). */
  how: 'same' | 'name' | 'swap' | 'ratio' | 'printed';
  /** The recipe it is based on. */
  like?: Recipe;
  swap?: { out: IngredientId; in: IngredientId };
  /** A small extra that recipe does not have. */
  plus?: IngredientId;
  /** Family it was built as, for the ratio path: "sour". */
  family?: string;
  /** Sweetener the menu did not mention, which the drink needs. */
  added?: IngredientId;
  lines: Line[];
  method: Method;
  style: Style;
  glass: GlassId;
  ice: Ice;
  colors: string[];
}

const quarter = (n: number): number => Math.round(n * 4) / 4;
const role = (id: IngredientId) => ingredient(id).role;

// --- Comparing with known recipes --------------------------------------------
/** Menus rarely mention these, so their absence says nothing. */
const UNSAID = new Set<string>(['simple-syrup', 'demerara-syrup', 'sugar', 'sugar-cube', 'salt', 'pepper', 'water', 'soda-water', 'egg-white', 'nutmeg', 'aromatic-bitters']);
/** Never enough to make it a different drink. */
const SEASONING = new Set<string>(['salt', 'pepper', 'sugar', 'sugar-cube', 'water']);
/** Bottles a menu may describe either way. */
const TWINS: string[][] = [['tequila', 'reposado'], ['orange-liqueur', 'cognac-orange-liqueur'], ['bourbon', 'rye'], ['white-rum', 'gold-rum'], ['simple-syrup', 'demerara-syrup', 'sugar', 'sugar-cube'], ['espresso', 'cold-brew'], ['amaro', 'dark-amaro'], ['egg', 'egg-white'], ['blanc-aperitif', 'blanc-vermouth'], ['peach-puree', 'peach-liqueur'], ['passionfruit-puree', 'passionfruit-syrup', 'passionfruit-liqueur']];
const twin = (a: string, b: string): boolean => a === b || TWINS.some((t) => t.includes(a) && t.includes(b));

/** What a swap may exchange: things poured in similar amounts for the same reason. */
function job(id: IngredientId): string {
  const { role: r, aisle } = ingredient(id);
  if (isFizzy(id)) return id === 'soda-water' ? 'soda' : aisle === 'wine' ? 'bubbles' : 'fizz';
  return aisle === 'wine' ? (FORTIFIED.has(id) ? 'fortified' : 'wine') : r;
}

interface Difference {
  missing: Line[];
  extra: IngredientId[];
  /** Menu ingredients that stand for a slightly different bottle in the recipe. */
  twins: Map<IngredientId, IngredientId>;
}
function compare(ids: IngredientId[], recipe: Recipe): Difference {
  const left = new Set(ids);
  const twins = new Map<IngredientId, IngredientId>();
  const missing: Line[] = [];
  for (const line of recipe.lines) {
    const match = left.has(line.id) ? line.id : [...left].find((id) => twin(id, line.id));
    if (match) {
      left.delete(match);
      if (match !== line.id) twins.set(line.id, match);
    } else if (!line.optional && !UNSAID.has(line.id)) missing.push(line);
  }
  return { missing, extra: [...left].filter((id) => !SEASONING.has(id)), twins };
}

const swapIn = (recipe: Recipe, changes: Map<IngredientId, IngredientId>, ids: ReadonlySet<IngredientId>): Line[] =>
  recipe.lines
    // An optional part stays only if the menu mentions it.
    .filter((l) => !l.optional || ids.has(l.id))
    .map((l) => {
      const line: Line = { ...l, id: changes.get(l.id) ?? l.id };
      delete line.optional;
      return line;
    });

const from = (recipe: Recipe, how: Guess['how'], lines: Line[], extra: Partial<Guess> = {}): Guess => ({ how, like: recipe, lines, method: recipe.method, style: recipe.style, glass: recipe.glass, ice: recipe.ice, colors: how === 'swap' ? [blend(lines)] : recipe.colors, ...extra });

function nearest(ids: IngredientId[], named: Recipe | null, recipes: Recipe[]): Guess | null {
  const listed = new Set(ids);
  const ranked = recipes
    // A Trinidad Sour is built on bitters, which no menu would leave out.
    .filter((recipe) => recipe === named || !recipe.lines.some((l) => l.unit === 'oz' && ingredient(l.id).aisle === 'bitters'))
    .map((recipe) => ({ recipe, ...compare(ids, recipe) }))
    .filter(({ missing, extra }) => missing.length + extra.length <= 2 && Math.max(missing.length, extra.length) <= 1)
    // The drink's own name first, then the fewest differences, then the exact bottles.
    .sort((a, b) => Number(b.recipe === named) - Number(a.recipe === named) || a.missing.length + a.extra.length - (b.missing.length + b.extra.length) || a.twins.size - b.twins.size || Number(b.recipe.ref === 'iba') - Number(a.recipe.ref === 'iba'));
  for (const { recipe, missing: [gone], extra: [added], twins } of ranked) {
    if (!gone && !added) return from(recipe, 'same', swapIn(recipe, twins, listed));
    // The menu names a drink we know and leaves something out, as menus do.
    if (gone && !added && recipe === named) return from(recipe, 'same', swapIn(recipe, twins, listed));
    if (gone && added && job(gone.id) === job(added) && Boolean(SMALL[gone.id]) === Boolean(SMALL[added])) return from(recipe, 'swap', swapIn(recipe, new Map([...twins, [gone.id, added]]), listed), { swap: { out: gone.id, in: added } });
    // One more herb, spice or dash changes the flavor, not the ratio.
    if (!gone && added && SMALL[added] && ids.length > 2) return from(recipe, 'same', [...swapIn(recipe, twins, listed), small(added)], { plus: added });
  }
  return null;
}

// --- Small things ------------------------------------------------------------
/** Usual amounts for whatever is not poured by the ounce. */
const SMALL: Partial<Record<IngredientId, [number, Line['unit'], Timing?]>> = {
  'aromatic-bitters': [2, 'dash'], 'orange-bitters': [2, 'dash'], 'creole-bitters': [2, 'dash'],
  absinthe: [1, 'barspoon'], mint: [8, 'leaf'], basil: [6, 'leaf'], rosemary: [1, 'sprig'],
  cucumber: [4, 'slice', 'muddle'], jalapeno: [2, 'slice', 'muddle'], strawberry: [3, 'piece', 'muddle'], blueberry: [10, 'piece', 'muddle'],
  lime: [0.5, 'piece', 'muddle'], salt: [1, 'pinch'], pepper: [1, 'pinch'], 'celery-salt': [1, 'pinch'], 'chili-lime-salt': [1, 'pinch'],
  worcestershire: [3, 'dash'], 'hot-sauce': [2, 'dash'], horseradish: [1, 'barspoon'], nutmeg: [1, 'pinch'], 'cinnamon-stick': [1, 'piece'], clove: [3, 'piece'],
  orange: [1, 'slice'], lemon: [1, 'slice'], grapefruit: [1, 'slice'], 'orange-flower-water': [3, 'drop'], 'egg-white': [1, 'oz'], egg: [1, 'piece'], sugar: [2, 'barspoon'], 'sugar-cube': [1, 'cube'], 'vanilla-ice-cream': [1, 'scoop'],
};
function small(id: IngredientId): Line {
  const [amount, unit, when] = SMALL[id] ?? [1, 'barspoon'];
  return { id, amount, unit, ...(when ? { when } : {}) };
}

// --- Building from a ratio -----------------------------------------------------
const CITRUS = new Set<string>(['lemon-juice', 'lime-juice']);
const COFFEE = new Set<string>(['espresso', 'cold-brew', 'hot-coffee']);
/** Weak things that fill the glass when nothing fizzy does. */
const LONG = new Set<string>(['black-tea', 'green-tea', 'hibiscus-tea', 'water', 'tomato-juice', 'watermelon-juice', 'apple-cider', 'white-grape-juice']);
const FORTIFIED = new Set<string>(['port', 'dry-vermouth', 'sweet-vermouth', 'blanc-vermouth', 'blanc-aperitif', 'fino-sherry', 'amontillado-sherry']);
/** Strong flavors that take over at a full measure. */
const LOUD: Partial<Record<IngredientId, number>> = { 'violet-liqueur': 0.25, 'allspice-liqueur': 0.25, 'creme-de-menthe': 0.75, fernet: 0.25, 'maraschino-liqueur': 0.5, 'smoky-scotch': 0.25, 'overproof-rum': 0.5, 'cider-vinegar': 0.5 };
/** Grams of sugar per gram of acid in a sour that tastes balanced; see balance(). */
const TARGET = 9.5;
/** One normal drink, in grams of alcohol: the same limit every recipe here keeps. */
const MOST_ALCOHOL = 14 * 2.2;

export function build(ids: IngredientId[], named: Recipe | null = null): Guess {
  /** "Hibiscus Margarita" is a short drink, whatever is in it. */
  const short = named && ['sour', 'margarita', 'stirred'].includes(named.style) ? named : null;
  const poured = ids.filter((id) => !SMALL[id]);
  const is = (test: (id: IngredientId) => boolean) => poured.filter(test);
  const spirits = is((id) => ingredient(id).aisle === 'spirits');
  const citrus = is((id) => CITRUS.has(id));
  const fruit = is((id) => id.endsWith('-puree'));
  const syrups = is((id) => role(id) === 'sweet' && !fruit.includes(id));
  const fizz = is((id) => isFizzy(id));
  const fortified = is((id) => FORTIFIED.has(id));
  const bitter = is((id) => role(id) === 'bitter');
  const liqueurs = is((id) => ingredient(id).aisle === 'liqueurs' && role(id) === 'modifier');
  const cream = is((id) => role(id) === 'cream' && id !== 'egg-white');
  const coffee = is((id) => COFFEE.has(id));
  const known = new Set([...fruit, ...spirits, ...citrus, ...syrups, ...fizz, ...fortified, ...bitter, ...liqueurs, ...cream, ...coffee]);
  const wines = is((id) => id === 'red-wine' || id === 'white-wine');
  const beers = is((id) => id === 'stout' || id === 'lager');
  const juices = is((id) => !known.has(id) && !wines.includes(id));
  const strong = [...fortified, ...bitter, ...liqueurs];
  const oz = new Map<IngredientId, number>();
  const share = (list: IngredientId[], total: number) => list.forEach((id) => oz.set(id, Math.max(0.25, quarter(total / list.length))));
  const each = (list: IngredientId[], amount: number) => list.forEach((id) => oz.set(id, amount));

  let shape: Pick<Guess, 'family' | 'method' | 'style' | 'glass' | 'ice'>;
  let sour = false;
  if (cream.length || coffee.length) {
    // --- Creamy or coffee: short, rich, sweetened by its liqueurs
    const hot = coffee.includes('hot-coffee');
    share(spirits, 1.5);
    each(strong, spirits.length ? 0.75 : 1);
    each(coffee, hot ? 4 : 1);
    each(cream, 1);
    if (oz.has('milk')) oz.set('milk', spirits.length ? 2 : 4);
    each(juices, 1);
    share(citrus, 0.75);
    share(syrups, 0.5);
    each(fizz, 3);
    shape = hot ? { family: 'hot drink', method: 'hot', style: 'hot', glass: 'mug', ice: 'none' } : { family: 'creamy drink', method: 'shake', style: 'creamy', glass: 'coupe', ice: 'none' };
  } else if (wines.length && !(spirits.length && citrus.length && !juices.length)) {
    // --- Wine is the drink, and everything else seasons it
    share(wines, 4);
    share(spirits, 0.5);
    each(strong, 0.5);
    each(juices, 1);
    share(citrus, 0.25);
    share(syrups, 0.5);
    each(fizz, 1);
    shape = { family: 'wine punch', method: 'build', style: 'sparkling', glass: 'wine', ice: 'cubes' };
  } else if (citrus.length) {
    // --- Sour: spirit, citrus, something sweet, perhaps something fizzy
    sour = true;
    const bubbles = fizz.includes('sparkling-wine');
    const equal = spirits.length === 1 && strong.length === 2 && !syrups.length && !fizz.length && !juices.length;
    share(spirits, equal ? 0.75 : bubbles ? 1 : strong.length + juices.length > 1 ? 1.5 : 2);
    each(strong, equal || strong.length === 1 ? 0.75 : 0.5);
    if (!spirits.length) share(strong, strong.length > 1 ? 2 : 1.5);
    share(citrus, bubbles || fizz.some((id) => id !== 'soda-water' && id !== 'sparkling-wine') ? 0.5 : 0.75);
    each(juices, 1);
    each(wines, 0.5); // a float of red wine
    share(fruit, 1.25);
    share(syrups, 0.75);
    each(fizz, bubbles ? 3 : fizz.includes('soda-water') ? 3 : 4);
    if (fizz.length > 1 && oz.has('soda-water')) oz.set('soda-water', 1);
    // With nothing fizzy, a weak juice or tea makes the drink long. So does any juice when
    // nothing sweet balances the citrus: vodka, cranberry and lime is a tall drink.
    const plain = !syrups.length && !strong.length && !fruit.length;
    const long = juices.filter((id) => LONG.has(id) || plain || !spirits.length);
    if (short) each(long, 1);
    else if (long.length && !fizz.length) {
      share(long, spirits.length ? 3.5 : 4);
      if (plain) {
        share(spirits, 1.5);
        share(citrus, 0.5);
      }
    } else if (long.length && !spirits.length) share(long, 2.5);
    shape = fizz.length ? { family: bubbles ? 'sparkling sour' : 'fizz', method: 'shake', style: bubbles ? 'sparkling' : 'highball', glass: bubbles ? 'flute' : 'collins', ice: bubbles ? 'none' : 'cubes' }
      : syrups.includes('cream-of-coconut') || syrups.includes('orgeat') || juices.includes('pineapple-juice') ? { family: 'tropical sour', method: 'shake', style: 'tropical', glass: 'tiki', ice: 'crushed' }
      : { family: 'sour', method: 'shake', style: 'sour', glass: juices.some((id) => LONG.has(id)) ? 'collins' : juices.length ? 'rocks' : 'coupe', ice: juices.length ? 'cubes' : 'none' };
  } else if (fizz.length) {
    each(fruit, 1.5);
    // --- Long: a measure of something strong under something fizzy
    const wine = fizz.includes('sparkling-wine');
    const spritz = wine && !spirits.length;
    share(spirits, wine ? 1 : 1.5);
    each(strong, 0.5);
    // A bitter aperitif is poured long; a sweet liqueur only flavors the wine.
    if (!spirits.length) share(strong, wine && !bitter.length && !fortified.length ? 0.5 : strong.length > 1 ? 2.5 : 2);
    each(juices, 2);
    share(syrups, 0.5);
    each(fizz, spirits.length || !strong.length ? 4 : 3);
    if (wine) oz.set('sparkling-wine', bitter.length || fortified.length ? 3 : 4);
    if (!spirits.length && !strong.length && juices.length) share(juices, 3);
    if (fizz.length > 1 && fizz.includes('soda-water')) oz.set('soda-water', 1);
    shape = spritz ? { family: 'spritz', method: 'build', style: 'sparkling', glass: 'wine', ice: 'cubes' } : { family: wine ? 'sparkling drink' : 'highball', method: 'build', style: wine ? 'sparkling' : 'highball', glass: wine ? 'flute' : 'highball', ice: wine ? 'none' : 'cubes' };
  } else if (juices.length || fruit.length) {
    share(fruit, 1);
    // --- Juicy: no citrus and no bubbles, so the juice makes it long
    share(spirits, strong.length ? 1.5 : 2);
    each(strong, 0.75);
    if (!spirits.length) share(strong, 2);
    share(juices, juices.length > 1 ? 3.5 : 3);
    share(syrups, 0.5);
    shape = { family: 'juicy highball', method: 'shake', style: juices.includes('tomato-juice') ? 'savory' : 'tropical', glass: 'highball', ice: 'cubes' };
  } else {
    // --- Stirred: everything in the glass is strong
    const pale = spirits.some((id) => id === 'gin' || id === 'vodka') && fortified.some((id) => id !== 'sweet-vermouth') && !bitter.length;
    if (spirits.length && fortified.length && bitter.length) {
      share(spirits, 1);
      each([...fortified, ...bitter], 1);
      each(liqueurs, 0.25);
    } else if (spirits.length && pale) {
      share(spirits, 2.5);
      share(fortified, 0.5);
      each(liqueurs, 0.25);
    } else if (spirits.length) {
      share(spirits, 2);
      share([...fortified, ...bitter], fortified.length + bitter.length > 1 ? 1.5 : 1);
      each(liqueurs, fortified.length + bitter.length ? 0.25 : 0.5);
    } else share(strong, 3);
    share(syrups, 0.25);
    const up = fortified.length > 0 && !bitter.length;
    shape = { family: 'stirred drink', method: 'stir', style: 'stirred', glass: up ? 'coupe' : 'rocks', ice: up ? 'none' : 'large' };
  }
  for (const [id, amount] of Object.entries(LOUD) as [IngredientId, number][]) if (oz.has(id) && poured.length > 2) oz.set(id, Math.min(oz.get(id)!, amount));

  // --- Lines, in the order a bartender reads them
  if (beers.length) each(beers, juices.length || spirits.length ? 4 : 8);
  for (const id of poured) if (!oz.has(id)) oz.set(id, 0.5);
  const smalls = ids.filter((id) => SMALL[id]).map(small);
  const lines = (): Line[] => [
    ...ids.filter((id) => oz.has(id)).map((id): Line => ({ id, amount: oz.get(id)!, unit: 'oz', ...(isFizzy(id) ? { when: 'top' as const } : {}) })),
    ...smalls,
  ];

  // --- Sweeten a sour until it balances
  let added: IngredientId | undefined;
  if (sour) {
    const sweetness = () => { const a = analyse(lines(), shape.method); return a.acid ? a.sugar / a.acid : TARGET; };
    const sweetener = syrups.find((id) => id !== 'cream-of-coconut') ?? syrups[0];
    if (!sweetener && sweetness() < 5 && !ids.includes('sugar') && !ids.includes('sugar-cube')) {
      // Every sour needs sugar, and menus often leave it out.
      added = 'simple-syrup';
      ids = [...ids, added];
    }
    const adjust = added ?? sweetener;
    if (adjust) {
      let best = [Infinity, 0.25];
      for (let t = 0.25; t <= 1.5; t += 0.25) {
        oz.set(adjust, t);
        const off = Math.abs(Math.log(sweetness() / TARGET));
        if (off < best[0]! - 1e-9) best = [off, t];
      }
      oz.set(adjust, best[1]!);
    }
  }

  // --- Keep it to one normal drink
  for (let i = 0; i < 12 && analyse(lines(), shape.method).alcoholGrams > MOST_ALCOHOL; i++) {
    const [largest] = [...oz].filter(([id, amount]) => ingredient(id).abv >= 15 && amount > 0.25).sort((a, b) => b[1] - a[1]);
    if (!largest) break;
    oz.set(largest[0], largest[1] - 0.25);
  }
  const done = lines();
  if (short && !fizz.length) shape = { ...shape, method: short.method, style: short.style, glass: short.glass, ice: short.ice };
  return { how: 'ratio', ...shape, ...(added ? { added } : {}), lines: done, colors: [blend(done)] };
}

// --- The whole thing -----------------------------------------------------------
/** Only the name is known. "Mezcal Negroni" still says which spirit to change. */
function byName(ids: IngredientId[], recipe: Recipe): Guess {
  const main = recipe.lines.find((l) => ingredient(l.id).aisle === 'spirits' && l.id !== 'absinthe');
  const other = ids.find((id) => ingredient(id).aisle === 'spirits' && !recipe.lines.some((l) => twin(l.id, id)));
  const lines = recipe.lines.filter((l) => !l.optional);
  if (!main || !other) return from(recipe, 'name', lines);
  return from(recipe, 'swap', lines.map((l) => (l === main ? { ...l, id: other } : l)), { swap: { out: main.id, in: other } });
}

export interface Clues {
  ids: IngredientId[];
  /** False when the ids come from the drink's name alone. */
  listed: boolean;
  /** The recipe whose name the drink has, if any. */
  named: Recipe | null;
  frozen?: true;
}
/** Guesses the amounts, or gives up when there is too little to go on. */
export function guess({ ids, listed, named, frozen }: Clues, recipes: Recipe[]): Guess | null {
  if (!listed) return named && byName(ids, named);
  if (ids.length < 2) return null;
  const found = nearest(ids, named, recipes) ?? build(ids, named);
  return frozen ? { ...found, method: 'blend', ice: 'blended' } : found;
}
