// ============================================================================
// LOGIC TESTS: units, matching, shopping, batching, search and the lab
// ============================================================================
import { describe, expect, it } from 'vitest';
import { RECIPES, RECIPE_BY_ID } from '../../src/data/recipes';
import { pour } from '../../src/data/pour';
import { batch, canBatch } from '../../src/lib/batch';
import { FORMULAS, labLines } from '../../src/lib/lab';
import { bestNextBuys, matchRecipe } from '../../src/lib/match';
import { freeName, plainName } from '../../src/lib/names';
import { closest, distance, filterRecipes, NO_FILTERS, similar, startWith } from '../../src/lib/search';
import { listAsText, plural, shoppingList } from '../../src/lib/shopping';
import { analyse, standardDrinks } from '../../src/lib/strength';
import { formatLine, formatVolume, fraction } from '../../src/lib/units';

const get = (id: string) => RECIPE_BY_ID.get(id)!;
const none = new Set<string>();

describe('pour parser', () => {
  it('reads units, timing and optional marks', () => {
    expect(pour('mint 8 leaf @muddle, egg-white 1 ?')).toEqual([
      { id: 'mint', amount: 8, unit: 'leaf', when: 'muddle' },
      { id: 'egg-white', amount: 1, unit: 'oz', optional: true },
    ]);
  });
  it('rejects typos', () => {
    expect(() => pour('ginn 2')).toThrow(/Unknown ingredient/);
    expect(() => pour('gin two')).toThrow(/Bad amount/);
    expect(() => pour('gin 2 splash')).toThrow(/Unknown word/);
  });
});

describe('units', () => {
  it('prints jigger-friendly fractions', () => {
    expect([0.25, 0.75, 1, 1.5, 2.125].map(fraction)).toEqual(['¼', '¾', '1', '1½', '2⅛']);
  });
  it('converts with bar rounding', () => {
    expect(formatVolume(0.75, 'ml')).toBe('22.5 ml');
    expect(formatVolume(2, 'cl')).toBe('6 cl');
    expect(formatVolume(40, 'ml')).toBe('1.2 L');
  });
  it('scales small measures and turns many dashes into a volume', () => {
    const [bitters, mint] = pour('aromatic-bitters 2 dash, mint 6 leaf');
    expect(formatLine(bitters!, 'oz')).toBe('2 dashes');
    expect(formatLine(bitters!, 'oz', 8)).toBe('½ oz');
    expect(formatLine(mint!, 'oz', 2)).toBe('12 leaves');
  });
});

describe('strength', () => {
  it('counts standard drinks by country', () => {
    const { alcoholGrams } = analyse(pour('vodka 1.5'), 'build');
    expect(standardDrinks(alcoholGrams, 'us')).toBe('1 standard drink');
    expect(standardDrinks(alcoholGrams, 'uk')).toBe('1.7 units');
  });
  it('ignores rinses and optional lines but counts a side serving', () => {
    expect(analyse(pour('gin 2, absinthe 1 @rinse, vodka 1 ?'), 'stir').mixOz).toBe(2);
    expect(analyse(pour('vodka 1.5, sparkling-wine 2 @side'), 'shake').alcoholGrams).toBeGreaterThan(18);
  });
});

describe('what can I make', () => {
  it('treats limes as lime juice and assumes staples', () => {
    expect(matchRecipe(get('daiquiri'), new Set(['white-rum', 'lime'])).status).toBe('ready');
  });
  it('offers substitutes and names what is missing', () => {
    expect(matchRecipe(get('daiquiri'), new Set(['gold-rum', 'lime']))).toEqual({ status: 'swap', missing: [], swaps: [{ need: 'white-rum', use: 'gold-rum' }] });
    expect(matchRecipe(get('daiquiri'), none).missing).toEqual(['white-rum', 'lime']);
    // Plain syrup makes a fine Old Fashioned, but a Bee's Knees without honey is another drink.
    expect(matchRecipe(get('old-fashioned'), new Set(['bourbon', 'aromatic-bitters']))).toEqual({ status: 'ready', missing: [], swaps: [{ need: 'demerara-syrup', use: 'simple-syrup' }] });
    expect(matchRecipe(get('bees-knees'), new Set(['gin', 'lemon'])).status).toBe('swap');
  });
  it('ranks the next bottle by drinks unlocked', () => {
    const buys = bestNextBuys(RECIPES, new Set(['lime', 'lemon', 'gin']));
    expect(buys.length).toBeGreaterThan(0);
    expect(buys[0]!.unlocks.length).toBeGreaterThanOrEqual(buys.at(-1)!.unlocks.length);
  });
});

describe('shopping list', () => {
  const menu = [{ recipe: get('margarita'), servings: 8 }, { recipe: get('daiquiri'), servings: 4 }];
  it('adds up drinks and converts juice to whole fruit', () => {
    const items = shoppingList(menu, none, 'oz');
    // 12 servings at 3/4 oz is 9 oz, at 1 oz per lime.
    expect(items.find((i) => i.id === 'lime')).toMatchObject({ name: 'Limes', buy: '9' });
    expect(items.find((i) => i.id === 'tequila')).toMatchObject({ buy: '1 bottle', uses: '16 oz' });
    expect(items.some((i) => i.id === 'simple-syrup')).toBe(false);
  });
  it('buys a second bottle when one is not enough', () => {
    const items = shoppingList([{ recipe: get('margarita'), servings: 14 }], none, 'oz');
    expect(items.find((i) => i.id === 'tequila')!.buy).toBe('2 bottles');
  });
  it('copies as one plain item per line', () => {
    expect(listAsText([{ name: 'Limes', buy: '9' }, { name: 'Nutmeg', buy: '' }])).toBe('Limes: 9\nNutmeg');
  });
  it('pluralises packs', () => {
    expect(['bottle', 'bunch', 'box of tea bags', 'dozen eggs'].map((w) => plural(2, w))).toEqual(['bottles', 'bunches', 'boxes of tea bags', 'dozen eggs']);
  });
});

describe('batching', () => {
  it('adds melt water and holds back bubbles', () => {
    const result = batch(get('french-75'), 8);
    expect(result.perGlass.map((l) => l.id)).toEqual(['sparkling-wine']);
    expect(result.waterOz).toBeGreaterThan(6);
    expect(result.jugOz).toBeCloseTo(16 + result.waterOz, 5);
  });
  it('does not offer frozen or hot drinks', () => {
    expect(canBatch(get('pina-colada'))).toBe(false);
    expect(canBatch(get('irish-coffee'))).toBe(false);
    expect(canBatch(get('negroni'))).toBe(true);
  });
});

describe('search', () => {
  const search = (text: string) => filterRecipes(RECIPES, { ...NO_FILTERS, text }, none).map((r) => r.id);
  it('ignores accents and apostrophes', () => {
    expect(search('pina colada')[0]).toBe('pina-colada');
    expect(search('bees knees')[0]).toBe('bees-knees');
  });
  it('finds drinks by another name and by ingredient', () => {
    expect(search('hugo')).toContain('elderflower-spritz');
    expect(search('mezcal lime')).toContain('naked-and-famous');
  });
  it.each([
    ['whisky sour', 'whiskey-sour'],
    ['g&t', 'gin-tonic'],
    ['gin & tonic', 'gin-tonic'],
    ['expresso martini', 'espresso-martini'],
    ['triple sec', 'margarita'],
    ['champagne', 'french-75'],
    ['mocktail', 'mint-lime-cooler'],
    ['old fashion', 'old-fashioned'],
  ])('understands "%s"', (text, id) => expect(search(text)).toContain(id));
  it.each([
    ['margharita', 'margarita'],
    ['daquiri', 'daiquiri'],
    ['mohito', 'mojito'],
    ['manhatten', 'manhattan'],
    ['negorni', 'negroni'],
    ['cosmopolitian', 'cosmopolitan'],
  ])('forgives "%s"', (text, id) => {
    expect(search(text)).toEqual([]);
    expect(closest(RECIPES, { ...NO_FILTERS, text }, none).map((r) => r.id)).toContain(id);
  });
  it('does not guess when nothing is close', () => {
    expect(closest(RECIPES, { ...NO_FILTERS, text: 'zzzzzz' }, none)).toEqual([]);
    expect(closest(RECIPES, { ...NO_FILTERS, text: 'xyz' }, none)).toEqual([]);
  });
  it('counts typing mistakes', () => {
    expect([distance('gin', 'gin'), distance('gni', 'gin'), distance('rumm', 'rum'), distance('', 'rum')]).toEqual([0, 1, 1, 3]);
  });
  it('sorts by strength and by number of ingredients', () => {
    const grams = filterRecipes(RECIPES, { ...NO_FILTERS, sort: 'strong' }, none).map((r) => analyse(r.lines, r.method).alcoholGrams);
    expect(grams).toEqual([...grams].sort((a, b) => b - a));
    const sizes = filterRecipes(RECIPES, { ...NO_FILTERS, sort: 'few' }, none).map((r) => r.lines.length);
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
  });
  it('can show only what the shelf makes', () => {
    expect(filterRecipes(RECIPES, { ...NO_FILTERS, ready: true }, none, new Set(['negroni'])).map((r) => r.id)).toEqual(['negroni']);
    expect(filterRecipes([...RECIPES, { ...RECIPES[0]!, id: 'my-own', custom: true }], startWith('mine'), none).map((r) => r.id)).toEqual(['my-own']);
    // One word in the address, such as #/all/gin. Anything unknown shows every drink.
    expect(startWith('gin')).toEqual({ ...NO_FILTERS, base: 'gin' });
    expect(startWith('creamy')).toEqual({ ...NO_FILTERS, style: 'creamy' });
    expect(startWith('few')).toEqual({ ...NO_FILTERS, need: 'few' });
    for (const word of ['', 'nonsense', 'constructor', '__proto__']) expect(startWith(word)).toEqual(NO_FILTERS);
  });
  it('puts name matches before ingredient matches', () => {
    expect(search('margarita')[0]).toMatch(/margarita/);
  });
  it('combines filters', () => {
    const found = filterRecipes(RECIPES, { ...NO_FILTERS, base: 'none', taste: 'creamy' }, none);
    expect(found.length).toBeGreaterThan(1);
    expect(found.every((r) => r.base === 'none' && r.taste.includes('creamy'))).toBe(true);
  });
  it('suggests similar drinks but not the same one', () => {
    const list = similar(get('negroni'), RECIPES);
    expect(list).toHaveLength(4);
    expect(list.map((r) => r.id)).not.toContain('negroni');
  });
});

describe('ratio lab', () => {
  it('starts every formula from a usable drink', () => {
    for (const formula of FORMULAS) {
      const { finalOz, alcoholGrams } = analyse(labLines(formula, [], []), formula.method);
      expect(finalOz, formula.id).toBeGreaterThan(2);
      expect(alcoholGrams / 14, formula.id).toBeLessThan(2.3);
    }
  });
});

describe('drink names', () => {
  it('has no two drinks with the same name', () => {
    const names = RECIPES.map((r) => plainName(r.name));
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });
  it('finds the next free name, whatever the capitals, accents and spaces', () => {
    const taken = new Set(['pina colada', 'my pina colada', 'mojito']);
    expect(freeName('Porch Light', taken)).toBe('Porch Light');
    expect(freeName('MOJITO ', taken)).toBe('My MOJITO');
    expect(freeName('Piña  Colada', taken)).toBe('My Piña  Colada 2');
    expect(freeName('My Pina Colada', taken)).toBe('My Pina Colada 2');
    const long = 'x'.repeat(60);
    const next = freeName(long, new Set([long, `my ${'x'.repeat(57)}`]));
    expect(next).toHaveLength(60);
    expect(next.endsWith('x 2')).toBe(true);
  });
});
