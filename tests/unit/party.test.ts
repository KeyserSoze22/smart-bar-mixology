// ============================================================================
// PARTY MENU, COST AND ALLERGENS
// The code is read back with a real QR reader, and a menu address is treated as
// hostile, because a guest opens whatever they are handed.
// ============================================================================
import jsQR from 'jsqr';
import { describe, expect, it } from 'vitest';
import { qrPath, qrSquares } from '../../src/components/Qr';
import { allergensIn } from '../../src/data/allergens';
import { ingredient } from '../../src/data/ingredients';
import { RECIPES } from '../../src/data/recipes';
import type { Recipe } from '../../src/data/types';
import { costOf, currencyOf, money, packOf, pricedIds, readNumber } from '../../src/lib/cost';
import { HOME_URL } from '../../src/lib/edition';
import { allZero, decodeMenu, encodeMenu, MAX_ADDRESS } from '../../src/lib/party';
import { EMPTY, sanitize, sanitizeRecipe } from '../../src/state/saved';

const get = (id: string): Recipe => RECIPES.find((r) => r.id === id)!;
const own = sanitizeRecipe({ id: 'my-punch', name: 'Zoë’s ~50.50_ (half/half) = 100%', base: 'none', glass: 'tiki', colors: ['#e39a3c'], art: 'orange', lines: [{ id: 'orange-juice', amount: 3, unit: 'oz' }, { id: 'orgeat', amount: 0.5, unit: 'oz' }] })!;

/** Photographs the code at a few pixels per square and reads it. */
function scan(text: string): string | undefined {
  const squares = qrSquares(text);
  const zoom = 4;
  const side = squares.length * zoom;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) if (squares[Math.floor(y / zoom)]![Math.floor(x / zoom)]) pixels.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3);
  return jsQR(pixels, side, side)?.data;
}

describe('party menu', () => {
  it('comes back the same, own recipes and awkward names included', () => {
    const menu = decodeMenu(encodeMenu('Tim & Zoë’s ~ 40th. Party_', [get('negroni'), own, get('mojito')]));
    expect(menu.title).toBe('Tim & Zoë’s ~ 40th. Party_');
    expect(menu.drinks.map((d) => d.name)).toEqual(['Negroni', own.name, 'Mojito']);
    expect(menu.drinks[1]).toMatchObject({ recipe: null, alcohol: false, contains: ['nuts'], ingredients: ['orange-juice', 'orgeat'], look: { glass: 'tiki', colors: ['#e39a3c'], art: 'orange' } });
  });

  it('only uses characters that survive in a web address', () => expect(encodeMenu('Tim & Zoë (40)!', [own])).toMatch(/^[A-Za-z0-9%=~._-]+$/));

  it.each([
    ['three drinks', encodeMenu('Friday', [get('negroni'), get('mojito'), own])],
    ['the fullest menu allowed', encodeMenu('A title that is exactly forty characters', RECIPES).slice(0, MAX_ADDRESS - HOME_URL.length - 7)],
  ])('makes a code that a reader understands: %s', (_, code) => {
    const address = `${HOME_URL}#/menu/${code}`;
    expect(address.length).toBeLessThanOrEqual(MAX_ADDRESS);
    expect(scan(address)).toBe(address);
  });

  it('has room for a real party', () => {
    // Twenty drinks with long names is more than any host will mix.
    const longest = [...RECIPES].sort((a, b) => b.id.length - a.id.length).slice(0, 20);
    expect(`${HOME_URL}#/menu/${encodeMenu('A title that is exactly forty characters', longest)}`.length).toBeLessThan(MAX_ADDRESS);
  });

  it('draws the same squares it measured', () => {
    const squares = qrSquares('test');
    const drawn = [...qrPath(squares).matchAll(/M(\d+) (\d+)h(\d+)/g)].reduce((sum, m) => sum + Number(m[3]), 0);
    expect(drawn).toBe(squares.flat().filter(Boolean).length);
    expect(squares[0]!.some(Boolean) || squares.some((row) => row[0])).toBe(false); // clear edge
  });

  it.each(['', '~', '%E0%A4%A', 'constructor.__proto__', '=.=_._', '=%3Cimg%3E_x_y_z_motor-oil', '~%00%E2%80%AE'])('gives an empty menu for %j', (code) => expect(decodeMenu(code)).toEqual({ title: '', drinks: [] }));

  it('drops what it does not recognize and cuts long text', () => {
    const menu = decodeMenu(`negroni.negroni.made-up.=${'x'.repeat(500)}_constructor_zzz_<svg>_gin_toString~${'y'.repeat(500)}`);
    expect(menu.title).toHaveLength(40);
    expect(menu.drinks).toHaveLength(2);
    expect(menu.drinks[1]).toMatchObject({ ingredients: ['gin'], alcohol: true, look: { glass: 'rocks', colors: ['#d9a45c'], art: 'none' } });
    expect(menu.drinks[1]!.name).toHaveLength(60);
    expect(decodeMenu(RECIPES.map((r) => r.id).join('.')).drinks).toHaveLength(60);
  });

  it('sends guests to the alcohol-free edition only when nothing contains alcohol', () => {
    expect(allZero([get('hibiscus-sour'), own])).toBe(true);
    expect(allZero([get('hibiscus-sour'), get('negroni')])).toBe(false);
    expect(allZero([])).toBe(false);
  });
});

describe('allergens', () => {
  it('finds egg, milk, nuts, coconut, fish and gluten', () => {
    const inDrink = (id: string) => allergensIn(get(id).lines.map((l) => l.id));
    expect(inDrink('maple-nog')).toEqual(['egg', 'milk']);
    expect(inDrink('mai-tai')).toEqual(['nuts']);
    expect(inDrink('pina-colada')).toContain('coconut');
    expect(inDrink('bloody-mary')).toContain('fish');
    expect(inDrink('black-velvet')).toContain('gluten');
    expect(inDrink('negroni')).toEqual([]);
  });
  it('misses no ingredient whose own description names one', () => {
    const words = /\b(egg|milk|cream|butter|almond|nuts|coconut|anchovy|stout|lager)\b/i;
    // A cream liqueur by name only, and texture words in a description.
    const innocent = ['cold-brew', 'peach-liqueur'];
    const missed = RECIPES.flatMap((r) => r.lines.map((l) => l.id)).filter((id) => words.test(`${ingredient(id).name} ${ingredient(id).about ?? ''}`) && !allergensIn([id]).length && !innocent.includes(id));
    expect([...new Set(missed)]).toEqual([]);
  });
});

describe('cost', () => {
  const prices = { gin: { paid: 25.4 }, 'red-aperitivo': { paid: 25.4, oz: 50.8 }, 'sweet-vermouth': { paid: 12.7 }, lime: { paid: 0.5 }, mint: { paid: 3 } };

  it('adds up bottles by size', () => {
    // 1 oz of each: $1.00, $0.50 from the double-size bottle, and $0.50.
    const cost = costOf([{ recipe: get('negroni'), servings: 1 }], prices)!;
    expect(cost.total).toBeCloseTo(2, 5);
    expect(cost.missing).toEqual([]);
    expect(costOf([{ recipe: get('negroni'), servings: 4 }], prices)).toMatchObject({ drinks: 4 });
  });
  it('counts juice as fruit, and names what has no price', () => {
    // A Gimlet: 2 oz of gin, and three quarters of a lime at one ounce each.
    const cost = costOf([{ recipe: get('gimlet'), servings: 1 }], prices)!;
    expect(cost.total).toBeCloseTo(2 + 0.375, 5);
    expect(costOf([{ recipe: get('daiquiri'), servings: 1 }], prices)).toMatchObject({ missing: ['white-rum'] });
  });
  it('says nothing when nothing has a price', () => expect(costOf([{ recipe: get('old-fashioned'), servings: 1 }], prices)).toBeNull());
  it('leaves out pennies and optional parts', () => {
    expect(pricedIds([get('margarita')])).toEqual(['tequila', 'orange-liqueur', 'lime']);
    for (const id of ['simple-syrup', 'sugar', 'salt', 'water', 'nutmeg']) expect(packOf(id), id).toBeNull();
  });
  it('gives a sensible cost for every drink', () => {
    // Everything at $20 a pack and $1 a fruit: no drink should use a whole pack.
    const all = Object.fromEntries(pricedIds(RECIPES).map((id) => [id, { paid: packOf(id)!.word === 'each' ? 1 : 20 }]));
    for (const recipe of RECIPES) {
      const cost = costOf([{ recipe, servings: 1 }], all);
      if (cost) expect(cost.total, recipe.name).toBeLessThan(18);
      expect(cost?.missing ?? [], recipe.name).toEqual([]);
    }
  });
  it.each([['24.99', 24.99], ['24,99', 24.99], [' 3 ', 3], ['', null], ['0', null], ['1.2.3', null], ['abc', null]])('reads %j as %j', (typed, value) => expect(readNumber(typed)).toBe(value));
  it('starts with the local currency', () => {
    expect([currencyOf('US'), currencyOf('DE'), currencyOf('GB'), currencyOf('ZZ'), currencyOf(undefined)]).toEqual(['USD', 'EUR', 'GBP', 'USD', 'USD']);
    expect(money(2.5, 'USD', 'en-US')).toBe('$2.50');
  });
});

it('decides for itself whether an own recipe is alcohol-free', () => {
  const make = (base: string, id: string) => sanitizeRecipe({ id: 'my-x', name: 'X', base, lines: [{ id, amount: 2, unit: 'oz' }] })!.base;
  expect([make('none', 'gin'), make('gin', 'gin'), make('gin', 'soda-water')]).toEqual(['aperitif', 'gin', 'none']);
});

it('keeps good prices from a backup and drops bad ones', () => {
  const saved = sanitize({ prices: { gin: { paid: 25, oz: 33.8 }, rye: { paid: -4 }, salt: { paid: 1 }, 'motor-oil': { paid: 9 }, vodka: 12, lime: { paid: 0.5, oz: 'big' } }, party: 'x'.repeat(99), settings: { currency: 'DOGE' } });
  expect(saved.prices).toEqual({ gin: { paid: 25, oz: 33.8 }, lime: { paid: 0.5 } });
  expect(saved.party).toHaveLength(40);
  expect(saved.settings.currency).toBe(EMPTY.settings.currency);
  // Someone who used the app before it had prices.
  expect(sanitize({ settings: { units: 'ml' } }, 'EUR').settings).toMatchObject({ units: 'ml', currency: 'EUR' });
  expect(sanitize({ settings: { currency: 'GBP' } }, 'EUR').settings.currency).toBe('GBP');
});
