// ============================================================================
// BOTTLES
// Turns the words found on bottle labels into ingredients: a maker's name or "London dry
// gin" becomes gin. Labels are curved, shiny and in fancy lettering, so most words arrive
// with letters missing. That is why every find carries a score, and why the screen lets
// the person check the list before anything goes on the shelf.
//
// Workflow
//   1. Compare each word with every name we know: whole, with a letter wrong, or cut off
//      where the bottle curves away.
//   2. For names of several words, all of them must stand close together.
//   3. On one label the more exact name wins: "reposado" over the maker's plain tequila,
//      and a maker over the word "gin".
//   4. The same find in several readings makes it surer.
// ============================================================================
import { EITHER, KIND_WORDS, LABELS, PRODUCTS } from '../data/menuWords';
import type { IngredientId } from '../data/types';
import { distance } from './search';

/** A word on the photo. The box is in parts of the photo's longest side. */
export interface LabelWord {
  text: string;
  /** How sure the reader is, from 0 to 100. */
  confidence: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Bottle {
  id: IngredientId;
  /** From 0 to 1. */
  score: number;
}

/** From here on a bottle is ticked at once. Between the two the person is asked. */
export const CLEAR = 0.7;
export const MAYBE = 0.42;

/** "And", "de" and "no" are printed too small to count on. A number is part of the name. */
const counts = (word: string): boolean => word !== 'and' && (word.length > 2 || /^\d\d$/.test(word));
const plain = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

// --- What is printed on bottles -------------------------------------------------
interface Entry {
  words: string[];
  id: IngredientId;
  /** 2: a maker and a kind. 1: a maker. 0: only the kind, "gin". */
  rank: 0 | 1 | 2;
  /** Two words set as one. Half of it is a match for the shorter name, not for this one. */
  joined?: true;
}
const entries = (list: Partial<Record<IngredientId, string>>, rank: Entry['rank'] | null): Entry[] =>
  (Object.entries(list) as [IngredientId, string][]).flatMap(([id, names]) => names.split('|').flatMap((name): Entry[] => {
    const long = name.split(' ').map(plain).filter(counts);
    const words = long.join('').length > 4 ? long : [plain(name)];
    const one: Entry = { words, id, rank: rank ?? (words.length > 1 ? 2 : 1) };
    // Labels often set two words without a gap: "DonJulio".
    return words.length > 1 && words.join('').length > 6 ? [one, { ...one, words: [words.join('')], joined: true }] : [one];
  }));
/** Makers sell more than one kind. A word for one of these on the label says which it is. */
const SHARPER: Partial<Record<IngredientId, IngredientId[]>> = {
  tequila: ['reposado', 'mezcal'],
  'white-rum': ['gold-rum', 'dark-rum', 'coconut-rum', 'overproof-rum'],
  bourbon: ['rye'],
  vodka: ['citrus-vodka'],
  'sweet-vermouth': ['dry-vermouth', 'blanc-vermouth'],
  'orange-liqueur': ['blue-curacao'],
  'blended-scotch': ['smoky-scotch'],
  'red-wine': ['white-wine', 'sparkling-wine'],
};
/** Makers of more than one kind, see there. */
const UNSURE = new Set(EITHER.split('|').map(plain));
const ENTRIES: Entry[] = [...entries(PRODUCTS, null), ...entries(LABELS, null), ...entries(KIND_WORDS, 0)];

/** Printed on bottles of every kind, so a name that merely contains one of these is no match. */
const EVERYWHERE = new Set('single double barrel small batch reserve special original imported distilled finest premium quality estate company product years aged proof blend master spirit spirits liqueur'.split(' '));

// --- One word ---------------------------------------------------------------------
/** How well a word that was read fits one that is printed on a label, from 0 to 1. */
export function fit(read: string, printed: string): number {
  if (read === printed) return 1;
  const [r, p] = [read.length, printed.length];
  if (p < 5 || r < 4 || EVERYWHERE.has(read)) return 0;
  const off = Math.abs(r - p) > 2 ? 3 : distance(read, printed);
  if (off === 1 && p >= 6) return 0.85;
  if (off === 1 || (off === 2 && p >= 8)) return 0.62;
  // The ends of a name disappear around the bottle, or behind the next one.
  if (r >= 5 && r >= p * 0.6 && printed.includes(read)) return 0.8;
  if (r >= 6 && r >= p * 0.5 && (printed.startsWith(read) || printed.endsWith(read))) return 0.7;
  if (p >= 6 && read.includes(printed)) return 0.8;
  return 0;
}

type Box = Pick<LabelWord, 'x0' | 'y0' | 'x1' | 'y1'> & { /** Height of its tallest word, when it holds several. */ tall?: number };
const tallest = (a: Box): number => a.tall ?? a.y1 - a.y0;
/** On one label: beside or below each other, no further apart than a few lines. */
function together(a: Box, b: Box, lines = 3): boolean {
  const height = Math.max(tallest(a), tallest(b));
  const across = Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1);
  const down = Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1);
  return across < height * 1.2 && down < height * lines;
}
const around = (a: Box, b: Box): Box => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), tall: Math.max(tallest(a), tallest(b)) });

// --- The whole photo ----------------------------------------------------------------
interface Hit extends Bottle {
  rank: Entry['rank'];
  words: number;
  box: Box;
}

export function findBottles(read: LabelWord[]): Bottle[] {
  const words = read.map((w) => ({ ...w, plain: plain(w.text) })).filter((w) => w.plain.length >= 3 || /^\d\d$/.test(w.plain));
  /** Each printed word is looked for once, however many names it is part of. */
  const cache = new Map<string, { box: Box; score: number; length: number }[]>();
  const find = (printed: string) => {
    let list = cache.get(printed);
    if (!list) {
      list = words.flatMap((w) => {
        // A long word that is right to the letter is no accident, however unsure the reader is.
        const sure = Math.min(1, (w.plain === printed && printed.length > 6 ? 0.7 : 0.45) + w.confidence / 140);
        const score = fit(w.plain, printed) * sure;
        // Specks look like short words, so those must be read clearly.
        return score > 0.35 && (printed.length > 4 || w.confidence > 75) ? [{ box: w as Box, score, length: w.plain.length }] : [];
      });
      cache.set(printed, list);
    }
    return list;
  };

  // --- 1 and 2: names on the photo
  const hits: Hit[] = [];
  for (const { words: [first, ...rest], id, rank, joined } of ENTRIES) {
    for (const start of find(first!)) {
      if (joined && start.length < first!.length - 2) continue;
      let hit: Hit | null = { id, rank, words: rest.length + 1, box: start.box, score: start.score };
      for (const word of rest) {
        const next = find(word).filter((w) => w.box !== start.box && together(hit!.box, w.box)).sort((a, b) => b.score - a.score)[0];
        if (!next) { hit = null; break; }
        // Two words that belong together confirm each other.
        hit = { ...hit, box: around(hit.box, next.box), score: Math.min(1, Math.sqrt(hit.score * next.score) * 1.1) };
      }
      if (!hit) continue;
      if (rank === 0) hit.score *= first!.length < 5 ? 0.55 : 0.75;
      else if (!rest.length && first!.length < 6) hit.score *= hit.score > 0.95 ? 0.9 : 0.7; // read clearly and right to the letter, a short name counts too
      if (UNSURE.has([first, ...rest].join(''))) hit.score = Math.min(hit.score * 0.65, CLEAR - 0.05);
      hits.push(hit);
    }
  }

  // --- 3: one label, one bottle
  const sharper = (a: Hit, b: Hit) => Boolean(SHARPER[b.id]?.includes(a.id));
  const beats = (a: Hit, b: Hit) => a.id !== b.id && together(a.box, b.box, 5) && !sharper(b, a) && (sharper(a, b) || a.rank > b.rank || (a.rank === b.rank && a.words > b.words)) && a.score > b.score * (sharper(a, b) ? 0.4 : 0.6);
  const kept = hits.filter((hit) => !hits.some((other) => beats(other, hit)));

  // --- 4: more than one reading
  const chance = new Map<IngredientId, number>();
  for (const { id, score } of kept.sort((a, b) => b.score - a.score)) {
    const before = chance.get(id);
    chance.set(id, before === undefined ? score : before + (1 - before) * score * 0.35);
  }
  return [...chance].map(([id, score]) => ({ id, score })).filter((b) => b.score >= MAYBE).sort((a, b) => b.score - a.score);
}

/** Two photos that show the same bottle make it surer than the better of them. */
export const surer = (a: number, b: number): number => Math.max(a, b) + (1 - Math.max(a, b)) * Math.min(a, b) * 0.5;

// --- Typed instead of photographed --------------------------------------------------
/** The words of a typed name stand next to each other, as on a label. Small ones would leave a gap: "x de y". */
export const typedBottles = (text: string): IngredientId[] =>
  findBottles(text.split(/\s+/).filter((word) => counts(plain(word))).map((word, i) => ({ text: word, confidence: 100, x0: i * 0.1, y0: 0, x1: i * 0.1 + 0.09, y1: 0.04 })))
    .filter((b) => b.score >= CLEAR)
    .map((b) => b.id);
