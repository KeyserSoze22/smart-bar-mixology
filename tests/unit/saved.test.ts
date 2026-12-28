// ============================================================================
// SAVED DATA AND BACKUPS
// A backup file can come from anyone, so nothing in it is trusted.
// ============================================================================
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RECIPES } from '../../src/data/recipes';
import { EMPTY, localSettings, sanitize, sanitizeRecipe } from '../../src/state/saved';

const mine = { id: 'my-test', name: 'Test', lines: [{ id: 'gin', amount: 2, unit: 'oz' }] };

describe('sanitize', () => {
  it.each([null, undefined, 3, 'text', [], {}])('turns %j into empty data', (input) => expect(sanitize(input)).toEqual(EMPTY));

  it('keeps valid data unchanged', () => {
    const data = { ...EMPTY, have: ['gin'], favourites: ['negroni'], menu: [{ id: 'negroni', servings: 4 }], notes: { negroni: 'Good' }, settings: { ...EMPTY.settings, units: 'ml' as const, show: 'all' as const } };
    expect(sanitize(JSON.parse(JSON.stringify(data)))).toEqual(data);
  });

  it('drops what it does not recognise and limits sizes', () => {
    const result = sanitize({ have: ['gin', 'motor-oil', 7], menu: [{ id: 'negroni', servings: 1e9 }, 'x'], notes: { negroni: 'x'.repeat(9999) }, settings: { units: 'gallons', show: 'yes' } });
    expect(result.have).toEqual(['gin']);
    expect(result.menu).toEqual([{ id: 'negroni', servings: 99 }]);
    expect(result.notes.negroni).toHaveLength(2000);
    expect(result.settings.units).toBe('oz');
    expect(result.settings.show).toBeNull();
  });

  it('is not fooled by special property names', () => {
    const result = sanitize(JSON.parse('{"__proto__":{"polluted":true},"have":["constructor","__proto__"],"notes":{"__proto__":"x"}}'));
    expect(result.have).toEqual([]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('how much is left', () => {
  it('is only low when it is on the shelf, and only used up when it is not', () => {
    const { have, low, out } = sanitize({ have: ['gin', 'lime'], low: ['gin', 'bourbon', 'motor-oil'], out: ['lime', 'bourbon', '__proto__'] });
    expect({ have, low, out }).toEqual({ have: ['gin', 'lime'], low: ['gin'], out: ['bourbon'] });
  });
});

describe('sanitizeRecipe', () => {
  it('accepts a simple recipe and fills in the rest', () => expect(sanitizeRecipe(mine)).toMatchObject({ name: 'Test', custom: true, glass: 'rocks' }));
  it.each([
    ['no name', { ...mine, name: ' ' }],
    ['no usable ingredients', { ...mine, lines: [{ id: 'motor-oil', amount: 1, unit: 'oz' }] }],
    ['an id that could replace a built-in drink', { ...mine, id: 'negroni' }],
  ])('rejects %s', (_, input) => expect(sanitizeRecipe(input)).toBeNull());
  it('keeps the picture, rim and optional parts of a copied recipe', () => {
    const copy = sanitizeRecipe({ ...mine, art: 'lime', rim: 'salt', foam: true, lines: [{ ...mine.lines[0], optional: true }] });
    expect(copy).toMatchObject({ art: 'lime', rim: 'salt', foam: true, lines: [{ optional: true }] });
    expect(sanitizeRecipe({ ...mine, art: '<svg>', rim: 'x' })).toMatchObject({ art: 'none' });
  });
  it('never shakes anything fizzy', () => {
    const lines = [...mine.lines, { id: 'soda-water', amount: 3, unit: 'oz' }];
    expect(sanitizeRecipe({ ...mine, method: 'shake', lines })?.lines[1]?.when).toBe('top');
    expect(sanitizeRecipe({ ...mine, method: 'build', lines })?.lines[1]?.when).toBeUndefined();
  });
  it('only accepts plain hex colors', () => expect(sanitizeRecipe({ ...mine, colors: ['url(https://example.com)', '#ff0000'] })?.colors).toEqual(['#ff0000']));
});

it.each([
  ['en-US', 'oz', 'us'],
  ['en', 'oz', 'us'],
  ['en-GB', 'ml', 'uk'],
  ['en-AU', 'ml', 'au'],
  ['zh-Hant-TW', 'ml', 'us'],
])('starts %s in %s', (language, units, region) => expect(localSettings(language)).toMatchObject({ units, region }));

it('states the right number of recipes in the README', () => {
  const zero = RECIPES.filter((r) => r.base === 'none').length;
  const readme = readFileSync('README.md', 'utf8');
  expect(readme).toContain(`${RECIPES.length} recipes`);
  expect(readme).toContain(`${zero} zero-proof`);
  expect(readFileSync('docs/RECIPES.md', 'utf8')).toContain(`${RECIPES.filter((r) => r.ref === 'iba').length} recipes`);
});
