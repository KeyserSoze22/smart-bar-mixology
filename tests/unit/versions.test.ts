// Versions of a drink: which card is on top, and what survives odd or missing data.
import { describe, expect, it } from 'vitest';
import { RECIPES } from '../../src/data/recipes';
import type { Recipe } from '../../src/data/types';
import { ownName, topCards, versionsOf } from '../../src/lib/versions';
import { sanitize, sanitizeRecipe } from '../../src/state/saved';

const negroni = RECIPES.find((r) => r.id === 'negroni')!;
const version = (id: string, name: string, from = 'negroni'): Recipe => ({ ...negroni, id, name, custom: true, ...(from ? { from } : {}) });
const byName = (list: Recipe[]) => [...list].sort((a, b) => a.name.localeCompare(b.name, 'en'));
const mine = version('my-a', 'My Negroni');
const second = version('my-b', 'My Negroni 2');
const all = byName([...RECIPES, mine, second]);

describe('versions of a drink', () => {
  it('lists one card per drink, in the place of the original', () => {
    expect(topCards(RECIPES, {})).toBe(RECIPES); // nothing to do for most people
    expect(topCards(all, {}).map((r) => r.id)).toEqual(RECIPES.map((r) => r.id));
    const chosen = topCards(all, { negroni: 'my-b' }).map((r) => r.id);
    expect(chosen).toEqual(RECIPES.map((r) => (r.id === 'negroni' ? 'my-b' : r.id)));
  });
  it('falls back when the chosen version or the original is gone', () => {
    expect(topCards(all, { negroni: 'my-deleted' }).some((r) => r.id === 'negroni')).toBe(true);
    const without = all.filter((r) => r.id !== 'negroni');
    const left = topCards(without, {}).filter((r) => r.from);
    expect(left.map((r) => r.id)).toEqual(['my-a']);
  });
  it('puts the original first, whichever version is open', () => {
    for (const r of [negroni, mine, second]) expect(versionsOf(r, all).map((v) => v.id)).toEqual(['negroni', 'my-a', 'my-b']);
  });
  it('names a version after the original', () => {
    expect(ownName(negroni, all)).toBe('My Negroni');
    expect(ownName(second, all)).toBe('My Negroni');
    expect(ownName(version('my-tea', 'My Tea', ''), all)).toBe('My Tea');
    expect(ownName({ ...negroni, name: 'x'.repeat(60) }, all)).toHaveLength(60);
  });
  it('checks what comes from a backup', () => {
    expect(sanitizeRecipe(mine)!.from).toBe('negroni');
    for (const from of ['my-a', '../x', '<b>', 7, null, '']) expect(sanitizeRecipe({ ...mine, from })).not.toHaveProperty('from');
    const saved = sanitize(JSON.parse('{"main":{"negroni":"my-a","__proto__":"x","a b":"c","mojito":5}}'));
    expect(saved.main).toEqual({ negroni: 'my-a' });
    expect(sanitize({}).main).toEqual({});
  });
});
