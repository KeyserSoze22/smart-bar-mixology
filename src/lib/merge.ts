// ============================================================================
// TWO PHOTOS, ONE MENU
// A second photo of the same menu fills the gaps of the first: of each line the clearer
// reading stays, and lines the first photo missed are put where they belong. A photo of
// another page has little in common with the first, and is added at the end.
//
// It also says what a second photo should show: gapsIn() lists the drinks that were hard
// to read, cut off, or lost.
//
// Workflow: line up both readings in order, pair what is left over, then pick or add.
// ============================================================================
import { clean, ingredientsIn, NAMELESS, type MenuDrink } from './menuText';
import { distance } from './search';

/** A printed line, and how sure the reader is of it: 0 is a guess, 1 is certain. */
export interface ReadLine {
  text: string;
  sure: number;
}

/** Below this, a line is worth a second look. */
export const DOUBTFUL = 0.8;
/** Two readings are of one line from here on. A few letters may be wrong in both. */
const ALIKE = 0.55;
/** This part of the shorter reading must be in both, or they are two different pages. */
const SHARED = 0.4;

/** Only the letters. Prices and specks differ from photo to photo. */
const lettersOf = (text: string): string => text.toLowerCase().replace(/[^\p{L}]+/gu, '');
function likeness(a: string, b: string): number {
  if (a === b) return 1;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  if (short.length >= 4 && long.includes(short)) return Math.max(0.6, short.length / long.length);
  // Glare or the edge of the photo cut one of them off, and it may be misread as well.
  if (short.length >= 6 && Math.min(distance(short, long.slice(0, short.length)), distance(short, long.slice(-short.length))) <= short.length * 0.25) return 0.6;
  return short.length < long.length * 0.5 ? 0 : 1 - distance(a, b) / long.length;
}

/** Surer is better, and so are more ingredients and a line that was not cut off. */
const worth = ({ text, sure }: ReadLine): number => sure + ingredientsIn(text) * 0.06 + Math.min(40, lettersOf(text).length) * 0.01;
/** What a person typed or checked is never replaced. */
const better = (a: ReadLine, b: ReadLine): ReadLine => (a.sure === 1 || worth(a) >= worth(b) ? a : b);

/** True when a drink's name or ingredients may be wrong because of the photo. */
export function isDoubtful(drink: MenuDrink, lines: ReadLine[]): boolean {
  const [first = 1, ...rest] = drink.lines.map((i) => lines[i]!.sure);
  if (Math.min(first, ...rest) === 1) return false; // typed or checked by a person
  if (drink.name === NAMELESS || drink.cut) return true;
  // Ingredients the app knows confirm themselves. A name has nothing to check it against.
  return first < DOUBTFUL || Math.min(1, ...rest) < (drink.unknown.length ? DOUBTFUL : 0.5);
}

/** Names of what a clearer photo would help with. Lost drinks are priced lines, badly read, that led nowhere. */
export function gapsIn(drinks: MenuDrink[], lines: ReadLine[]): string[] {
  const used = new Set(drinks.flatMap((d) => d.lines));
  const blurred = (i: number) => !used.has(i) && lines[i] !== undefined && lines[i].sure < DOUBTFUL + 0.05;
  const lost = lines.flatMap(({ text }, i) => (!used.has(i) && /\p{L}{3}.*\s\W?\d{1,3}\W*$/u.test(text) && (blurred(i) || blurred(i + 1)) ? [clean(text).replace(/\W+$/, '')] : []));
  return [...new Set([...lost, ...drinks.filter((d) => isDoubtful(d, lines)).map((d) => d.name)])];
}

export function combine(first: ReadLine[], second: ReadLine[]): ReadLine[] {
  const [a, b] = [first.filter((l) => l.text.trim()), second.filter((l) => lettersOf(l.text).length > 1)];
  if (!a.length) return second;
  if (!b.length) return first;
  const [as, bs] = [a.map((l) => lettersOf(l.text)), b.map((l) => lettersOf(l.text))];
  const alike = as.map((x) => bs.map((y) => likeness(x, y)));

  // --- Line them up: the pairs in the same order in both that are most alike
  const best = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      const pair = alike[i]![j]! >= ALIKE ? best[i + 1]![j + 1]! + alike[i]![j]! : 0;
      best[i]![j] = Math.max(best[i + 1]![j]!, best[i]![j + 1]!, pair);
    }
  }
  const partner = new Map<number, number>();
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (alike[i]![j]! >= ALIKE && best[i]![j] === best[i + 1]![j + 1]! + alike[i]![j]!) partner.set(i++, j++);
    else if (best[i]![j] === best[i + 1]![j]) i++;
    else j++;
  }
  if (partner.size < Math.max(2, Math.min(a.length, b.length) * SHARED)) return [...first, { text: '', sure: 1 }, ...second];

  // --- Columns may have been read in another order. Those lines still have a partner.
  const taken = new Set(partner.values());
  as.forEach((_, i) => {
    if (partner.has(i)) return;
    const j = bs.reduce((top, _y, k) => (!taken.has(k) && alike[i]![k]! >= ALIKE && (top < 0 || alike[i]![k]! > alike[i]![top]!) ? k : top), -1);
    if (j < 0) return;
    partner.set(i, j);
    taken.add(j);
  });

  // --- One line on its own at the same place in both: the same line, unreadable in one or
  // changed by hand
  const owner = new Map([...partner].map(([i, j]) => [j, i]));
  a.forEach((line, i) => {
    if (partner.has(i)) return;
    const before = i ? partner.get(i - 1) : -1;
    const after = i + 1 < a.length ? partner.get(i + 1) : b.length;
    if (before === undefined || after !== before + 2 || taken.has(before + 1) || (line.sure < 1 && Math.min(line.sure, b[before + 1]!.sure) >= DOUBTFUL)) return;
    partner.set(i, before + 1);
    owner.set(before + 1, i);
    taken.add(before + 1);
  });

  // --- Pick the better of each pair, and add what only the second photo has
  const extra = new Map<number, ReadLine[]>(); // by the line of the first photo it follows
  let follows = -1;
  b.forEach((line, j) => {
    follows = owner.get(j) ?? follows;
    if (!taken.has(j)) extra.set(follows, [...(extra.get(follows) ?? []), line]);
  });
  return [...(extra.get(-1) ?? []), ...a.flatMap((line, i) => [partner.has(i) ? better(line, b[partner.get(i)!]!) : line, ...(extra.get(i) ?? [])])];
}
