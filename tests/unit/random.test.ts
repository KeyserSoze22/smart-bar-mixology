// ============================================================================
// THE RANDOM BUTTON
// Plays thousands of taps with a repeatable source of chance, so a failure here is a
// real change in behavior and not bad luck.
// ============================================================================
import { describe, expect, it } from 'vitest';
import { RECIPES } from '../../src/data/recipes';
import type { Recipe } from '../../src/data/types';
import { chance, pickRandom } from '../../src/lib/random';
import { EMPTY, sanitize, type Verdict } from '../../src/state/saved';

/** The same "random" numbers on every run. */
const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Taps the button many times, the way the app does it, and returns what came up. */
function play(pool: readonly Recipe[], taps: number, seed = 1, tried: Record<string, Verdict> = {}): Recipe[] {
  const random = dice(seed);
  const came: Recipe[] = [];
  let rolled: string[] = [];
  for (let i = 0; i < taps; i++) {
    const next = pickRandom(pool, { rolled, tried, current: rolled[0] }, random);
    if (!next) break;
    came.push(next);
    rolled = [next.id, ...rolled.filter((id) => id !== next.id)];
  }
  return came;
}
const share = (list: Recipe[], same: (a: Recipe, b: Recipe) => boolean) => list.slice(1).filter((r, i) => same(r, list[i]!)).length / (list.length - 1);

describe('random drinks', () => {
  it('shows every drink once before any returns', () => {
    for (const seed of [1, 2, 3]) expect(new Set(play(RECIPES, RECIPES.length, seed).map((r) => r.id)).size).toBe(RECIPES.length);
  });

  it('keeps a long gap after that', () => {
    const came = play(RECIPES, RECIPES.length * 5);
    const last = new Map<string, number>();
    let shortest = Infinity;
    came.forEach((r, i) => {
      if (last.has(r.id)) shortest = Math.min(shortest, i - last.get(r.id)!);
      last.set(r.id, i);
    });
    expect(shortest).toBeGreaterThanOrEqual(Math.floor(RECIPES.length * 0.6));
  });

  it('rarely deals two alike in a row', () => {
    // The first half of the list, where there is still a choice, against pure chance.
    const runs = Array.from({ length: 20 }, (_, i) => play(RECIPES, 100, i + 10));
    const average = (same: (a: Recipe, b: Recipe) => boolean) => runs.reduce((sum, run) => sum + share(run, same), 0) / runs.length;
    const chance = (key: 'base' | 'style') => {
      const count = new Map<string, number>();
      for (const r of RECIPES) count.set(r[key], (count.get(r[key]) ?? 0) + 1);
      return [...count.values()].reduce((sum, n) => sum + (n / RECIPES.length) ** 2, 0);
    };
    expect(average((a, b) => a.base === b.base)).toBeLessThan(chance('base') / 2);
    expect(average((a, b) => a.style === b.style)).toBeLessThan(chance('style') / 2);
  });

  it('gives every drink about the same chance to come first', () => {
    const count = new Map<string, number>();
    const random = dice(7);
    for (let i = 0; i < RECIPES.length * 200; i++) {
      const { id } = pickRandom(RECIPES, { rolled: [], tried: {} }, random)!;
      count.set(id, (count.get(id) ?? 0) + 1);
    }
    expect(count.size).toBe(RECIPES.length);
    expect(Math.min(...count.values())).toBeGreaterThan(140);
    expect(Math.max(...count.values())).toBeLessThan(260);
  });

  it('starts differently each time', () => expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => play(RECIPES, 3, seed).map((r) => r.id).join())).size).toBe(8));

  it('skips drinks marked "Not for me", unless there is nothing else', () => {
    const pool = RECIPES.slice(0, 10);
    const no = Object.fromEntries(pool.slice(0, 4).map((r) => [r.id, 'no' as const]));
    expect(play(pool, 60, 1, no).some((r) => no[r.id])).toBe(false);
    expect(play(pool.slice(0, 4), 8, 1, no)).toHaveLength(8);
  });

  it('never returns the drink on the screen', () => {
    const pool = RECIPES.slice(0, 2);
    const came = play(pool, 10);
    expect(came).toHaveLength(10);
    expect(share(came, (a, b) => a === b)).toBe(0);
    expect(pickRandom(pool.slice(0, 1), { rolled: [], tried: {}, current: pool[0]!.id })).toBeUndefined();
    expect(pickRandom([], { rolled: [], tried: {} })).toBeUndefined();
  });

  it('copes with a history of drinks that are gone', () => expect(pickRandom(RECIPES, { rolled: ['my-deleted', 'nope'], tried: {} }, dice(1))).toBeDefined());
});

describe('the source of chance', () => {
  it('spreads evenly, bit by bit and pair by pair', () => {
    const [draws, boxes] = [200_000, 100];
    const single = new Array<number>(boxes).fill(0);
    const pairs = new Array<number>(boxes).fill(0);
    let last = chance();
    for (let i = 0; i < draws; i++) {
      const next = chance();
      expect(next >= 0 && next < 1).toBe(true);
      single[Math.floor(next * boxes)]!++;
      pairs[Math.floor(last * 10) * 10 + Math.floor(next * 10)]!++;
      last = next;
    }
    // Chi-squared with 99 degrees of freedom: about 99 is normal, and a fair source goes
    // over 200 less than once in a hundred million runs.
    const unevenness = (counts: number[]) => counts.reduce((sum, n) => sum + (n - draws / boxes) ** 2 / (draws / boxes), 0);
    expect(unevenness(single)).toBeLessThan(200);
    expect(unevenness(pairs)).toBeLessThan(200);
  });
  it('is what the button uses, and never the weaker one', () => {
    const real = Math.random;
    Math.random = () => { throw new Error('Math.random was used'); };
    try {
      expect(new Set(Array.from({ length: 60 }, () => pickRandom(RECIPES, { rolled: [], tried: {} })!.id)).size).toBeGreaterThan(20);
    } finally {
      Math.random = real;
    }
  });
});

describe('saved random history', () => {
  it('is empty for people who come from an older version', () => expect(sanitize({ version: 1, recent: ['negroni'] })).toMatchObject({ rolled: [], pick: 'all' }));
  it('drops anything odd', () => {
    expect(sanitize({ rolled: ['negroni', 'negroni', 5, null, ''], pick: 'everything' })).toMatchObject({ rolled: ['negroni'], pick: 'all' });
    expect(sanitize({ rolled: Array.from({ length: 5000 }, (_, i) => `x${i}`) }).rolled).toHaveLength(1000);
    expect(sanitize({ ...EMPTY, rolled: ['mai-tai'], pick: 'new' })).toMatchObject({ rolled: ['mai-tai'], pick: 'new' });
  });
});
