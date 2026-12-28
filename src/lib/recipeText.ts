// ============================================================================
// PRINTED RECIPES
// A recipe card or a page of a book says how much of everything goes in, which a menu
// does not. This finds such recipes in the text of a photo and keeps their own amounts.
//
// Workflow
//   1. measured()   takes a line apart: how much, of what
//   2. readRecipes() a run of such lines is a recipe. Its name stands above, and what
//                   to do with it below
//   3. The method, glass, ice and garnish come from the words below; whatever the page
//      does not say is filled in the way it is for menus (guess.ts)
// ============================================================================
import { ingredient, isFizzy } from '../data/ingredients';
import type { GlassId, Ice, IngredientId, Line, Method, Recipe, Unit } from '../data/types';
import { build, type Guess } from './guess';
import { identify, MAX_DRINKS, NAMELESS, type MenuDrink } from './menuText';
import { ML_PER_OZ } from './units';

export interface PrintedRecipe {
  drink: MenuDrink;
  result: Guess;
  garnish?: string;
  /** How many drinks the page makes, if more than one. The lines are for one. */
  makes?: number;
  /** Amounts that were hard to read. */
  check: IngredientId[];
}

// --- 1 One line ------------------------------------------------------------------
const FRACTIONS: Record<string, number> = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8 };
const GLYPHS = Object.keys(FRACTIONS).join('');
/** "2", "1 1/2", "1½", "¾", "0.75", ".5". "%" is what a small fraction is often read as. */
const NUMBER = `(?:\\d{1,3}\\s*[-–]?\\s*\\d\\s?[/⁄]\\s?\\d|\\d\\s?[/⁄]\\s?\\d|\\d{0,3}\\s?[${GLYPHS}%]|\\d{0,3}[.,]\\d{1,2}|\\d{1,4}|an?(?=\\s)|one(?=\\s)|two(?=\\s)|three(?=\\s)|half(?=\\s))`;
const MEASURES: [RegExp, Unit | 'part', number][] = [
  [/^(fl\.?\s*)?(oz|ozs|ounces?|0z|02)\b/i, 'oz', 1],
  [/^(ml|mls|milliliters?|millilitres?|mi)\b/i, 'oz', 1 / ML_PER_OZ],
  [/^(cl|centiliters?|centilitres?)\b/i, 'oz', 10 / ML_PER_OZ],
  [/^(tbsps?|tablespoons?)\b/i, 'oz', 0.5],
  [/^(tsps?|teaspoons?)\b/i, 'tsp', 1],
  [/^(bar\s?spoons?|bsp)\b/i, 'barspoon', 1],
  [/^(cups?)\b/i, 'oz', 8],
  [/^(shots?|jiggers?|measures?)\b/i, 'oz', 1.5],
  [/^(parts?)\b/i, 'part', 1],
  [/^(splash(es)?)\b/i, 'oz', 0.25],
  [/^(dash(es)?)\b/i, 'dash', 1],
  [/^(drops?)\b/i, 'drop', 1],
  [/^(pinch(es)?)\b/i, 'pinch', 1],
  [/^(scoops?)\b/i, 'scoop', 1],
  [/^(sprigs?)\b/i, 'sprig', 1],
];

function valueOf(text: string): { amount: number; vague: boolean } {
  const words: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, half: 0.5 };
  const plain = text.trim().toLowerCase();
  if (words[plain]) return { amount: words[plain], vague: false };
  const over = /^(?:(\d{1,3})\s*[-–]?\s+|(\d)\s*[-–]\s*)?(\d)\s?[/⁄]\s?(\d)$/.exec(plain);
  if (over && Number(over[4])) return { amount: Number(over[1] ?? over[2] ?? 0) + Number(over[3]) / Number(over[4]), vague: false };
  const glyph = new RegExp(`^(\\d{0,3})\\s?([${GLYPHS}%])$`).exec(plain);
  if (glyph) return { amount: Number(glyph[1]) + (FRACTIONS[glyph[2]!] ?? 0.75), vague: glyph[2] === '%' };
  return { amount: Number(plain.replace(',', '.')) || 0, vague: false };
}

interface Measured {
  lines: Line[];
  unknown: string[];
  /** Measured in parts, to be turned into ounces once all are known. */
  parts: boolean;
  /** Has a volume, so it cannot be a line of a menu. */
  volume: boolean;
  vague: boolean;
}
/** Things a recipe names more exactly than a menu, where "sugar" is a syrup. */
const EXACT: [RegExp, IngredientId, Unit][] = [
  [/\bsugar cubes?\b/i, 'sugar-cube', 'cube'],
  [/^(white |caster |granulated |fine |superfine )?sugar$/i, 'sugar', 'tsp'],
  [/^(whole |large |small |fresh )*eggs?$/i, 'egg', 'piece'],
];
const WHOLE: Partial<Record<IngredientId, IngredientId>> = { 'lime-juice': 'lime', 'lemon-juice': 'lemon', 'orange-juice': 'orange', 'grapefruit-juice': 'grapefruit' };
const TOP = /\b(to top|top(ped)? (up )?with|top (up|off)( with)?|to fill|fill with)\b/i;
/** Only there to look good, so it is no ingredient. */
const DECORATION = /\b(garnish|twist|wheel|peel|zest|wedges? (for|to)|for (the )?(rim|garnish)|to (garnish|serve)|olives?|cocktail onions?|(cocktail|maraschino|brandied|\w+) cherr(y|ies))/i;

function measured(raw: string): Measured | null {
  const text = raw
    // "20z" and "loz" are "2 oz" and "1 oz" read badly.
    .replace(/^(\W*)(\d)0z\b/i, '$1$2 oz').replace(/^(\W*)[lI|]\s?(?=[o0]z\b)/, '$11 ').replace(/^(\W*)(\d+)\s?(?=(oz|ml|cl)\b)/i, '$1$2 ')
    .replace(/^[\s•·*▪◦○●■□–—-]+(?=\S)/, '').replace(/[.…·_]{3,}/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text || DECORATION.test(text)) return null;
  let amount = 0;
  let vague = false;
  let rest = text;
  let how: (typeof MEASURES)[number] | undefined;
  const take = (number: string, after: string) => {
    ({ amount, vague } = valueOf(number));
    rest = after.replace(/^\s*(?:to|or|[-–])\s*\d+(?:[.,/]\d+)?/i, '').trim(); // "2 to 3 dashes": the smaller will do
    how = MEASURES.find(([word]) => word.test(rest));
    if (how) rest = rest.replace(how[0], '').replace(/^[.,\s]+/, '');
  };
  const juiceOf = new RegExp(`^(?:the )?juice (?:of|from) (${NUMBER})\\s*(.+)$`, 'i').exec(text);
  const first = new RegExp(`^(${NUMBER})\\s*(.*)$`, 'i').exec(text);
  const last = new RegExp(`^(\\D{3,}?)[\\s,:–-]+(${NUMBER}\\s*(?:fl\\.? )?(?:oz|ounces?|ml|cl|tsp|tbsp|dash(?:es)?|parts?|barspoons?))\\.?$`, 'i').exec(text);
  if (juiceOf) {
    const fruit = identify(juiceOf[2]!).ids.find((id) => WHOLE[id]);
    if (!fruit) return null;
    const each = ingredient(fruit).from?.perPieceOz ?? 1;
    return { lines: [{ id: fruit, amount: valueOf(juiceOf[1]!).amount * each, unit: 'oz' }], unknown: [], parts: false, volume: true, vague: false };
  }
  if (last) {
    const split = new RegExp(`^(${NUMBER})\\s*(.*)$`, 'i').exec(last[2]!)!;
    take(split[1]!, split[2]!);
    rest = last[1]!;
  } else if (first) take(first[1]!, first[2]!);
  else if (/^(a )?(splash|dash|pinch)\b/i.test(text)) take('1', text.replace(/^a /i, ''));
  else if (TOP.test(text)) {
    const id = identify(text.replace(TOP, ' ')).ids[0];
    return id && text.split(' ').length <= 7 ? { lines: [{ id, amount: ingredient(id).aisle === 'wine' ? 2 : 3, unit: 'oz', when: 'top' }], unknown: [], parts: false, volume: false, vague: false } : null;
  }
  if (!amount || !rest) return null;

  // --- What it is an amount of
  const topped = TOP.test(rest);
  const what = rest.replace(TOP, ' ').replace(/^of\s+/i, '').replace(/\([^)]*\)/g, ' ').replace(/,\s*(plus|or|preferably|such as|like|at room|chilled|cut|torn|lightly|to taste).*$/i, '').trim();
  const named = EXACT.find(([word]) => word.test(what));
  const { ids, unknown } = named ? { ids: [named[1]], unknown: [] } : identify(what);
  if (!ids.length && !(unknown.length && how)) return null;
  let [unit, factor]: [Unit | 'part', number] = how ? [how[1], how[2]] : ['piece', 1];
  let id = ids[0];
  if (named && !how) unit = named[2];
  if (!how && !named && id) {
    if (/\bleaves|leaf\b/i.test(what)) unit = 'leaf';
    else if (/\bsprigs?\b/i.test(what)) unit = 'sprig';
    else if (/\bslices?\b/i.test(what)) unit = 'slice';
    else if (/\begg white/i.test(what)) [unit, factor] = ['piece', 1];
    // "12 gin, lime" is a price, not twelve gins. Only fresh things are counted.
    else if (!['fresh', 'pantry'].includes(ingredient(id).aisle)) return null;
    if (unit === 'piece' && !/juice/i.test(what)) id = WHOLE[id] ?? id;
  }
  // An egg white by volume is about an ounce each.
  if (id === 'egg-white' && unit === 'oz') [unit, factor] = ['piece', factor];
  const total = amount * factor;
  if (total > 64) return null;
  const lines = id ? [id, ...(named ? [] : ids.slice(1))].map((x): Line => ({ id: x, amount: total / Math.max(1, ids.length), unit: unit === 'part' ? 'oz' : unit, ...(topped ? { when: 'top' as const } : /\bfloat\b/i.test(raw) ? { when: 'float' as const } : /\brinse\b/i.test(raw) ? { when: 'rinse' as const } : {}) })) : [];
  return { lines, unknown: id ? [] : unknown, parts: unit === 'part', volume: Boolean(how), vague };
}

/** "2 oz gin, 1 oz lemon" on one line becomes two. */
const pieces = (text: string): string[] => {
  const list = text.split(new RegExp(`\\s*[,;•·+|]\\s*(?=${NUMBER}\\s*(?:oz|ounce|ml|cl|dash|tsp|barspoon|tbsp|part))`, 'i'));
  // Not "Bourbon, 45 ml": there the first piece has no amount of its own.
  return list.length > 1 && /\d|[½¼¾⅓⅔]/.test(list[0]!) ? list : [text];
};

// --- 3 What to do with it ------------------------------------------------------------
const GLASS_WORDS: [RegExp, GlassId][] = [
  [/\bcopper mug|mule mug\b/i, 'copper'], [/\bjulep\b/i, 'julep'], [/\bhurricane\b/i, 'hurricane'], [/\bmargarita glass/i, 'margarita'], [/\btiki\b/i, 'tiki'], [/\b(flute)\b/i, 'flute'],
  [/\bcollins\b/i, 'collins'], [/\bhighball|tall glass\b/i, 'highball'], [/\b(rocks|old[- ]fashioned|lowball|tumbler|whiskey) glass/i, 'rocks'], [/\brocks\b/i, 'rocks'], [/\bcoupe|nick (and|&) nora\b/i, 'coupe'],
  [/\b(martini|cocktail) glass/i, 'martini'], [/\bwine ?glass|wine goblet\b/i, 'wine'], [/\bpint\b/i, 'pint'], [/\bmug\b/i, 'mug'],
];
function methodIn(text: string): Method | undefined {
  if (/\bblend(er|ed)?\b/i.test(text)) return 'blend';
  if (/\bshak(e|en|er|ing)\b/i.test(text)) return 'shake';
  if (/\bswizzle\b/i.test(text)) return 'swizzle';
  if (/\b(boil|simmer|heat|warm|hot water)\b/i.test(text)) return 'hot';
  if (/\bstir(red|ring)?\b[^.]*\b(strain|chilled|until cold)|mixing glass|strain\b/i.test(text)) return 'stir';
  return /\b(build|pour|add|combine|fill|top|stir)\b/i.test(text) ? 'build' : undefined;
}
function iceIn(text: string): Ice | undefined {
  if (/\bcrushed ice|pebble ice|nugget ice\b/i.test(text)) return 'crushed';
  if (/\b(one |a |single )?(large|big) (ice )?(cube|rock)|large ice\b/i.test(text)) return 'large';
  if (/\b(over|onto|fresh|filled with|full of|on the)\s+(\w+\s+)?(ice|rocks)\b|ice-filled/i.test(text)) return 'cubes';
  return /\b(served? up|coupe|(martini|cocktail) glass|flute)\b/i.test(text) ? 'none' : undefined;
}
function garnishIn(text: string): string | undefined {
  const found = /\bgarnish(?:ed)?(?:\s*(?:with|:|-))?\s+(?:with\s+)?(?:an?\s+|the\s+)?([^.;\n]{3,60})/i.exec(text)?.[1]?.replace(/\s+(and serve|if desired|if you like|before serving).*$/i, '').trim();
  return found ? found[0]!.toUpperCase() + found.slice(1) : undefined;
}

// --- 2 The whole page ------------------------------------------------------------------
const HEADING = /^\W*(ingredients?|method|directions?|instructions?|preparation|how to( make)?|glass|garnish|serves?|makes?|yields?|servings?|prep|total time|you.?ll need|for the)\b/i;
const SMALL = new Set('a an and at by de la le of on or the to with y del di'.split(' '));

/** How much a line looks like the name of the recipe below it. */
function nameWorth(text: string, recipes: Recipe[]): number {
  const words = text.replace(/[^\p{L}\p{N}’' -]/gu, ' ').trim().split(/\s+/);
  if (HEADING.test(text) || words.length > 7 || !/\p{L}{3}/u.test(text)) return -1;
  const plain = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (recipes.some((r) => [r.name, ...(r.aka ?? [])].some((n) => n.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() === plain))) return 5;
  const capital = words.filter((w) => !SMALL.has(w.toLowerCase())).every((w) => /^[\p{Lu}\p{N}]/u.test(w));
  return 1 + (capital ? 2 : 0) - (/[.!?,:]$/.test(text.trim()) ? 1.5 : 0);
}
const tidy = (name: string): string => {
  const text = name.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}!?)]+$/gu, '').replace(/\s+\d{1,3}$/, '');
  return (text === text.toUpperCase() ? text.toLowerCase().replace(/(^|[\s(“"-])\p{L}/gu, (c) => c.toUpperCase()) : text).slice(0, 60);
};

export function readRecipes(text: string, recipes: Recipe[]): PrintedRecipe[] {
  const rows = text.split(/\r?\n/).map((line) => ({ line, found: pieces(line).flatMap((part) => measured(part) ?? []) }));

  // --- Runs of measured lines, with at most one other line in between
  const runs: { from: number; to: number }[] = [];
  rows.forEach(({ found }, i) => {
    if (!found.length) return;
    const last = runs.at(-1);
    const between = last ? rows.slice(last.to + 1, i).filter((r) => r.line.trim()) : [];
    // A heading, a name or a full sentence in between starts something new.
    if (last && between.length <= 1 && !between.some((r) => nameWorth(r.line, recipes) >= 3 || /\b(shake|stir|strain|pour|blend|garnish)\b/i.test(r.line))) last.to = i;
    else runs.push({ from: i, to: i });
  });
  const real = runs.filter(({ from, to }) => {
    const all = rows.slice(from, to + 1).flatMap((r) => r.found);
    return all.filter((m) => m.volume).length >= 2 && all.flatMap((m) => m.lines).length >= 2;
  });

  return real.slice(0, MAX_DRINKS).flatMap(({ from, to }, n) => {
    const all = rows.slice(from, to + 1).flatMap((r) => r.found);

    // --- The name: the best of the lines above, the nearer the better
    const start = n ? real[n - 1]!.to + 1 : 0;
    let title = -1;
    let worth = 0;
    for (let i = from - 1; i >= Math.max(start, from - 9); i--) {
      const value = rows[i]!.line.trim() ? nameWorth(rows[i]!.line, recipes) : -1;
      if (value > worth) [title, worth] = [i, value];
    }
    const name = title < 0 ? NAMELESS : tidy(rows[title]!.line) || NAMELESS;

    // --- What the page says about it: up to the name of the next one
    const next = real[n + 1];
    let end = next ? next.from : Math.min(rows.length, to + 16);
    if (next) for (let i = next.from - 1, best = 0; i > to; i--) {
      const value = nameWorth(rows[i]!.line, recipes);
      if (value > best) [end, best] = [i, value];
    }
    const said = rows.slice(to + 1, end).map((r) => r.line).join(' ').replace(/\s+/g, ' ');
    const above = rows.slice(Math.max(0, title), from).map((r) => r.line).join('. ');

    // --- The lines, for one drink
    const partsOnly = all.filter((m) => m.parts);
    const partSum = partsOnly.flatMap((m) => m.lines).reduce((sum, l) => sum + l.amount, 0);
    const lines = new Map<IngredientId, Line>();
    for (const { lines: list, parts } of all) for (const line of list) {
      const amount = parts ? Math.max(0.25, Math.round((line.amount * 3.5 * 4) / partSum) / 4) : line.amount;
      const before = lines.get(line.id);
      lines.set(line.id, before && before.unit === line.unit ? { ...before, amount: before.amount + amount } : { ...line, amount });
    }
    const ids = [...lines.keys()];
    const page = `${above} ${said}`;
    const told = Number(/\b(?:serves?|makes?|yields?|servings?)\b\D{0,12}(\d{1,2})\b/i.exec(page)?.[1] ?? 1);
    const makes = told > 1 && told <= 30 ? told : 1;
    const muddled = /\bmuddl/i.test(said);
    const final = [...lines.values()].map((line): Line => ({
      ...line,
      amount: Math.round((line.amount / makes) * 1000) / 1000,
      ...(!line.when && muddled && ['leaf', 'piece', 'cube', 'sprig', 'slice'].includes(line.unit) && line.id !== 'egg-white' && line.id !== 'egg' ? { when: 'muddle' as const } : {}),
    }));

    // --- The rest, printed or else as usual for such a drink
    const usual = build(ids);
    const method = methodIn(said) ?? usual.method;
    const glass = GLASS_WORDS.find(([word]) => word.test(said) || word.test(above))?.[1] ?? usual.glass;
    const ice = method === 'blend' ? 'blended' : method === 'hot' ? 'none' : (iceIn(said) ?? usual.ice);
    if (method === 'build') for (const line of final) if (isFizzy(line.id) && !line.when && ids.length > 1) line.when = 'top';
    const unknown = [...new Set(all.flatMap((m) => m.unknown))].slice(0, 5);
    const garnish = garnishIn(`${said} ${rows.slice(from, to + 1).filter((r) => !r.found.length).map((r) => r.line).join('. ')}`);
    return [{
      drink: { name, ids, lines: Array.from({ length: Math.max(to, end - 1) - (title < 0 ? from : title) + 1 }, (_, i) => i + (title < 0 ? from : title)).filter((i) => i === title || (i >= from && i <= to && rows[i]!.found.length)), listed: true, unknown, named: null },
      result: { ...usual, how: 'printed' as const, lines: final, method, glass, ice, like: undefined, added: undefined },
      check: all.filter((m) => m.vague).flatMap((m) => m.lines.map((l) => l.id)),
      ...(makes > 1 ? { makes } : {}),
      ...(garnish ? { garnish } : {}),
    }];
  });
}
