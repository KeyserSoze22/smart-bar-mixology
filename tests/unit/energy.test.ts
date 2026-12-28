// Calories against published values, and the dates of the originals against their stories.
import { afterEach, describe, expect, it } from 'vitest';
import { setOwnItems } from '../../src/data/ingredients';
import { since } from '../../src/data/originals';
import { RECIPE_BY_ID, RECIPES } from '../../src/data/recipes';
import { STORIES } from '../../src/data/stories';
import type { IngredientId, Line, Unit } from '../../src/data/types';
import { calories, roundCalories } from '../../src/lib/energy';
import { analyseRecipe } from '../../src/lib/strength';
import { filterRecipes, NO_FILTERS } from '../../src/lib/search';

const of = (id: string, amount: number, unit: Unit = 'oz') => calories({ id: id as IngredientId, amount, unit } as Line);
const drink = (id: string) => analyseRecipe(RECIPE_BY_ID.get(id)!).kcal;

describe('calories', () => {
  // Public health tables: a 1.5 oz shot is about 100, 5 oz of wine 120 to 125, a 12 oz beer 140 to 150.
  it.each([['vodka', 1.5, 94, 103], ['white-wine', 5, 100, 128], ['red-wine', 5, 108, 130], ['lager', 12, 130, 155], ['irish-cream', 1, 88, 98], ['cream', 1, 98, 104], ['simple-syrup', 1, 68, 78], ['orange-juice', 8, 80, 115], ['milk', 8, 140, 160]])('%s, %s oz: between %s and %s', (id, oz, low, high) => {
    expect(of(id, oz)).toBeGreaterThanOrEqual(low);
    expect(of(id, oz)).toBeLessThanOrEqual(high);
  });
  it('counts pieces and small measures', () => {
    expect(of('egg', 1, 'piece')).toBe(72);
    expect(of('sugar', 1, 'tsp')).toBeCloseTo(16, 0);
    expect(of('sugar-cube', 1, 'cube')).toBe(16);
    expect(of('mint', 8, 'leaf')).toBe(0);
    expect(of('soda-water', 6)).toBe(0);
  });
  it.each([['manhattan', 150, 200], ['daiquiri', 160, 215], ['dry-martini', 150, 215], ['margarita', 170, 260], ['pina-colada', 250, 420], ['old-fashioned', 140, 185]])('a %s has between %s and %s', (id, low, high) => {
    expect(drink(id)).toBeGreaterThan(low);
    expect(drink(id)).toBeLessThan(high);
  });
  it('every drink has a believable number, and alcohol is always in it', () => {
    for (const r of RECIPES) {
      const { kcal, alcoholGrams } = analyseRecipe(r);
      expect(kcal, r.id).toBeLessThan(700);
      expect(kcal, r.id).toBeGreaterThanOrEqual(alcoholGrams * 6.9);
    }
  });
  it('rounds to the nearest five', () => expect([2, 3, 187, 188].map(roundCalories)).toEqual([0, 5, 185, 190]));
  it('sorts by them', () => {
    const list = filterRecipes([...RECIPES], { ...NO_FILTERS, sort: 'lean' }, new Set()).map((r) => analyseRecipe(r).kcal);
    expect(list).toEqual([...list].sort((a, b) => a - b));
  });
  describe('of an own ingredient', () => {
    afterEach(() => setOwnItems([]));
    it('follow what it is closest to', () => {
      setOwnItems([{ id: 'x-oat', name: 'Oat cream', aisle: 'dairy', abv: 0, like: 'cream' }, { id: 'x-rum', name: 'My rum', aisle: 'spirits', abv: 80 }]);
      expect(of('x-oat', 1)).toBe(of('cream', 1));
      expect(of('x-rum', 1)).toBeCloseTo(2 * of('white-rum', 1), 5);
    });
  });
});

describe('the originals', () => {
  const originals = RECIPES.filter((r) => since(r.id));
  it('are the ones on record before 1920', () => {
    expect(originals.length).toBeGreaterThan(20);
    for (const id of ['old-fashioned', 'manhattan', 'dry-martini', 'negroni', 'whiskey-sour']) expect(since(id)).toBeDefined();
    for (const id of ['mai-tai', 'cosmopolitan', 'constructor', 'my-old-fashioned']) expect(since(id)).toBeUndefined();
    for (const r of originals) expect(Number(/\d{4}/.exec(since(r.id)!)![0]), r.id).toBeLessThan(1920);
  });
  it('have a date that their own story gives', () => {
    for (const r of originals) expect(STORIES[r.id], r.id).toContain(/\d{4}s?/.exec(since(r.id)!)![0]);
  });
  it('can be shown on their own', () => expect(filterRecipes([...RECIPES], { ...NO_FILTERS, need: 'original' }, new Set())).toEqual(originals));
});
