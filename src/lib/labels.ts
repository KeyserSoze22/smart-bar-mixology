// ============================================================================
// FINDING THE PRINT ON BOTTLES
// The text reader is made for pages. On a photo of a shelf it gets lost among glass,
// reflections and wood. So the lettering is found first: each line of it is cut out, bent
// straight, and handed over in black on white, as if it stood on a page of its own.
//
// Workflow, once for dark and once for light print
//   1. pieces()   marks what is darker (or lighter) than its surroundings, and joins
//                 the marked pixels into pieces
//   2. rows()     pieces of about one height, side by side, are a line of letters
//   3. cut()      follows the line around the curve of the bottle and draws it straight
// ============================================================================
import type { Gray } from './page';

/** A line of letters. The box is in pixels of the picture it was found on. */
export interface LabelLine {
  picture: Gray;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

// --- 1 Pieces -----------------------------------------------------------------
/** Letters of these heights are looked for. Others show up on a larger or smaller copy. */
const [LOWEST, HIGHEST] = [11, 72];
/** Half the side of the square whose average a pixel is compared with. */
const AROUND = 22;
/** This much darker than the average counts as print. */
const CONTRAST = 14;

interface Piece {
  mark: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  size: number;
}

function pieces({ data, width, height }: Gray, light: boolean): { marks: Int32Array; found: Piece[] } {
  // Sums of everything above and to the left make any average four look-ups.
  const sums = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += data[y * width + x]!;
      sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1]! + row;
    }
  }
  const marks = new Int32Array(width * height);
  for (let y = 0; y < height; y++) {
    const [top, bottom] = [Math.max(0, y - AROUND) * (width + 1), Math.min(height, y + AROUND + 1) * (width + 1)];
    const rows = (bottom - top) / (width + 1);
    for (let x = 0; x < width; x++) {
      const [left, right] = [Math.max(0, x - AROUND), Math.min(width, x + AROUND + 1)];
      const mean = (sums[bottom + right]! - sums[bottom + left]! - sums[top + right]! + sums[top + left]!) / ((right - left) * rows);
      const off = light ? data[y * width + x]! - mean : mean - data[y * width + x]!;
      if (off > CONTRAST) marks[y * width + x] = -1;
    }
  }
  const found: Piece[] = [];
  const stack: number[] = [];
  for (let start = 0; start < marks.length; start++) {
    if (marks[start] !== -1) continue;
    const mark = found.length + 1;
    const piece: Piece = { mark, x0: width, y0: height, x1: 0, y1: 0, size: 0 };
    marks[start] = mark;
    stack.push(start);
    while (stack.length) {
      const at = stack.pop()!;
      const x = at % width;
      const y = (at - x) / width;
      piece.size++;
      if (x < piece.x0) piece.x0 = x;
      if (x > piece.x1) piece.x1 = x;
      if (y < piece.y0) piece.y0 = y;
      if (y > piece.y1) piece.y1 = y;
      if (x > 0 && marks[at - 1] === -1) { marks[at - 1] = mark; stack.push(at - 1); }
      if (x < width - 1 && marks[at + 1] === -1) { marks[at + 1] = mark; stack.push(at + 1); }
      if (y > 0 && marks[at - width] === -1) { marks[at - width] = mark; stack.push(at - width); }
      if (y < height - 1 && marks[at + width] === -1) { marks[at + width] = mark; stack.push(at + width); }
    }
    found.push(piece);
  }
  return { marks, found };
}

// --- 2 Rows -------------------------------------------------------------------
const tall = (p: Piece): number => p.y1 - p.y0 + 1;
const wide = (p: Piece): number => p.x1 - p.x0 + 1;
const middle = (p: Piece): number => (p.y0 + p.y1) / 2;

function rows(found: Piece[]): Piece[][] {
  const letters = found.filter((p) => {
    const [h, w] = [tall(p), wide(p)];
    const full = p.size / (h * w);
    // Joined letters of a script are wide. Edges of glass and shelves are thin and long.
    return h >= LOWEST && h <= HIGHEST && w <= h * 9 && full > 0.12 && (full < 0.92 || w < h * 0.45) && w >= 2;
  }).sort((a, b) => a.x0 - b.x0);
  // Each letter looks for the next one to its right.
  const next = new Map<Piece, Piece>();
  const taken = new Set<Piece>();
  letters.forEach((a, i) => {
    let best: Piece | null = null;
    let least = Infinity;
    for (let j = i + 1; j < letters.length; j++) {
      const b = letters[j]!;
      const big = Math.max(tall(a), tall(b));
      const gap = b.x0 - a.x1;
      if (gap > HIGHEST) break;
      if (gap > big * 0.95 || gap < -big * 0.45 || tall(a) < tall(b) * 0.5 || tall(b) < tall(a) * 0.5) continue;
      // Print around a bottle climbs and falls, so the further apart, the more it may.
      const apart = (b.x0 + b.x1 - a.x0 - a.x1) / 2;
      const drop = Math.abs(middle(a) - middle(b));
      if (apart <= 0 || drop > big * 0.15 + apart * 0.5) continue;
      const cost = Math.max(0, gap) + drop + Math.abs(tall(a) - tall(b));
      if (cost < least && !taken.has(b)) [best, least] = [b, cost];
    }
    if (best) {
      next.set(a, best);
      taken.add(best);
    }
  });
  const lines: Piece[][] = [];
  for (const first of letters) {
    if (taken.has(first)) continue;
    const line = [first];
    for (let p = next.get(first); p; p = next.get(p)) line.push(p);
    const width = line.at(-1)!.x1 - first.x0;
    const height = line.map(tall).sort((a, b) => a - b)[line.length >> 1]!;
    if (width > height * 1.8 && (line.length >= 3 || line.some((p) => wide(p) > height * 1.6))) lines.push(line);
  }
  return lines;
}

// --- 3 Cutting out --------------------------------------------------------------
/** Height of the letters handed over, and the white around them. */
const LETTER = 34;
const MARGIN = 12;

/** The parabola through the middles of the letters: how the line tilts and bends. */
function curve(line: Piece[]): (x: number) => number {
  const [left, right] = [line[0]!.x0, line.at(-1)!.x1];
  const [center, half] = [(left + right) / 2, Math.max(1, (right - left) / 2)];
  const points = line.map((p) => [((p.x0 + p.x1) / 2 - center) / half, middle(p)] as const);
  const mean = points.reduce((n, [, y]) => n + y, 0) / points.length;
  if (points.length < 3) return () => mean;
  // Least squares for y = a + bx + cx², solved by hand.
  let [s1, s2, s3, s4, t0, t1, t2] = [0, 0, 0, 0, 0, 0, 0];
  for (const [x, y] of points) {
    const v = y - mean;
    s1 += x; s2 += x * x; s3 += x ** 3; s4 += x ** 4;
    t0 += v; t1 += v * x; t2 += v * x * x;
  }
  const n = points.length;
  const bent = n >= 5;
  if (!bent) {
    const under = n * s2 - s1 * s1;
    const b = under ? (n * t1 - s1 * t0) / under : 0;
    const a = (t0 - b * s1) / n;
    return (x) => mean + a + b * ((x - center) / half);
  }
  const whole = n * (s2 * s4 - s3 * s3) - s1 * (s1 * s4 - s2 * s3) + s2 * (s1 * s3 - s2 * s2);
  if (Math.abs(whole) < 1e-6) return () => mean;
  const a = (t0 * (s2 * s4 - s3 * s3) - s1 * (t1 * s4 - s3 * t2) + s2 * (t1 * s3 - s2 * t2)) / whole;
  const b = (n * (t1 * s4 - s3 * t2) - t0 * (s1 * s4 - s2 * s3) + s2 * (s1 * t2 - t1 * s2)) / whole;
  const c = (n * (s2 * t2 - t1 * s3) - s1 * (s1 * t2 - t1 * s2) + t0 * (s1 * s3 - s2 * s2)) / whole;
  return (x) => { const u = (x - center) / half; return mean + a + b * u + c * u * u; };
}

function cut(line: Piece[], marks: Int32Array, width: number, height: number): LabelLine {
  const at = curve(line);
  const letter = Math.max(...line.map((p) => tall(p) + 2 * Math.abs(middle(p) - at((p.x0 + p.x1) / 2))));
  const scale = LETTER / letter;
  const [x0, x1] = [line[0]!.x0, Math.max(...line.map((p) => p.x1))];
  const [w, h] = [Math.ceil((x1 - x0 + 1) * scale) + MARGIN * 2, LETTER + MARGIN * 2];
  const mine = new Set(line.map((p) => p.mark));
  const data = new Uint8ClampedArray(w * h).fill(255);
  // Averages of a few points in each new pixel keep the edges of letters smooth.
  const step = 1 / scale / 3;
  for (let x = MARGIN - 1; x < w - MARGIN + 1; x++) {
    for (let y = MARGIN - 2; y < h - MARGIN + 2; y++) {
      let ink = 0;
      for (let k = 0; k < 9; k++) {
        const u = x0 + (x - MARGIN) / scale + (k % 3) * step;
        const v = at(u) + (y - h / 2) / scale + Math.floor(k / 3) * step;
        const [px, py] = [Math.round(u), Math.round(v)];
        if (px >= 0 && py >= 0 && px < width && py < height && mine.has(marks[py * width + px]!)) ink++;
      }
      data[y * w + x] = 255 - (ink * 255) / 9;
    }
  }
  return { picture: { data, width: w, height: h }, x0, x1, y0: Math.min(...line.map((p) => p.y0)), y1: Math.max(...line.map((p) => p.y1)) };
}

/** Every line of letters on a photo, the largest first. */
export function labelLines(photo: Gray, light: boolean): LabelLine[] {
  const { marks, found } = pieces(photo, light);
  return rows(found).map((line) => cut(line, marks, photo.width, photo.height)).sort((a, b) => b.y1 - b.y0 - (a.y1 - a.y0));
}
