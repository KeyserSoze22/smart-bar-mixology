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
import { linesOf, type Piece } from '../../src/lib/pdf';
import { arrange, type Word } from '../../src/lib/columns';
import { build, guess, type Guess } from '../../src/lib/guess';
import { clean, MAX_DRINKS, readMenu } from '../../src/lib/menuText';
import { mend } from '../../src/lib/mend';
import { combine, gapsIn, type ReadLine } from '../../src/lib/merge';
import { finishRecipe } from '../../src/lib/own';
import { findShape, flatten, inkOf, isSideways, onlyPrint, redraw, rotate, straighten, type Gray } from '../../src/lib/page';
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
  it('leaves out specks and bits of a frame', () => {
    const framed = [[...line('|', 0, 0), ...line('Smoke Signal', 60, 0), ...line('15', 500, 0), ...line('i', 700, 0)], [...line('.', 0, 30), ...line('mezcal, lime & agave', 60, 30)]];
    expect(arrange(framed)).toBe('Smoke Signal   15\nmezcal, lime & agave');
  });
  it.each([
    ['Union Square   16   Jer', 'Union Square'],
    ['Iron Gate   17)', 'Iron Gate'],
    ['Low Tide   4   13', 'Low Tide'],
    ['“Sunday Best   14', 'Sunday Best'],
    ['“Sunday Best”   14', '“Sunday Best”'],
    ['Smoke Signal   mezcal, lime, agave   15', 'Smoke Signal mezcal, lime, agave'],
  ])('cleans up "%s"', (raw, wanted) => expect(clean(raw)).toBe(wanted));
});

// --- The photo as a page ------------------------------------------------------------
describe('page', () => {
  /** A page of the given brightness per column, with upright strokes three pixels wide, like print. */
  const paper = (light: (x: number) => number, mark: (x: number) => number, [w, h] = [480, 96]): Uint8ClampedArray => {
    const page = new Uint8ClampedArray(w! * h! * 4).fill(255);
    for (let i = 0; i < w! * h!; i++) page.fill((i % w!) % 30 < 3 ? mark(i % w!) : light(i % w!), i * 4, i * 4 + 3);
    return page;
  };
  it('makes light text on a dark page dark on light', () => {
    const { data } = flatten(paper(() => 20, () => 230), 480, 96);
    expect(data[31]).toBeLessThan(60);
    expect(data[45]).toBeGreaterThan(200);
  });
  it('makes faint print as dark as bold print', () => {
    const { data } = flatten(paper(() => 250, () => 175), 480, 96);
    expect(data[31]).toBeLessThan(60);
    expect(data[45]).toBeGreaterThan(200);
  });
  it('evens out a shadow', () => {
    // The same paper, from full light on the left to deep shadow on the right.
    const { data } = flatten(paper((x) => 240 - x * 0.3, (x) => (240 - x * 0.3) * 0.2), 480, 96);
    const papers = [45, 225, 435].map((x) => data[x]!);
    expect(Math.max(...papers) - Math.min(...papers)).toBeLessThan(12);
    for (const x of [31, 211, 421]) expect(data[x]).toBeLessThan(70);
  });
  it('copes with a picture of a single pixel', () => expect(() => straighten(flatten(new Uint8ClampedArray(4), 1, 1))).not.toThrow());
  it('copes with an empty page', () => expect(() => straighten(flatten(new Uint8ClampedArray(700 * 900 * 4).fill(255), 700, 900))).not.toThrow());

  /** Rows of letter-sized marks. `place` moves them, the way a photo would. */
  const printed = (place: (x: number, y: number) => [number, number], [width, height] = [700, 900]): Gray => {
    const data = new Uint8ClampedArray(width! * height!).fill(245);
    // Words of five letters: half the lines are short, as under a drink's name.
    for (let y = 90; y < height! - 90; y += 34) {
      for (let x = 80; x < (y % 4 ? width! - 90 : width! * 0.55); x += x % 6 === 2 ? 26 : 14) {
        for (let v = 0; v < 12; v++) for (let u = 0; u < 9; u++) {
          const [px, py] = place(x + u, y + v).map(Math.round) as [number, number];
          if (px >= 0 && py >= 0 && px < width! && py < height!) data[py * width! + px] = 10;
        }
      }
    }
    return { data, width: width!, height: height! };
  };
  const turned = (angle: number) => (x: number, y: number): [number, number] => [350 + (x - 350) * Math.cos(angle) - (y - 450) * Math.sin(angle), 450 + (y - 450) * Math.cos(angle) + (x - 350) * Math.sin(angle)];
  it.each([-0.2, -0.05, 0, 0.03, 0.12, 0.24])('measures how far a page is tilted: %f', (angle) => expect(findShape(inkOf(printed(turned(angle)))).turn).toBeCloseTo(angle, 1.7));
  it('draws a tilted page level', () => expect(findShape(inkOf(redraw(printed(turned(0.15)), findShape(inkOf(printed(turned(0.15))))))).turn).toBeCloseTo(0, 1.7));
  it('levels lines that fan out, as in a photo taken at an angle', () => {
    const fan = printed((x, y) => [x, y + (x - 350) * (y - 450) * 0.0004]);
    const { bend } = findShape(inkOf(fan));
    expect(bend[2]).toBeGreaterThan(0.1); // steeper further down
    const after = findShape(inkOf(redraw(fan, findShape(inkOf(fan)))));
    expect(Math.abs(after.bend[2])).toBeLessThan(0.03);
  });
  it('knows a page that lies on its side', () => {
    expect(isSideways(inkOf(printed((x, y) => [x, y])))).toBe(false);
    expect(isSideways(inkOf(rotate(printed((x, y) => [x, y]), 90)))).toBe(true);
  });
  it('turns a page upside down and back', () => {
    const page = printed(turned(0.1));
    expect(rotate(rotate(page, 180), 180).data).toEqual(page.data);
  });
  it('takes away dotted lines and grain, and keeps the letters', () => {
    const page = printed((x, y) => [x, y]);
    const dark = (from: number, to: number, row: number) => Array.from({ length: to - from }, (_, k) => page.data[row * 700 + from + k]!).filter((v) => v < 100).length;
    const before = dark(80, 380, 96);
    // A dotted line across the empty right-hand side, and a speck in a corner.
    for (let x = 420; x < 600; x += 12) for (let v = 0; v < 3; v++) page.data.fill(10, (110 + v) * 700 + x, (110 + v) * 700 + x + 3);
    page.data.fill(10, 20 * 700 + 20, 20 * 700 + 23);
    page.data.fill(10, 21 * 700 + 20, 21 * 700 + 23);
    const { data } = onlyPrint(page);
    expect(data.slice(110 * 700 + 420, 110 * 700 + 600).every((v) => v > 200)).toBe(true);
    expect(data[20 * 700 + 21]).toBeGreaterThan(200);
    expect(Array.from(data.slice(96 * 700 + 80, 96 * 700 + 380)).filter((v) => v < 100).length).toBe(before);
  });
});

// --- Fonts and signs ----------------------------------------------------------------
describe('odd letters and layouts', () => {
  it.each([
    ['Jalapefio Kiss   14', 'Jalapeño Kiss   14'], ['Jalapeiio', 'Jalapeño'], ['tequila, jalaperio, lime', 'tequila, jalapeño, lime'], ['JALAPEFIO', 'JALAPEÑO'], ['Pifia & Smoke', 'Piña & Smoke'], ['Pifla', 'Piña'], ['afiejo tequila', 'añejo tequila'],
    ['Café Ol¢', 'Café Olé'], ['01d Harbor', 'Old Harbor'], ['CopperCanyon', 'Copper Canyon'], ['(Good Neighbor', 'Good Neighbor'], ['Cold Br3w', 'Cold Br3w'],
  ])('mends "%s"', (read, right) => expect(mend(read)).toBe(right));
  it.each(['42nd Street', '1st Class', '10yr rum', 'McCall’s Mule', 'MacKenzie', 'Fifi (dry)', 'Final Word', 'pine', 'fine wine', 'Piri Piri', 'lime, mint', 'No. 9 & Co.', '50¢ off', '100% agave', 'infinite', 'Pinot', 'senior'])('leaves "%s" alone', (right) => expect(mend(right)).toBe(right));

  it('reads one ingredient on each line', () => {
    const drinks = read('Copper Canyon   16\nreposado tequila\npineapple\nlime\nhoney\n\nLAST TRAIN\ngin\ndry vermouth\norange bitters\n$15\nFig + Thyme   15\nbourbon\nfig\nthyme\nlemon');
    expect(drinks.map((d) => d.name)).toEqual(['Copper Canyon', 'Last Train', 'Fig + Thyme']);
    expect(drinks[0]!.ids).toEqual(['reposado', 'pineapple-juice', 'lime-juice', 'honey-syrup']);
    expect(drinks[1]!.ids).toEqual(['gin', 'dry-vermouth', 'orange-bitters']);
  });
  it('does not make a drink of a list of spirits', () => expect(read('SPIRITS\nbourbon\ngin\nvodka\nmezcal')).toEqual([]));
  it.each([', ', ' + ', ' / ', ' • ', ' | ', ' · ', ' & '])('reads lists parted by "%s"', (mark) => {
    const [drink] = read(`Fig + Thyme   15\n${['bourbon', 'lemon', 'honey', 'bitters'].join(mark)}`);
    expect(drink!.name).toBe('Fig + Thyme');
    expect(drink!.ids).toEqual(['bourbon', 'lemon-juice', 'honey-syrup', 'aromatic-bitters']);
  });
  it.each(['$16', '14.50', '£12', '€13', '14 / 45', '15-', '15.', '| 16', '$14.00', '14,-'])('takes the price "%s" off a name', (price) => expect(clean(`Low Tide   ${price}`)).toBe('Low Tide'));
});

// --- Two photos of one menu -----------------------------------------------------------
// Found with a real bar's menu, saved from its website. The names here are made up.
describe('menus from a website', () => {
  const ids = (list: string) => one(`Low Tide\n${list}`).drink.ids;

  it.each([
    ['mount gay rum, lime', ['gold-rum', 'lime-juice']],
    ['appleton dark rum, lime', ['dark-rum', 'lime-juice']],
    ['jameson whiskey, lemon', ['irish-whiskey', 'lemon-juice']],
    ['laphroaig scotch, honey', ['smoky-scotch', 'honey-syrup']],
    ['tanqueray gin, dolin dry vermouth', ['gin', 'dry-vermouth']],
    ['bourbon, cynar amaro', ['bourbon', 'dark-amaro']],
    ['mezcal, tequila, lime', ['mezcal', 'tequila', 'lime-juice']], // two bottles, both meant
  ])('takes a product and its kind for one bottle: %s', (list, expected) => expect(ids(list)).toEqual(expected));

  it('takes a flavored spirit for a spirit, and says which flavor is missing', () => {
    expect(one('Low Tide\npineapple rum, lime, orgeat').drink).toMatchObject({ ids: ['white-rum', 'lime-juice', 'orgeat'], unknown: ['pineapple'] });
    expect(one('Low Tide\npineapple rum, pineapple, lime').drink).toMatchObject({ ids: ['white-rum', 'pineapple-juice', 'lime-juice'], unknown: [] });
    expect(ids('jalapeno tequila, lime')).toEqual(['jalapeno', 'tequila', 'lime-juice']); // a slice in the shaker does the same
  });

  it.each([
    ['clarified oat milk punch of blended rums, warm spices, pineapple and hibiscus', ['gold-rum', 'cinnamon-syrup', 'pineapple-juice', 'hibiscus-tea']],
    ['spiced rum, tropical ginger syrup, tawny port, lemon', ['gold-rum', 'ginger-syrup', 'port', 'lemon-juice']],
    ['bourbon, roasted banana, nocino, black walnut bitters', ['bourbon', 'banana-liqueur', 'walnut-liqueur', 'aromatic-bitters']],
    ['gin, guava, cherry bark, vanilla, prosecco', ['gin', 'guava-nectar', 'aromatic-bitters', 'vanilla-syrup', 'sparkling-wine']],
  ])('knows what bars write now: %s', (list, expected) => expect(one(`Low Tide\n${list}`).drink).toMatchObject({ ids: expected, unknown: [] }));

  it('blends what is served frozen, and not what only has frozen fruit in it', () => {
    expect(one('Low Tide\ncachaca, vanilla, coffee, frozen').result.method).toBe('blend');
    expect(one('Frozen Low Tide\nwhite rum, pineapple, lime').result).toMatchObject({ method: 'blend', ice: 'blended' });
    expect(one('Low Tide\nvodka, frozen strawberries, lemon').result.method).not.toBe('blend');
  });

  it('reads a name with a comma in it', () => {
    const drinks = read('My Fox, My Hare\n$15.53\nbourbon, amaro, orange bitters\nSalt, Sea & Sky\ngin, lime, mint\nLime, Baby   14\ntequila, agave, soda');
    expect(drinks.map((d) => d.name)).toEqual(['My Fox, My Hare', 'Salt, Sea & Sky', 'Lime, Baby']);
    // A list that goes on in the next line is still a list.
    expect(read('Low Tide\nLavender, Smoke\nGin, Lemon, Honey').map((d) => d.name)).not.toContain('Lavender, Smoke');
    expect(read('Low Tide\nGin, Lime,\nMint, Soda')).toHaveLength(1);
  });

  it('leaves out how many it serves, and web addresses', () => {
    const [tide, fox] = read('Food (//example.com/menu?id=1)\nLow Tide\n$24\ndark rum, orange juice, lime, gold rum floater - enough\nfor 2 people!\nFox\n$12\ngin, lemon, honey\nORDER (HTTPS://EXAMPLE.COM/ORDER?ID=6&LIME=TRUE&GIN=YES) JOBS');
    expect(tide).toMatchObject({ name: 'Low Tide', ids: ['dark-rum', 'orange-juice', 'lime-juice', 'gold-rum'], unknown: [] });
    expect(fox).toMatchObject({ name: 'Fox', ids: ['gin', 'lemon-juice', 'honey-syrup'], unknown: [] });
    expect(clean('gin, lime, mint - serves 2 people!')).toBe('gin, lime, mint');
    expect(clean('Tea for Two')).toBe('Tea for Two');
  });

  it('keeps two drinks with one name when they differ, and drops an exact repeat', () => {
    const [a, b] = ['Low Tide\n14\ngin, rosemary, lime', 'Low Tide\n14\ngin, vanilla, prosecco'];
    expect(read(`${a}\n${b}`)).toHaveLength(2);
    expect(read(`${a}\nFox\n12\nrum, lime, mint\n${a}`)).toHaveLength(2);
  });
});

describe('a second photo', () => {
  const page = (text: string, sure = 0.95): ReadLine[] => text.split('\n').map((line) => {
    const [words, own] = line.split(' @');
    return { text: words!, sure: own ? Number(own) : sure };
  });
  const text = (lines: ReadLine[]) => lines.map((l) => l.text).join('\n');
  const MENU = 'Smoke Signal   15\nmezcal, grapefruit, lime, agave\nVelvet Hour   14\nbourbon, amaro, sweet vermouth, orange bitters\nGarden Party   13\ngin, elderflower, cucumber, lemon, soda';

  it('keeps the clearer reading of each line', () => {
    const first = page('Smoke Signal   15\nmezca, grapefru @0.4\nVelnet Howr   14 @0.3\nbourbon, amaro, sweet vermouth, orange bitters\nGarden Party   13\ngin, elderflower, cucumber, lemon, soda');
    const second = page('Smoke Sig @0.5\nmezcal, grapefruit, lime, agave\nVelvet Hour   14\nbourbon, amar @0.5\nGarden Porty   13 @0.6\ngin, elderflower, cucumber, lemon, soda');
    expect(text(combine(first, second))).toBe(MENU);
    expect(text(combine(second, first))).toBe(MENU);
  });
  it('replaces a line that was cut off and misread', () => {
    const cut = MENU.replace('gin, elderflower, cucumber, lemon, soda', 'gin, eldertlower,').replace('Garden Party   13', 'Garden   13 @0.1');
    expect(text(combine(page(cut), page(MENU)))).toBe(MENU);
    expect(text(combine(page(MENU), page(cut)))).toBe(MENU);
  });
  it('puts what the first photo missed where it belongs', () => {
    const lines = MENU.split('\n');
    const without = (...gone: number[]) => page(lines.filter((_, i) => !gone.includes(i)).join('\n'));
    for (const gone of [[0], [1], [2], [2, 3], [0, 1], [4, 5], [5]]) expect(text(combine(without(...gone), page(MENU))), String(gone)).toBe(MENU);
  });
  it('replaces a line that could not be read at all', () => expect(text(combine(page(MENU.replace('Velvet Hour   14', 'a~1 nn oe @0.2')), page(MENU)))).toBe(MENU));
  it('takes a close photo of only a part', () => expect(text(combine(page(MENU.replace('Garden Party', 'Gorden Porty').replace('13', '13 @0.4')), page(MENU.split('\n').slice(4).join('\n'))))).toBe(MENU));
  it('adds another page at the end', () => {
    const other = 'Low Tide   13\nwhite rum, coconut, pineapple, lime\nLucky Penny   14\nrye whiskey, honey, lemon, ginger';
    expect(text(combine(page(MENU), page(other)))).toBe(`${MENU}\n\n${other}`);
  });
  it('is not confused by columns read in another order', () => {
    const lines = MENU.split('\n');
    const swapped = [...lines.slice(4), ...lines.slice(0, 4)].join('\n');
    expect(text(combine(page(MENU), page(swapped)))).toBe(MENU);
  });
  it('never changes what a person has typed', () => expect(text(combine(page('My Signal   15 @1\nmezcal, lime @1\nVelvet Hour   14\nbourbon, amaro @1'), page(MENU))).split('\n').slice(0, 2)).toEqual(['My Signal   15', 'mezcal, lime']));
  it('changes nothing when the photo shows nothing new', () => {
    expect(combine(page(MENU), page(MENU))).toEqual(page(MENU));
    expect(combine(page(MENU), [])).toEqual(page(MENU));
    expect(combine([], page(MENU))).toEqual(page(MENU));
  });

  const gaps = (lines: ReadLine[]) => gapsIn(readMenu(text(lines), RECIPES), lines);
  it('is not asked for when everything was clear', () => expect(gaps(page(MENU))).toEqual([]));
  it('is asked for when a line was doubtful, cut off or lost', () => {
    expect(gaps(page(MENU.replace('Velvet Hour   14', 'Velnet Howr   14 @0.3')))).toEqual(['Velnet Howr']);
    expect(gaps(page(MENU.replace('lemon, soda', 'lemon,')))).toEqual(['Garden Party']);
    expect(gaps(page(MENU.replace('mezcal, grapefruit, lime, agave', 'mezc fru @0.4')))).toEqual(['Smoke Signal']);
  });
  it('is not asked for after typing', () => expect(gaps(page(MENU.replace('lemon, soda', 'lemon,'), 1))).toEqual([]));
});

// --- PDFs ---------------------------------------------------------------------------
describe('pdf', () => {
  const piece = (text: string, x: number, y: number, height = 12): Piece => ({ text, x, y, height, width: text.length * height * 0.5 });
  it('puts pieces of text back into lines', () => {
    const page = [piece('mezcal, lime, agave', 40, 116, 9), piece('15', 400, 100), piece('Smoke Signal', 40, 100.5), piece('Velvet Hour', 40, 150)];
    expect(arrange(linesOf(page))).toBe('Smoke Signal   15\nmezcal, lime, agave\nVelvet Hour');
  });
  it('joins letters that are printed far apart', () => {
    const spaced = [...'SMOKE SIGNAL'].flatMap((letter, i) => (letter === ' ' ? [] : [piece(letter, 40 + i * 14, 100)]));
    expect(arrange(linesOf(spaced))).toBe('SMOKE SIGNAL');
  });
  it('reads bold print that is printed twice only once', () => expect(arrange(linesOf([piece('Low Tide', 40, 100), piece('Low Tide', 40.4, 100)]))).toBe('Low Tide'));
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
