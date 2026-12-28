// Own ingredients: one name each, checked like all saved data, and counted for real.
import { afterEach, describe, expect, it } from 'vitest';
import { allergensIn } from '../../src/data/allergens';
import { INGREDIENTS, ingredient, isFizzy, isIngredient, setOwnItems } from '../../src/data/ingredients';
import { RECIPE_BY_ID } from '../../src/data/recipes';
import type { IngredientId, OwnItem, Recipe } from '../../src/data/types';
import { packOf } from '../../src/lib/cost';
import { distinctItems, freeItemName, itemNamed, kindFrom } from '../../src/lib/items';
import { matchRecipe } from '../../src/lib/match';
import { plainThing } from '../../src/lib/names';
import { finishRecipe } from '../../src/lib/own';
import { decodeMenu, encodeMenu } from '../../src/lib/party';
import { shoppingList } from '../../src/lib/shopping';
import { stepsFor } from '../../src/lib/steps';
import { analyse } from '../../src/lib/strength';
import { sanitize, sanitizeItem, sanitizeRecipe } from '../../src/state/saved';

const id = (text: string) => text as IngredientId;
const PLUM: OwnItem = { id: 'x-plum', name: 'Plum gin', aisle: 'spirits', abv: 30, like: 'gin' };
const JAM: OwnItem = { id: 'x-jam', name: 'Fig jam', aisle: 'syrups', abv: 0 };
const NUT: OwnItem = { id: 'x-nut', name: 'Pistachio syrup', aisle: 'syrups', abv: 0, like: 'orgeat' };
const POP: OwnItem = { id: 'x-pop', name: 'Pear pop', aisle: 'mixers', abv: 0, fizzy: true };
const drink = (...ids: string[]) => finishRecipe({ name: 'Test', method: 'shake' }, ids.map((i) => ({ id: id(i), amount: 1, unit: 'oz' as const })), 'my-test')!;
afterEach(() => setOwnItems([]));

describe('names', () => {
  it('no two built-in ingredients share one', () => {
    const names = Object.keys(INGREDIENTS).flatMap((i) => [...new Set([ingredient(i).name, ingredient(i).say ?? ingredient(i).name].map(plainThing))]);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });
  it.each([['Gin', 'gin'], [' london DRY gin ', 'gin'], ['Limes', 'lime'], ['Lime-juice', 'lime-juice'], ['cachaca', 'cachaca'], ['Blue Curacao', 'blue-curacao'], ['strawberries', 'strawberry'], ['fig  JAM', 'x-jam'], ['Fig jams', 'x-jam']])('%s is taken', (name, by) => expect(itemNamed(name, [JAM])).toBe(by));
  it.each(['Plum gin', 'Fig', 'Jam', 'Ginger', 'Yuzu', 'Glass', '梅酒'])('%s is free', (name) => expect(itemNamed(name, [JAM])).toBeUndefined());
  it('its own name is free while it is being changed', () => expect(itemNamed('Fig Jam', [JAM], 'x-jam')).toBeUndefined());
  it.each([['Plum gin', 'spirits'], ['Rose Syrup', 'syrups'], ['Pear juice', 'fresh'], ['Walnut bitters', 'bitters'], ['Peach liqueur', 'liqueurs'], ['Yuzu', undefined], ['', undefined]])('the kind of “%s” is %s', (name, kind) => expect(kindFrom(name)).toBe(kind));
  it('twins from a backup are renamed, not lost', () => {
    expect(freeItemName('Gin', [])).toBe('My Gin');
    expect(distinctItems([JAM, { ...JAM, id: 'x-two' }, { ...JAM, id: 'x-three', name: 'Vodka' }]).map((i) => i.name)).toEqual(['Fig jam', 'My Fig jam', 'My Vodka']);
  });
});

describe('saved data', () => {
  it('keeps good ones, with the shelf, prices and recipes that use them', () => {
    const recipe = { id: 'my-a', name: 'A', lines: [{ id: 'x-plum', amount: 2, unit: 'oz' }] };
    const saved = sanitize({ items: [PLUM, JAM], have: ['x-plum', 'x-gone'], low: ['x-plum'], prices: { 'x-plum': { paid: 20 } }, custom: [recipe] });
    expect(saved).toMatchObject({ items: [PLUM, JAM], have: ['x-plum'], low: ['x-plum'], prices: { 'x-plum': { paid: 20 } } });
    expect(saved.custom[0]?.lines).toHaveLength(1);
    expect(sanitize(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
  });
  it('drops an ingredient that nobody knows', () => expect(sanitizeRecipe({ id: 'my-a', name: 'A', lines: [{ id: 'x-gone', amount: 2, unit: 'oz' }] })).toBeNull());
  it.each([[null], ['x'], [{ ...JAM, id: 'gin' }], [{ ...JAM, id: 'x-../a' }], [{ ...JAM, name: ' \u202e ' }], [{ ...JAM, name: '!!' }]])('rejects %j', (bad) => expect(sanitizeItem(bad)).toBeNull());
  it('repairs what it can', () => expect(sanitizeItem({ ...JAM, aisle: 'garage', abv: 900, like: '__proto__', extra: 1 })).toEqual({ id: 'x-jam', name: 'Fig jam', aisle: 'pantry', abv: 95 }));
  it('forgets them all with empty data', () => {
    sanitize({ items: [JAM] });
    expect(isIngredient('x-jam')).toBe(true);
    sanitize({});
    expect(isIngredient('x-jam')).toBe(false);
    expect(ingredient('x-jam').name).toBe('Removed ingredient'); // no crash in a recipe being written
    expect(() => ingredient('nonsense')).toThrow();
  });
});

describe('in a drink', () => {
  it('its alcohol counts', () => {
    setOwnItems([PLUM, JAM]);
    expect(analyse([{ id: id('x-plum'), amount: 2, unit: 'oz' }], 'stir').alcoholGrams).toBeCloseTo(14, 0);
    expect(drink('x-plum', 'lemon-juice').base).toBe('gin');
    expect(drink('x-jam', 'lemon-juice').base).toBe('none');
  });
  it('a drink stops being alcohol-free when its ingredient turns out to have alcohol', () => {
    setOwnItems([JAM]);
    const before = drink('x-jam', 'lemon-juice');
    setOwnItems([{ ...JAM, abv: 12 }]);
    expect(sanitizeRecipe(before)?.base).not.toBe('none');
  });
  it('a fizzy one is never shaken', () => {
    setOwnItems([POP, { ...POP, id: 'x-cola', name: 'Cherry cola', fizzy: undefined, like: 'cola' }]);
    expect(isFizzy('x-cola')).toBe(true);
    for (const pop of ['x-pop', 'x-cola']) expect(drink('gin', pop).lines[1]?.when).toBe('top');
  });
  it('shows up in the steps, the shopping list and the prices', () => {
    setOwnItems([PLUM]);
    const mine = drink('x-plum', 'lemon-juice');
    expect(JSON.stringify(stepsFor(mine))).toContain('Plum gin');
    expect(shoppingList([{ recipe: mine, servings: 2 }], new Set(), 'oz')[0]).toMatchObject({ name: 'Plum gin', buy: '1 bottle', aisle: 'spirits' });
    expect(packOf('x-plum')?.word).toBe('bottle');
  });
});

describe('standing in', () => {
  const recipe = (name: string): Recipe => RECIPE_BY_ID.get(name)!;
  it('can replace what it is closest to, marked as a swap', () => {
    setOwnItems([PLUM]);
    const match = matchRecipe(recipe('negroni'), new Set(['x-plum', 'red-aperitivo', 'sweet-vermouth']));
    expect(match).toMatchObject({ status: 'swap', swaps: [{ need: 'gin', use: 'x-plum' }] });
  });
  it('never brings alcohol into a drink without it', () => {
    const hard = { ...POP, name: 'Hard cola', like: 'cola' as const, abv: 5 };
    const cola = [...RECIPE_BY_ID.values()].find((r) => r.lines.some((l) => l.id === 'cola'))!;
    const others = cola.lines.map((l) => l.id).filter((i) => i !== 'cola').map((i) => ingredient(i).from?.id ?? i);
    setOwnItems([hard]);
    expect(matchRecipe(cola, new Set([...others, 'x-pop'])).status).toBe('missing');
    setOwnItems([{ ...hard, abv: 0 }]);
    expect(matchRecipe(cola, new Set([...others, 'x-pop'])).status).toBe('swap');
  });
});

describe('on the menu for guests', () => {
  it('travels with its name, its alcohol and its allergens', () => {
    setOwnItems([PLUM, NUT]);
    expect(allergensIn([id('x-nut')])).toEqual(['nuts']);
    const code = encodeMenu('Friday', [drink('x-plum', 'x-nut', 'lemon-juice'), { ...drink('x-nut', 'soda-water'), name: 'Soft' }]);
    setOwnItems([]); // the guest's phone knows none of them
    const [strong, soft] = decodeMenu(code).drinks;
    expect(strong).toMatchObject({ others: ['Plum gin', 'Pistachio syrup'], ingredients: ['lemon-juice'], alcohol: true, contains: ['nuts'] });
    expect(soft).toMatchObject({ name: 'Soft', others: ['Pistachio syrup'], alcohol: false, contains: ['nuts'] });
  });
  it('awkward names survive, and nonsense is dropped', () => {
    setOwnItems([{ ...PLUM, name: 'A_b.c~d+e (50%)' }]);
    expect(decodeMenu(encodeMenu('', [drink('x-plum')])).drinks[0]?.others).toEqual(['A_b.c~d+e (50%)']);
    expect(decodeMenu('=X_rocks_d9a45c_lime_+2+gin+A_+1+__proto__+B_+1++%_+1++Ok').drinks[0]).toMatchObject({ others: ['Ok'], alcohol: true });
  });
});
