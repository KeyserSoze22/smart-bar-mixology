// ============================================================================
// PLANNING A PARTY: the drinks it picks, how it shares them out, and the work ahead
// ============================================================================
import { describe, expect, it } from 'vitest';
import { PRODUCTS } from '../../src/data/menuWords';
import { RECIPES } from '../../src/data/recipes';
import { ahead, iceFor, nextPart, partOf, partsFor, share, suggest, type Part } from '../../src/lib/host';
import { typedBottles } from '../../src/lib/bottles';
import { allZero } from '../../src/lib/party';
import type { Recipe } from '../../src/data/types';

const get = (id: string) => RECIPES.find((r) => r.id === id)!;
const ask = (part: Part, have: string[] = [], more: { seen?: string[]; chosen?: Recipe[]; zero?: boolean; recipes?: Recipe[] } = {}) =>
  suggest(part, { recipes: more.recipes ?? RECIPES, have: new Set(have), chosen: more.chosen ?? [], seen: new Set(more.seen), zero: more.zero ?? false, judge: null });

describe('suggestions', () => {
  it('has several drinks for every part, each one only for its own', () => {
    for (const zero of [false, true]) {
      for (const part of partsFor(zero)) {
        const seen: string[] = [];
        for (let i = 0; i < 4; i++) {
          const pick = ask(part, [], { seen, zero });
          expect(pick, `${part} ${i}`).toBeDefined();
          expect(allZero([pick!])).toBe(zero || part === 'zero');
          expect(['hot', 'blend']).not.toContain(pick!.method);
          seen.push(pick!.id);
        }
        expect(new Set(seen).size).toBe(4);
      }
    }
  });
  it('starts with what is on the shelf', () => {
    expect(ask('sour', ['white-rum', 'lime'])!.id).toBe('daiquiri');
    expect(ask('strong', ['gin', 'sweet-vermouth', 'red-aperitivo'])!.id).toBe('negroni');
  });
  it('gives up once every drink was seen', () => {
    expect(ask('sour', [], { recipes: [get('daiquiri')], seen: ['daiquiri'] })).toBeUndefined();
  });
  it('fills what the menu lacks', () => {
    expect(nextPart([], false)).toBe('bubbles');
    expect(nextPart([get('gin-rickey'), get('daiquiri')], false)).toBe('zero');
    expect(partOf(get('negroni'), false)).toBe('strong');
  });
});

describe('sharing out', () => {
  it('adds up, keeps the proportions and leaves nobody out', () => {
    expect(share([1, 1, 1], 18)).toEqual([6, 6, 6]);
    expect(share([1, 1, 1], 20).reduce((a, b) => a + b)).toBe(20);
    expect(share([10, 4, 4], 21)).toEqual([12, 5, 4]);
    expect(share([9, 1, 1], 3).every((n) => n >= 1)).toBe(true);
    expect(share([], 18)).toEqual([]);
    expect(share([1], 250)).toEqual([99]);
  });
  it('plans ice in the units people use', () => {
    expect(iceFor(6, 'oz')).toBe(9);
    expect(iceFor(6, 'ml')).toBe(5);
  });
});

it('sorts the work before a party', () => {
  const work = ahead([{ recipe: get('negroni'), servings: 6 }, { recipe: get('daiquiri'), servings: 6 }, { recipe: get('gin-rickey'), servings: 6 }]);
  expect(work.early.map((r) => r.id)).toEqual(['negroni']);
  expect(work.sameDay.map((r) => r.id)).toContain('daiquiri');
  expect(work.squeeze).toEqual([{ id: 'lime', count: Math.ceil(6 * 0.75 + 6 * get('gin-rickey').lines.find((l) => l.id === 'lime-juice')!.amount) }]);
  expect(work.syrups).toEqual([{ id: 'simple-syrup', oz: 5 }]);
  expect(work.bubbles).toEqual(['soda-water']);
});

const first = (id: 'vodka' | 'coffee-liqueur') => PRODUCTS[id]!.split('|').find((name) => name.length > 5)!;
it('knows what is in a bottle from its typed name', () => {
  expect(typedBottles(first('coffee-liqueur'))).toEqual(['coffee-liqueur']);
  expect(typedBottles(first('vodka'))).toEqual(['vodka']);
  expect(typedBottles('table')).toEqual([]);
});
