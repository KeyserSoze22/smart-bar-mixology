// ============================================================================
// HOME PAGE WIDGETS AND THE DRINK OF THE DAY
// A saved page is checked like everything else, and the daily drink is fair and steady.
// ============================================================================
import { describe, expect, it } from 'vitest';
import { RECIPES } from '../../src/data/recipes';
import { startWith } from '../../src/lib/search';
import { drinkOfTheDay, groupName, moved, OTHERS, sanitizeHome, STANDARD, todayPool, YOURS } from '../../src/lib/widgets';
import { sanitize } from '../../src/state/saved';

const days = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);
const some = (n: number) => RECIPES.filter((r) => r.base !== 'none').slice(0, n);

describe('a saved home page', () => {
  it('is the standard one until it is changed', () => {
    for (const nothing of [undefined, null, 'x', {}]) expect(sanitizeHome(nothing)).toBeNull();
    expect(sanitize({ version: 1 }).home).toBeNull();
    expect(sanitizeHome([])).toEqual([]); // emptied on purpose
  });
  it('keeps the standard widgets as they are', () => {
    const kept = sanitizeHome(structuredClone(STANDARD))!;
    expect(kept.map((w) => [w.id, w.kind, w.of, w.tiles])).toEqual(STANDARD.map((w) => [w.id, w.kind, w.of, w.tiles]));
    expect(sanitize(JSON.parse(JSON.stringify(sanitize({ version: 1, home: kept })))).home).toEqual(kept);
  });
  it('drops what makes no sense and repairs the rest', () => {
    expect(sanitizeHome([
      null, 7, { id: 'a', kind: 'nope' }, { id: 'A b', kind: 'moods' }, { id: 'b', kind: 'drinks', of: '__proto__' }, { id: 'b2', kind: 'drink', drink: '../x' },
      { id: 'c', kind: 'drinks', of: 'gin', look: 'huge', most: 9999, title: '  My\u0000 gins  ', extra: 1 },
      { id: 'c', kind: 'moods' }, { id: 'd', kind: 'today', of: 'whatever' }, { id: 'e', kind: 'today' }, { id: 'f', kind: 'tiles', tiles: ['bar', 'bar', 'constructor'] },
    ])).toEqual([
      { id: 'c', kind: 'drinks', of: 'gin', look: 'cards', most: 20, title: 'My gins' },
      { id: 'd', kind: 'today', of: 'auto' },
      { id: 'f', kind: 'tiles', tiles: ['bar'] },
    ]);
  });
  it('is limited in length', () => {
    expect(sanitizeHome(Array.from({ length: 500 }, (_, i) => ({ id: `w${i}`, kind: 'drinks', of: 'gin' })))).toHaveLength(30);
  });
  it('moves a widget to any place', () => {
    expect(moved(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moved(['a', 'b', 'c', 'd'], 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moved(['a', 'b'], 1, 9)).toEqual(['a', 'b']);
  });
});

describe('groups to choose from', () => {
  it('filter by what their name says', () => {
    const field = { Base: 'base', Style: 'style', Taste: 'taste' } as const;
    for (const [heading, words] of Object.entries(OTHERS)) {
      for (const [word, name] of Object.entries(words)) {
        expect(groupName(word), word).toBe(name);
        const filters = startWith(word);
        if (heading in field) expect(filters[field[heading as keyof typeof field]], word).toBe(word);
        else expect(filters.need ?? filters.strength, word).toBe(word);
      }
    }
    for (const [word, name] of Object.entries(YOURS)) expect(groupName(word)).toBe(name);
  });
});

describe('the drink of the day', () => {
  it('stays the same all day, and never comes twice in a row', () => {
    for (const pool of [some(3), some(5), some(40), RECIPES]) {
      const picks = days(20_600, 365).map((day) => drinkOfTheDay(pool, day)!.id);
      expect(days(20_600, 20).map((day) => drinkOfTheDay([...pool], day)!.id)).toEqual(picks.slice(0, 20));
      const twice = picks.filter((id, i) => id === picks[i - 1]).length;
      expect(twice, String(pool.length)).toBeLessThanOrEqual(pool.length === 3 ? 1 : 0);
    }
  });
  it('gives each drink its turn', () => {
    const count = new Map<string, number>();
    for (const day of days(20_600, 2000)) { const { id } = drinkOfTheDay(some(20), day)!; count.set(id, (count.get(id) ?? 0) + 1); }
    expect(count.size).toBe(20);
    for (const n of count.values()) { expect(n).toBeGreaterThan(60); expect(n).toBeLessThan(145); }
  });
  it('rarely changes when the shelf grows', () => {
    const same = days(20_600, 200).filter((day) => drinkOfTheDay(some(40), day) === drinkOfTheDay(some(42), day)).length;
    expect(same).toBeGreaterThan(170);
  });
  it('is quick', () => {
    const start = performance.now();
    for (const day of days(20_600, 50)) drinkOfTheDay(RECIPES, day);
    expect((performance.now() - start) / 50).toBeLessThan(10);
  });
  it('copes with one drink, and with none', () => {
    expect(drinkOfTheDay(some(1), 20_600)).toBe(some(1)[0]);
    expect(drinkOfTheDay([], 20_600)).toBeUndefined();
  });

  const ids = (n: number) => new Set(some(n).map((r) => r.id));
  const pool = (from: string | undefined, ready = new Set<string>(), favourites: string[] = [], tried = {}) => todayPool(from, RECIPES, ready, favourites, tried);
  it('comes from the bar as soon as that can make three drinks', () => {
    expect(pool('auto', ids(2))).toMatchObject({ fromBar: false });
    expect(pool('auto', ids(2)).pool).toHaveLength(RECIPES.length);
    expect(pool('auto', ids(3))).toMatchObject({ fromBar: true, pool: some(3) });
    expect(pool(undefined, ids(3)).fromBar).toBe(true);
    expect(pool('all', ids(3))).toMatchObject({ fromBar: false });
  });
  it('leaves out what is not for you, and falls back when a group is empty', () => {
    const [first] = some(1);
    expect(pool('all', new Set(), [], { [first!.id]: 'no' }).pool).toHaveLength(RECIPES.length - 1);
    expect(pool('favorites', new Set(), ['negroni', 'gone']).pool.map((r) => r.id)).toEqual(['negroni']);
    expect(pool('favorites').pool).toHaveLength(RECIPES.length);
    expect(pool('new', new Set(), [], { negroni: 'great' }).pool.some((r) => r.id === 'negroni')).toBe(false);
  });
});
