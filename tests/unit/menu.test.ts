// ============================================================================
// READING MENUS AND GUESSING AMOUNTS
// The app's own recipes are the yardstick for the guesses: hide the amounts, guess
// them from the ingredients alone, and compare.
// ============================================================================
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INGREDIENTS, ingredient } from '../../src/data/ingredients';
import { COMMON, PAIRS, PRODUCTS } from '../../src/data/menuWords';
import { RECIPES } from '../../src/data/recipes';
import type { IngredientId } from '../../src/data/types';
import { arrange, type Word } from '../../src/lib/columns';
import { build, guess, type Guess } from '../../src/lib/guess';
import { clean, MAX_DRINKS, readMenu } from '../../src/lib/menuText';
import { finishRecipe } from '../../src/lib/own';
import { flatten } from '../../src/lib/reader';
import { analyse, balance } from '../../src/lib/strength';
import { CLASSIC, MISREAD, ONE_LINE, WORDY } from '../fixtures/menus';

const read = (text: string) => readMenu(text, RECIPES);
const amounts = (g: Guess | null) => Object.fromEntries((g?.lines ?? []).map((l) => [l.id, l.amount]));
const one = (text: string) => {
  const [drink] = read(text);
  return { drink: drink!, result: guess(drink!, RECIPES)! };
};

// --- Menu text --------------------------------------------------------------
describe('menu text', () => {
  it.each([
    ['names over lists', CLASSIC, ['Smoke Signal', 'Velvet Hour', 'Garden Party', 'The Night Shift', 'Negroni', 'Whiskey Sour']],
    ['one line each, and names alone', ONE_LINE, ['Lucky Penny', 'Low Tide', 'Paper Lantern', 'Mezcal Negroni', 'Smoked Old Fashioned', 'Espresso Martini']],
    ['long descriptions that wrap', WORDY, ['Porch Light', 'Harvest Moon', 'Lavender Haze', 'Rosemary Paloma']],
    ['misread letters', MISREAD, ['Smoke Signal', 'Mai Tal', 'Velvet Hour', 'Pina Coiada']],
  ])('finds every drink: %s', (_, text, names) => expect(read(text).map((d) => d.name)).toEqual(names));

  it('sees through misread letters', () => {
    const [smoke, maiTai, velvet] = read(MISREAD);
    expect(smoke!.ids).toEqual(['mezcal', 'grapefruit-juice', 'lime-juice', 'agave']);
    expect(maiTai!.ids).toEqual(['gold-rum', 'orange-liqueur', 'orgeat', 'lime-juice']);
    expect(maiTai!.named?.id).toBe('mai-tai');
    expect(velvet!.ids).toContain('sweet-vermouth');
  });

  it('tells a garnish from an ingredient', () => {
    expect(one('Test\ngin, dry vermouth, lemon twist').drink.ids).toEqual(['gin', 'dry-vermouth']);
    expect(one('Test\ngin, dry vermouth, lemon').drink.ids).toEqual(['gin', 'dry-vermouth']);
    expect(one('Test\nbourbon, lemon, honey').drink.ids).toContain('lemon-juice');
    expect(one('Test\ntequila, lime, agave, salt rim').drink).toMatchObject({ rim: 'salt', ids: ['tequila', 'lime-juice', 'agave'] });
  });

  it('lists what it does not know instead of hiding it', () => expect(one('Haze\nvodka, lavender syrup, lemon').drink).toMatchObject({ unknown: ['lavender'], ids: ['vodka', 'simple-syrup', 'lemon-juice'] }));

  it('joins an ingredient that was cut by the end of a line', () => expect(one('Velvet\nbourbon, sweet vermouth, orange\nbitters 14').drink.ids).toEqual(['bourbon', 'sweet-vermouth', 'orange-bitters']));

  it.each([['Smoke Signal ........ 15', 'Smoke Signal'], ['$14 Velvet Hour', 'Velvet Hour'], ['gin, lime, mint | 12.50', 'gin, lime, mint'], ['Garden Party 13 / 45', 'Garden Party'], ['Low Tide (210 cal) £9', 'Low Tide'], ['• Lucky Penny •', 'Lucky Penny'], ['Lucky Penny   i', 'Lucky Penny'], ['Plan B', 'Plan B']])('takes the price off %j', (line, expected) => expect(clean(line)).toBe(expected));

  it('copes with anything', () => {
    for (const text of ['', '\n\n', '14\n15', '<script>alert(1)</script>', '\u202e\u0000', 'a'.repeat(8000), 'gin,'.repeat(2000), 'constructor\n__proto__, toString']) expect(Array.isArray(read(text))).toBe(true);
    expect(read('Test\ngin, lime\n'.repeat(300)).length).toBeLessThanOrEqual(MAX_DRINKS);
  });

  it('reads a long menu quickly', () => {
    const start = performance.now();
    read(`${CLASSIC}${WORDY}${MISREAD}`.repeat(4));
    expect(performance.now() - start).toBeLessThan(1500);
  });
});

// --- Words ------------------------------------------------------------------
describe('menu words', () => {
  const lists = [COMMON, PRODUCTS].flatMap((words) => Object.entries(words) as [IngredientId, string][]);

  it('point to real ingredients and never disagree', () => {
    const seen = new Map<string, string>();
    for (const [id, words] of lists) {
      expect(INGREDIENTS[id], id).toBeDefined();
      for (const word of words.split('|')) {
        expect(word, word).toMatch(/^[a-z0-9 -]+$/);
        expect(seen.get(word) ?? id, `"${word}" is both ${seen.get(word)} and ${id}`).toBe(id);
        seen.set(word, id);
      }
    }
    for (const [, ids] of PAIRS) for (const id of ids) expect(INGREDIENTS[id]).toBeDefined();
  });

  it('never put a product name on the screen', () => {
    // Every product, read from a menu, comes back as a style and is not echoed anywhere.
    for (const [id, words] of Object.entries(PRODUCTS) as [IngredientId, string][]) {
      for (const word of words.split('|')) {
        const { drink, result } = one(`Test Drink\n${word}, gin, lemon`);
        expect(drink.unknown, word).toEqual([]);
        expect(drink.ids.length, word).toBeGreaterThanOrEqual(id === 'gin' ? 2 : 1);
        const shown = [...result.lines.map((l) => ingredient(l.id).name), result.like?.name ?? '', result.family ?? ''].join(' ').toLowerCase();
        expect(shown.includes(word) && !ingredient(id).name.toLowerCase().includes(word), word).toBe(false);
      }
    }
  });
});

// --- Guesses ----------------------------------------------------------------
describe('best guess', () => {
  it('uses the real recipe when it knows the drink', () => {
    const { result } = one('Negroni\ngin, bitter aperitivo, sweet vermouth, orange peel');
    expect(result).toMatchObject({ how: 'same', like: { id: 'negroni' } });
    expect(amounts(result)).toEqual({ gin: 1, 'red-aperitivo': 1, 'sweet-vermouth': 1 });
    expect(one('Espresso Martini 14').result).toMatchObject({ how: 'name', like: { id: 'espresso-martini' } });
  });
  it('recognizes a classic with one part changed', () => expect(one('Backyard\nmezcal, bitter aperitivo, sweet vermouth, orange').result.like?.name).toMatch(/Negroni/));
  it('keeps what a menu leaves out of a drink it knows', () => expect(amounts(one('Pina Colada\nwhite rum, pineapple, coconut cream').result)).toHaveProperty('lime-juice'));
  it('builds a sour that balances, and adds the sugar a menu forgot', () => {
    const { result } = one('Garden Party\ngin, elderflower, cucumber, lemon, soda');
    expect(result).toMatchObject({ how: 'ratio', family: 'fizz', added: 'simple-syrup' });
    expect(balance(analyse(result.lines, result.method))!.verdict).toBe('Balanced');
  });
  it('gives up when there is too little to go on', () => {
    expect(read('Something Nice 12')).toEqual([]);
    expect(guess({ ids: ['gin'], listed: true, named: null }, RECIPES)).toBeNull();
  });

  it('lands close to our own recipes from their ingredients alone', () => {
    let [poured, near, half] = [0, 0, 0];
    for (const recipe of RECIPES) {
      const main = recipe.lines.filter((l) => !l.optional);
      const ids = [...new Set(main.map((l) => l.id))];
      if (ids.length < 2) continue;
      const guessed = amounts(build(ids));
      for (const id of ids) {
        const real = main.filter((l) => l.id === id && l.unit === 'oz').reduce((sum, l) => sum + l.amount, 0);
        if (!real) continue;
        const off = Math.abs((guessed[id] ?? 0) - real);
        poured++;
        if (off <= 0.26) near++;
        if (off <= 0.51) half++;
      }
    }
    // Measured in December 2026: 75% within a quarter ounce, 88% within half an ounce.
    expect(near / poured).toBeGreaterThan(0.73);
    expect(half / poured).toBeGreaterThan(0.86);
  });

  it('always makes one safe drink that can be saved', () => {
    const everything = Object.keys(INGREDIENTS) as IngredientId[];
    const mixes = [...RECIPES.map((r) => [...new Set(r.lines.map((l) => l.id))]), ...everything.map((id, i) => [id, everything[(i * 7 + 3) % everything.length]!, everything[(i * 13 + 5) % everything.length]!])];
    for (const ids of mixes) {
      const result = build([...new Set(ids)]);
      const label = ids.join(', ');
      for (const id of ids) expect(result.lines.some((l) => l.id === id), `${label} lost ${id}`).toBe(true);
      expect(result.lines.every((l) => l.amount > 0), label).toBe(true);
      expect(analyse(result.lines, result.method).alcoholGrams, label).toBeLessThanOrEqual(14 * 2.2 + 0.01);
      expect(finishRecipe({ ...result, name: 'Test' }, result.lines), label).not.toBeNull();
    }
  });
});

// --- The photo ----------------------------------------------------------------
describe('photo', () => {
  /** Lays out text as words with positions, 10 wide per letter. */
  const line = (text: string, x: number, y: number, tilt = 0): Word[] => {
    let at = x;
    return text.split(' ').map((word) => {
      const w = { text: word, x0: at, x1: at + word.length * 10, y0: y + at * tilt, y1: y + 20 + at * tilt };
      at += word.length * 10 + 8;
      return w;
    });
  };
  const rows = (tilt = 0) => [
    line('SIGNATURE COCKTAILS OF THE HOUSE', 200, 0, tilt),
    ...[['Smoke Signal', 'Night Shift'], ['mezcal, lime, agave', 'vodka, espresso, sugar'], ['Velvet Hour', 'Low Tide'], ['bourbon, amaro, bitters', 'rum, coconut, lime'], ['Garden Party', 'Lucky Penny'], ['gin, lemon, soda', 'rye, honey, lemon']].map(([a, b], i) => [...line(a!, 0, 60 + i * 30, tilt), ...line(b!, 420, 60 + i * 30, tilt)]),
  ];

  it.each([['level', 0], ['held at an angle', 0.05]])('reads one column before the next: %s', (_, tilt) => {
    const text = arrange(rows(tilt)).split('\n').filter((l) => !/SIGNATURE|HOUSE/.test(l));
    expect(text[0]).toBe('Smoke Signal');
    expect(text[1]).toBe('mezcal, lime, agave');
    expect(text.indexOf('Night Shift')).toBeGreaterThan(text.indexOf('gin, lemon, soda'));
  });
  it('does not take prices for a column', () => {
    const priced = ['Smoke Signal', 'mezcal, lime, agave', 'Velvet Hour', 'bourbon, amaro, bitters', 'Garden Party', 'gin, lemon, soda'].map((t, i) => [...line(t, 0, i * 30), ...(i % 2 ? [] : line('14', 600, i * 30))]);
    expect(arrange(priced).split('\n')[0]).toMatch(/^Smoke Signal\s+14$/);
  });
  /** A page of the given brightness per column, with a dark or light mark every tenth pixel. */
  const paper = (light: (x: number) => number, mark: (x: number) => number, [w, h] = [480, 96]): Uint8ClampedArray => {
    const page = new Uint8ClampedArray(w! * h! * 4).fill(255);
    for (let i = 0; i < w! * h!; i++) page.fill(i % 10 === 0 ? mark(i % w!) : light(i % w!), i * 4, i * 4 + 3);
    return page;
  };
  it('makes light text on a dark page dark on light', () => {
    const page = paper(() => 20, () => 230);
    flatten(page, 480, 96);
    expect(page[0]).toBeLessThan(60);
    expect(page[4]).toBeGreaterThan(200);
  });
  it('evens out a shadow', () => {
    // The same paper, from full light on the left to deep shadow on the right.
    const page = paper((x) => 240 - x * 0.3, (x) => (240 - x * 0.3) * 0.2);
    flatten(page, 480, 96);
    const papers = [41, 201, 441].map((x) => page[x * 4]!);
    expect(Math.max(...papers) - Math.min(...papers)).toBeLessThan(12);
    for (const x of [40, 200, 440]) expect(page[x * 4]).toBeLessThan(70);
  });
  it('copes with a picture of a single pixel', () => expect(() => flatten(new Uint8ClampedArray(4), 1, 1)).not.toThrow());
});

// --- The camera in the phone apps ---------------------------------------------------
// Without these lines the apps still build and start. The iPhone closes the app when the
// camera is asked for, and Android shows a file list in place of the camera.
describe('camera', () => {
  const file = (path: string) => readFileSync(path, 'utf8');
  it('is explained to the person on iPhone', () => expect(file('ios/App/App/Info.plist')).toMatch(/<key>NSCameraUsageDescription<\/key>\s*<string>[^<]{20,}<\/string>/));
  it('can be found and handed a file on Android', () => {
    expect(file('android/app/src/main/AndroidManifest.xml')).toContain('android.media.action.IMAGE_CAPTURE');
    expect(file('android/app/src/main/res/xml/file_paths.xml')).toContain('<external-files-path name="menu-photos" path="Pictures/" />');
  });
});
