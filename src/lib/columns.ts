// ============================================================================
// COLUMNS
// Menus are often printed in two or three columns, and reading straight across would
// mix the drinks. This uses where each word stands on the page to put them in order.
//
// Workflow: straighten the page, look for an empty strip from top to bottom, read the
// left side before the right, and do the same again within each side.
// ============================================================================

export interface Word {
  text: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const middle = (list: number[]): number => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;
const height = (w: Word): number => w.y1 - w.y0;

/** Turns the positions so that lines of text run level, however the phone was held. */
function straighten<W extends Word>(lines: W[][]): W[][] {
  const slopes = lines.filter((l) => l.length > 2).map((l) => {
    const [first, last] = [l[0]!, l.at(-1)!];
    return (last.y1 - first.y1) / Math.max(1, last.x0 - first.x0);
  });
  const slope = middle(slopes);
  if (Math.abs(slope) < 0.004) return lines;
  return lines.map((line) => line.map((w) => {
    const [down, across] = [((w.x0 + w.x1) / 2) * slope, ((w.y0 + w.y1) / 2) * slope];
    return { ...w, x0: w.x0 + across, x1: w.x1 + across, y0: w.y0 - down, y1: w.y1 - down };
  }));
}

/** The middle of an empty strip that splits the page, or null for a single column. */
function gutter(lines: Word[][]): number | null {
  const words = lines.flat();
  if (words.length < 12) return null;
  const [left, right] = [Math.min(...words.map((w) => w.x0)), Math.max(...words.map((w) => w.x1))];
  const wide = middle(words.map(height)) * 0.9;
  // A heading may stretch across the strip, and so may a few misread marks.
  const few = Math.max(1, Math.floor(lines.length * 0.08));
  let best: { x: number; crossing: number } | null = null;
  for (let part = 0.25; part <= 0.75; part += 0.01) {
    const x = left + (right - left) * part;
    const crossing = lines.filter((l) => l.some((w) => w.x0 < x + wide / 2 && w.x1 > x - wide / 2)).length;
    if (crossing <= few && (!best || crossing < best.crossing || (crossing === best.crossing && Math.abs(part - 0.5) < Math.abs((best.x - left) / (right - left) - 0.5)))) best = { x, crossing };
  }
  if (!best) return null;
  // Prices down the right-hand side are not a column of their own.
  const { x } = best;
  const beyond = words.filter((w) => w.x0 >= x && /\p{L}{3}/u.test(w.text)).length;
  return beyond >= words.length * 0.2 && beyond <= words.length * 0.8 ? x : null;
}

function inOrder<W extends Word>(lines: W[][]): W[][] {
  const x = gutter(lines);
  const top = (l: Word[]) => middle(l.map((w) => (w.y0 + w.y1) / 2));
  if (x === null) return [...lines].sort((a, b) => top(a) - top(b));
  const side = (keep: (w: W) => boolean) => lines.map((l) => l.filter(keep)).filter((l) => l.length);
  return [...inOrder(side((w) => (w.x0 + w.x1) / 2 < x)), ...inOrder(side((w) => (w.x0 + w.x1) / 2 >= x))];
}

/** A gap that separates two things on one line, such as a name and its price. */
const isWide = (left: Word | undefined, right: Word | undefined): boolean => !left || !right || right.x0 - left.x1 > height(right) * 1.6;

/** Leaves out what is not print: specks, and bits of a frame at either end of a line. */
export function tidy<W extends Word>(line: W[]): W[] {
  const stray = (w: W, i: number): boolean => {
    const [before, after] = [isWide(line[i - 1], w), isWide(w, line[i + 1])];
    if (!/[\p{L}\p{N}]/u.test(w.text)) return (before && after) || (i === 0 || i === line.length - 1 ? !/[,&]/.test(w.text) : false);
    return w.text.length === 1 && !/\d/.test(w.text) && before && after;
  };
  const left = line.filter((w, i) => !stray(w, i));
  return left.length < line.length ? tidy(left) : left;
}

/** The printed lines in the order a person reads them, as text and as words. */
export function inReadingOrder<W extends Word>(lines: W[][]): { text: string; words: W[] }[] {
  return inOrder(straighten(lines.map(tidy).filter((l) => l.length)))
    .map((words) => ({ words, text: words.reduce((text, w, i) => {
      const gap = i ? w.x0 - words[i - 1]!.x1 : 0;
      // A hair's breadth between two "words" is one word that was cut in half. A wide gap
      // separates a name from its description on the same line.
      const space = !i || gap < height(w) * 0.1 ? '' : gap > height(w) * 2.5 ? '   ' : ' ';
      return text + space + w.text;
    }, '') }));
}

/** The page as text, one line per printed line. */
export const arrange = (lines: Word[][]): string => inReadingOrder(lines).map((line) => line.text).join('\n');
