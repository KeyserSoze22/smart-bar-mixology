// ============================================================================
// MENU TEXT
// Turns the words of a drinks menu into drinks with ingredients. It works on text
// from a photo, with its misread letters, and on text that was typed or pasted.
//
// Workflow
//   1. Clean each line: prices, dotted lines and calorie counts go.
//   2. Mark the ingredients in it. Long phrases first, then near misses.
//   3. Decide what the line is: a drink's name, a list of ingredients, or neither.
//   4. Join each name with the list after it, and sort out words with two meanings,
//      such as "lemon", which is juice in a sour and a twist in a Martini.
// ============================================================================
import { COMMON, FILLER, GARNISH, MAKERS, PAIRS, PRODUCTS } from '../data/menuWords';
import { INGREDIENTS, ingredient } from '../data/ingredients';
import type { IngredientId, Recipe } from '../data/types';
import { distance } from './search';

export interface MenuDrink {
  name: string;
  ids: IngredientId[];
  /** Which lines of the text it comes from. */
  lines: number[];
  /** False when the menu gives only the name; any ids then come from the name itself. */
  listed: boolean;
  /** The list stops at a comma, so the rest of it was not read. */
  cut?: true;
  /** Things the menu names that the app does not know: "lavender". */
  unknown: string[];
  rim?: Recipe['rim'];
  /** Blended with ice. */
  frozen?: true;
  /** The recipe with this name, or else the one whose name is part of it. */
  named: Recipe | null;
}

export const MAX_DRINKS = 60;
/** Stands in for a name that could not be read. */
export const NAMELESS = 'Unnamed drink';

/** Lower case, no accents, only letters, digits and single spaces. "1ime" is a misread "lime". */
const plain = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’‘`´]/g, '').replace(/&|\+/g, ' and ').replace(/[^a-z0-9]+/g, ' ').replace(/\b1(?=[a-z]{2})|(?<=[a-z])1(?=[a-z])/g, 'l').replace(/(?<=[a-z])0(?=[a-z])/g, 'o').trim();

// --- Vocabulary ---------------------------------------------------------------
/** Too short or too ordinary to accept with a letter wrong. */
const EXACT_ONLY = 6;
const PHRASES = new Map<string, IngredientId[]>();
for (const id of Object.keys(INGREDIENTS) as IngredientId[]) {
  const { name, say } = ingredient(id);
  for (const word of [name, say ?? '']) if (word) PHRASES.set(plain(word.replace(/, chilled$/, '')), [id]);
}
for (const words of [COMMON, PRODUCTS]) for (const [id, list] of Object.entries(words) as [IngredientId, string][]) for (const word of list.split('|')) PHRASES.set(plain(word), [id]);
for (const [word, ids] of PAIRS) PHRASES.set(word, ids);
const BRANDED = new Set(Object.values(PRODUCTS).flatMap((list) => list.split('|').map(plain)));
/** Words for the same kind of bottle. After a product they only say what it is: "<product> rum". */
const KINDS: ReadonlySet<string>[] = [
  ['white-rum', 'gold-rum', 'dark-rum', 'overproof-rum', 'agricole-rum'],
  ['bourbon', 'rye', 'irish-whiskey', 'blended-scotch', 'smoky-scotch'],
  ['tequila', 'reposado', 'mezcal'],
  ['cognac', 'pisco', 'apple-brandy'],
  ['sweet-vermouth', 'dry-vermouth', 'blanc-vermouth', 'blanc-aperitif'],
  ['amaro', 'dark-amaro', 'fernet'],
  ['orange-liqueur', 'cognac-orange-liqueur'],
  ['aromatic-bitters', 'orange-bitters', 'creole-bitters'],
  ['green-herbal', 'yellow-herbal', 'honey-herbal', 'scotch-honey-liqueur'],
].map((ids) => new Set(ids));
/** The words that name the kind and nothing more. */
const KIND_ONLY = new Set(['rum', 'whiskey', 'whisky', 'scotch', 'bourbon', 'tequila', 'mezcal', 'brandy', 'cognac', 'vermouth', 'amaro', 'bitters', 'herbal liqueur']);

/** "Half and half" is one thing, so its "and" must not split it in two. */
const JOINED = [...PHRASES.keys()].filter((p) => p.includes(' and ')).map((p): [RegExp, string] => {
  PHRASES.set(p.replaceAll(' and ', ' n '), PHRASES.get(p)!);
  return [new RegExp(`\\b${p.replaceAll(' and ', '\\s*(?:and|&|\\+|n)\\s*')}\\b`, 'gi'), p.replaceAll(' and ', ' n ')];
});
const LONGEST = Math.max(...[...PHRASES.keys()].map((p) => p.split(' ').length));
/** Phrases that may be matched with a wrong letter or two, by number of words. */
const LOOSE = [...PHRASES.keys()].filter((p) => p.length >= EXACT_ONLY);
const allowed = (length: number): number => (length < EXACT_ONLY ? 0 : length < 9 ? 1 : 2);

function lookUp(phrase: string): IngredientId[] | null {
  const exact = PHRASES.get(phrase);
  if (exact) return exact;
  // Printed "m" is often read as "rn".
  if (phrase.includes('rn') && PHRASES.has(phrase.replaceAll('rn', 'm'))) return PHRASES.get(phrase.replaceAll('rn', 'm'))!;
  const slack = allowed(phrase.length);
  if (!slack) return null;
  let best: string | null = null;
  let off = slack + 1;
  for (const candidate of LOOSE) {
    if (Math.abs(candidate.length - phrase.length) > slack || candidate.split(' ').length !== phrase.split(' ').length) continue;
    const d = distance(phrase, candidate);
    if (d < off && d <= allowed(candidate.length)) [best, off] = [candidate, d];
  }
  return best ? PHRASES.get(best)! : null;
}

// --- One line -------------------------------------------------------------------
/** Fruit poured as juice. Lemon and lime are left out, because bars list those last and without a comma. */
const JUICE = new Set<string>(['pineapple-juice', 'cranberry-juice', 'grapefruit-juice', 'watermelon-juice', 'pomegranate-juice', 'apple-cider', 'guava-nectar', 'white-grape-juice']);
interface Found {
  ids: IngredientId[];
  unknown: string[];
  rim?: Recipe['rim'];
  /** How many separate ingredients were mentioned, garnishes included. */
  hits: number;
}

function scan(segment: string): Found {
  const words = plain(segment).split(' ').filter(Boolean);
  const found: Found = { ids: [], unknown: [], hits: 0 };
  let strange: string[] = [];
  /** The phrase right before this one, with nothing in between. */
  let last: { id: IngredientId; branded: boolean; end: number } | null = null;
  const setAside = () => {
    const text = strange.join(' ');
    // Bits of misread print are mostly short or have no vowels.
    if (text.length >= 4 && /[aeiouy]/.test(text) && !/\d/.test(text) && strange.length <= 3) found.unknown.push(text);
    strange = [];
  };
  for (let i = 0; i < words.length; ) {
    let size = Math.min(LONGEST, words.length - i);
    let ids: IngredientId[] | null = null;
    for (; size > 0; size--) {
      ids = lookUp(words.slice(i, i + size).join(' '));
      if (ids) break;
    }
    if (!ids) {
      const word = words[i]!;
      if (GARNISH.has(word) || FILLER.has(word) || MAKERS.has(word) || /^\d+$/.test(word)) setAside();
      else strange.push(word);
      i++;
      continue;
    }
    const after = words[i + size];
    const phrase = words.slice(i, i + size).join(' ');
    const beside: typeof last = last?.end === i ? last : null;
    last = { id: ids[0]!, branded: BRANDED.has(phrase), end: i + size };
    // "<Product> rum" is one bottle. The plain word adds nothing; "dark rum" says it better.
    if (beside?.branded && KINDS.some((kind) => kind.has(beside.id) && kind.has(ids[0]!))) {
      if (!KIND_ONLY.has(phrase) && found.ids.at(-1) === beside.id) found.ids.splice(-1, 1, ...ids);
      i += size;
      continue;
    }
    // "Pineapple rum" is a flavored rum, not rum and pineapple juice.
    if (beside && !beside.branded && found.ids.at(-1) === beside.id && JUICE.has(beside.id) && ingredient(ids[0]!).aisle === 'spirits') {
      found.ids.pop();
      found.unknown.push(words[i - 1]!);
    }
    found.hits++;
    setAside();
    if (after === 'rim' || after === 'rimmed' || words[i - 1] === 'rim') found.rim = ids[0] === 'salt' ? 'salt' : ids[0] === 'simple-syrup' ? 'sugar' : ids[0] === 'chili-lime-salt' || ids[0] === 'jalapeno' ? 'chili' : found.rim;
    else if (!(after && GARNISH.has(after)) && !(i > 0 && GARNISH.has(words[i - 1]!) && size === words.length - i)) found.ids.push(...ids);
    i += size;
  }
  setAside();
  return found;
}

const SEPARATOR = /\s*(?:[,;•·|/●■◆○*~]|\s[-–—]\s|\band\b|\bwith\b|&|\+|\.\s)\s*/i;

function read(line: string): Found {
  const all: Found = { ids: [], unknown: [], hits: 0 };
  const whole = JOINED.reduce((text, [from, to]) => text.replace(from, to), line);
  for (const part of whole.split(SEPARATOR).filter(Boolean)) {
    const { ids, unknown, hits, rim } = scan(part);
    all.ids.push(...ids);
    all.unknown.push(...unknown);
    all.hits += hits;
    if (rim) all.rim = rim;
  }
  return all;
}

/** Takes out prices, dotted lines, calories and diet marks. */
export function clean(line: string): string {
  // Far from the words of a photographed line stands a price, or else a speck.
  const pieces = line.split(/\s{3,}/);
  const price = /^\W*\d{1,3}([.,]\d{1,2})?(\s?[/|]\s?\W?\d{1,3}([.,]\d{1,2})?)*\W*$/;
  // Nothing but another speck follows a price at the end of a line.
  if (pieces.length > 2 && price.test(pieces.at(-2)!) && pieces.at(-1)!.length < 5) pieces.pop();
  const real = pieces.filter((piece) => /\p{L}{3}/u.test(piece) || price.test(piece));
  return (real.some((piece) => /\p{L}{3}/u.test(piece)) ? real : pieces).join('   ')
    // "Enough for 2 people!"
    .replace(/\W*\b((enough|good|perfect|great|made)\s+)?(serves|for|feeds)\s+(\d{1,2}|two|three|four|six|eight)(\s?[-–]\s?\d{1,2})?\s+(people|guests|friends|persons)\b\W*/gi, ' ')
    // A speck or a dash beside a price: "17)", '16"', "15.-".
    .replace(/(\s[$£€]?\d{1,3}([.,]\d{1,2})?)[)\]}'"“”’°*.,\-–—]+\s*$/, '$1')
    .replace(/[|\\[\]{}<>_=]+/g, ' ')
    .replace(/\.{2,}|…|·{2,}|-{2,}/g, ' ')
    .replace(/\(?\b\d{2,4}\s?k?cal(ories)?\.?\)?/gi, ' ')
    .replace(/\((v|vg|gf|df|n|na)\)/gi, ' ')
    // "$14", "14.50", "£ 9" and "12 / 45", at either end of the line.
    .replace(/(^|\s)[$£€S]?\s?\d{1,3}([.,]\d{1,2})?(\s?[/|]\s?[$£€]?\d{1,3}([.,]\d{1,2})?)*\s?[$£€]?\s*$/, ' ')
    .replace(/^\s*([$£€]\s?\d{1,3}([.,]\d{2})?|\d{1,2}([.,]\d{2})?)\s+(?=\D)/, ' ')
    .replace(/\s+/g, ' ')
    // A quotation mark without its partner is a speck too.
    .replace(/^\s*[“"„]([^”"]*)$/, '$1')
    .replace(/^[\s,;:.\-–—•·*~]+|[\s;:.\-–—•·*~]+$/g, '')
    .trim();
}

const PRICE = /^\W*\d{1,3}([.,]\d{1,2})?\W*$/;
/** An address from a printed web page. Most of these lines have nothing else on them. */
export const isLink = (line: string): boolean => /\/\/|\bwww\.|[?&]\w+=|\b[a-z0-9-]{3,}\.(com|net|org|menu|bar|pub)\b/i.test(line) && read(line.replace(/\S*(\/\/|www\.|[?&]\w+=)\S*|\S+\.(com|net|org|menu|bar|pub)\b\S*/gi, ' ')).hits < 2;

// --- Names ----------------------------------------------------------------------
const TYPES = /\b(sour|smash|mule|fizz|martini|margarita|marg|spritz|collins|punch|negroni|old fashioned|daiquiri|mojito|julep|highball|toddy|cooler|tonic|cobbler|flip|swizzle|paloma|mary|colada|sling|rickey|manhattan|gimlet|sangria|mimosa|bellini|iced tea|spritzer|lemonade|coffee|buck|76|75)$/;

/** The ingredients in a few words, and what the app does not know. */
export const identify = (words: string): { ids: IngredientId[]; unknown: string[] } => read(words);

/** How many ingredients a line names. */
export const ingredientsIn = (line: string): number => read(clean(line)).hits;

interface Name {
  /** The words of a recipe's name, for finding it inside a longer one. */
  words: string;
  recipe: Recipe;
}
const nameList = new WeakMap<Recipe[], Name[]>();
function names(recipes: Recipe[]): Name[] {
  let list = nameList.get(recipes);
  if (!list) {
    list = recipes.flatMap((recipe) => [recipe.name, ...(recipe.aka ?? [])].map((name) => ({ words: plain(name), recipe }))).sort((a, b) => b.words.length - a.words.length);
    nameList.set(recipes, list);
  }
  return list;
}
/** The recipe with this very name, give or take a misread letter. */
function sameName(name: string, recipes: Recipe[]): Recipe | null {
  const text = plain(name).replace(/^(the|classic|our|house) /, '');
  const list = names(recipes);
  const slack = text.length < 6 ? 0 : text.length < 14 ? 1 : 2;
  return (list.find((n) => n.words === text) ?? list.find((n) => distance(n.words, text) <= slack))?.recipe ?? null;
}
/** The recipe whose name is part of this one: "Smoked Old Fashioned". */
function nameInside(name: string, recipes: Recipe[]): Recipe | null {
  const text = ` ${plain(name)} `;
  return names(recipes).find((n) => n.words.length > 4 && text.includes(` ${n.words} `))?.recipe ?? null;
}

/** "SMOKE SIGNAL" reads better as "Smoke Signal". */
const tidyName = (name: string): string => (name === name.toUpperCase() ? name.toLowerCase().replace(/(^|[\s(“"-])\p{L}/gu, (c) => c.toUpperCase()) : name).slice(0, 60);

// --- Words with two meanings ------------------------------------------------------
const any = (ids: IngredientId[], test: (id: IngredientId) => boolean) => ids.some(test);
const aisle = (id: IngredientId) => ingredient(id).aisle;
const BUBBLES = new Set<string>(['soda-water', 'tonic', 'cola', 'ginger-beer', 'ginger-ale', 'grapefruit-soda', 'lemon-lime-soda', 'sparkling-wine']);

function settle(found: IngredientId[]): IngredientId[] {
  let ids = [...new Set(found)];
  const spirit = any(ids, (id) => aisle(id) === 'spirits' && id !== 'absinthe');
  const wine = any(ids, (id) => /vermouth|sherry|blanc-aperitif|^port$/.test(id));
  const sweet = any(ids, (id) => aisle(id) === 'syrups');
  const liqueur = any(ids, (id) => aisle(id) === 'liqueurs' && ingredient(id).role === 'modifier');
  const bubbles = any(ids, (id) => BUBBLES.has(id));
  // Everything strong and nothing else sweet: citrus is only the twist on top.
  const stirred = spirit && !bubbles && (wine || any(ids, (id) => aisle(id) === 'bitters')) && !liqueur && !(sweet && !any(ids, (id) => id === 'demerara-syrup' || id === 'simple-syrup' || id === 'maple-syrup'));
  const juicy = any(ids, (id) => id === 'pineapple-juice' || id === 'grapefruit-juice' || id === 'egg-white');
  const twist = stirred && !juicy;
  const swap = (from: IngredientId, to: IngredientId | null) => { ids = ids.flatMap((id) => (id === from ? (to ? [to] : []) : [id])); };

  if (twist && any(ids, (id) => id !== 'lemon-juice' && id !== 'lime-juice')) for (const id of ['lemon-juice', 'lime-juice', 'cherry-liqueur'] as const) swap(id, null);
  const sour = any(ids, (id) => id === 'lemon-juice' || id === 'lime-juice');
  // Beside just one other thing it is juice; in a longer list without citrus, a garnish.
  swap('orange', sour || juicy || ids.length === 2 ? 'orange-juice' : null);
  return [...new Set(ids)];
}

// --- The whole menu ---------------------------------------------------------------
type Kind = 'name' | 'list' | 'other';
interface Row {
  /** Its line in the text. */
  from: number;
  text: string;
  found: Found;
  kind: Kind;
  /** The previous line stopped in the middle of a list. */
  open: boolean;
  /** A price stands at its end. */
  priced: boolean;
  /** The next line is nothing but a price. */
  pricedBelow: boolean;
  /** One of several lines that each hold a single ingredient. */
  single?: boolean;
}

/** "Name - gin, lime, mint" and "Name: gin, lime" on one line become two. */
function split(line: string): string[] {
  const match = /^(.{3,40}?)\s*(?::|\s[-–—]\s|\s{3,}|\()\s*(.{5,})$/.exec(line);
  if (!match) return [line];
  const [, name = '', rest = ''] = match;
  return read(rest).hits >= 2 && !name.includes(',') ? [name, rest.replace(/\)$/, '')] : [line];
}

export function readMenu(text: string, recipes: Recipe[]): MenuDrink[] {
  const raws = text.split(/\r?\n/);
  const rows: Row[] = raws
    .flatMap((raw, from) => split(isLink(raw) ? '' : clean(raw)).map((part) => ({ from, line: clean(part), pricedBelow: PRICE.test(raws.slice(from + 1).find((r) => r.trim()) ?? ''), priced: /\p{L}.*\s\W?\d{1,3}([.,]\d{1,2})?\W*$/u.test(raw) })))
    .filter(({ line }) => /\p{L}{2}/u.test(line))
    .map(({ from, line, priced, pricedBelow }) => ({ from, priced, pricedBelow, text: line, found: read(line), kind: 'other', open: /[,&+/]$|\b(and|with)$/i.test(line) }));

  // --- One ingredient on each line, as on menus with a lot of white space
  const alone = ({ text: line, found: { hits, unknown } }: Row) => hits === 1 && !unknown.length && !/[,;•·/&+|]/.test(line) && !TYPES.test(plain(line)) && !sameName(line, recipes);
  /** Something the app does not know, such as "fig". Between known ones it is an ingredient too. */
  const mild = (row: Row) => !row.priced && /^\p{Ll}[^,;•·/&+|]*$/u.test(row.text) && row.text.split(' ').length <= 3;
  for (let i = 1; i < rows.length; i++) {
    let end = i;
    while (end < rows.length && (alone(rows[end]!) || mild(rows[end]!)) && !(rows[end]!.priced && end - i < 2) && !(end > i && rows[end - 1]!.priced)) end++;
    const run = rows.slice(i, end);
    // A page of spirits by the glass looks the same, but no drink is made of spirits alone.
    const strong = run.filter((r) => r.found.ids.some((id) => ingredient(id).aisle === 'spirits')).length;
    const sure = run.filter(alone).length;
    if (sure >= 2 && run.length <= 8 && strong <= 2 && strong < sure && !alone(rows[i - 1]!)) for (const row of run) row.single = true;
    i = Math.max(i, end - 1);
  }

  // --- What is each line?
  rows.forEach((row, i) => {
    const next = rows[i + 1];
    const { hits } = row.found;
    const listed = /[,;•·/&+|]|\s[-–—]\s|\band\b|\bwith\b/i.test(row.text);
    const words = row.text.split(' ').length;
    const continues = i > 0 && rows[i - 1]!.open;
    // "Fig + Thyme  15" above a list is a name, although both are ingredients.
    const titled = row.priced && hits <= 2 && words <= 4 && !row.text.includes(',') && next !== undefined && !next.priced && (next.single || next.found.hits >= 2);
    // "My Fox, My Hare" above a list is a name too: every part starts with a capital, and it
    // has a price, or the list starts with a small letter, or nothing in it is an ingredient.
    const comma = row.text.includes(',') && words <= 8 && !continues && !row.open && rows[i - 1]?.kind !== 'name' && row.text.split(/,\s*/).every((part) => /^\P{L}*\p{Lu}/u.test(part)) && (next?.found.hits ?? 0) >= 2 && (hits === 0 || (hits <= 2 && (row.priced || row.pricedBelow || /^\p{Ll}/u.test(next!.text)) && next!.found.hits > hits));
    if (row.single) row.kind = 'list';
    else if ((sameName(row.text, recipes) || titled || comma) && !continues) row.kind = 'name';
    else if (hits >= 2 && listed && !(TYPES.test(plain(row.text)) && words <= 5 && !row.text.includes(','))) row.kind = 'list';
    else if (continues && hits) row.kind = 'list';
    else if (hits >= 3) row.kind = 'list';
    else if (words <= 7 && !row.text.includes(',')) row.kind = 'name';
    // One ingredient alone on a line under a list belongs to that list.
    if (row.kind === 'name' && hits && i > 0 && rows[i - 1]!.kind === 'list' && !(next && next.found.hits >= 2) && row.text === row.text.toLowerCase()) row.kind = 'list';
  });

  // --- Join names with their lists
  const drinks: MenuDrink[] = [];
  for (let i = 0; i < rows.length && drinks.length < MAX_DRINKS; i++) {
    const row = rows[i]!;
    if (row.kind === 'other') continue;
    if (row.kind === 'name' && rows[i + 1]?.kind !== 'list') {
      // A name with nothing under it: only useful if it is a drink we know.
      const named = sameName(row.text, recipes) ?? (TYPES.test(plain(row.text)) ? nameInside(row.text, recipes) : null);
      if (named) drinks.push({ name: tidyName(row.text), lines: [row.from], ids: settle(row.found.ids), listed: false, unknown: [], named });
      continue;
    }
    const name = row.kind === 'name' ? row.text : '';
    const parts: string[] = [];
    let at = row.kind === 'name' ? i + 1 : i;
    for (; rows[at]?.kind === 'list'; at++) {
      // A second list right after a finished one is a drink whose name was not read.
      if (parts.length && !rows[at - 1]!.open && parts.length >= 3 && !rows[at]!.single) break;
      // An ingredient may be cut in half by the end of a line: "orange / bitters".
      const broken = !rows[at]!.single && at > 0 && (rows[at - 1]!.open || /^\p{Ll}/u.test(rows[at]!.text));
      parts.push(`${parts.length ? (broken ? ' ' : ', ') : ''}${rows[at]!.text}`);
    }
    const lines = [...new Set(rows.slice(i, at).map((r) => r.from))];
    const cut = rows[at - 1]!.open;
    i = at - 1;
    const list = parts.join('');
    const { ids: found, unknown, rim } = read(list);
    // Clarified milk punch: the milk is strained out again.
    const ids = settle(/\bclarified\b/i.test(list) ? found.filter((id) => id !== 'milk') : found);
    if (ids.length < 2) continue;
    const frozen = /(^|[,;•·|/]\s*)(served\s+)?(frozen|slushie|slushy|blended)\s*($|[,;•·|/.!])/i.test(list) || (/\bfrozen\b|\bslush/i.test(name) && ids.some((id) => ingredient(id).abv > 0));
    // Printed twice, as on a web page with a list of favorites at the top.
    if (name && drinks.some((d) => d.name === tidyName(name) && d.ids.join() === ids.join())) continue;
    drinks.push({ name: name ? tidyName(name) : NAMELESS, lines, ids, listed: true, unknown: [...new Set(unknown)].filter((word) => !PHRASES.get(word)?.some((id) => ids.includes(id))).slice(0, 5), named: name ? (sameName(name, recipes) ?? nameInside(name, recipes)) : null, ...(cut ? { cut } : {}), ...(frozen ? { frozen: true as const } : {}), ...(rim ? { rim } : {}) });
  }
  return drinks;
}
