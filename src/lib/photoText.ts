// ============================================================================
// TEXT IN PHOTOS
// The sums around the two PP-OCRv5 networks, which are made for text on things and not
// only on paper. The networks themselves run in photoText.worker.ts.
//
// Workflow
//   1. toInput()   a smaller copy of the photo, in the numbers the first network expects
//   2. findLines() its answer is a map of where print is; each patch becomes a line with
//                  a direction and a bend, because labels are round and bottles lie down
//   3. cutLine()   draws one line straight and level for the second network
//   4. readLine()  its answer, one guess per narrow strip, becomes text
//   5. readPhoto() does all of it, first on a small copy and then on a larger one
// ============================================================================

/** A photo as the browser hands it over: red, green, blue, alpha. */
export interface Photo {
  data: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
}

export interface Input {
  data: Float32Array;
  width: number;
  height: number;
}

/** A line of print. Middle, half sizes and bend are in pixels of the photo. */
export interface TextLine {
  x: number;
  y: number;
  /** Direction of reading, in radians. 0 is level, a quarter turn is straight down. */
  angle: number;
  halfLength: number;
  halfHeight: number;
  /** How far the middle of the line lies below its ends. */
  bend: number;
  /** How sure the first network is, from 0 to 1. */
  score: number;
}

// --- 1 The photo as numbers ------------------------------------------------------
/** The networks learned from pictures whose colors were shifted by these. Order: blue, green, red. */
const MEAN = [0.485, 0.456, 0.406] as const;
const SPREAD = [0.229, 0.224, 0.225] as const;

/** Small photos are enlarged a little, so that lines standing close together come apart. */
const LARGER = 1.5;

/** A part of the photo, in its pixels. */
interface Part {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Both sides must be a multiple of 32. The copy may be stretched by a few pixels for that. */
export function toInput({ data, width }: Photo, part: Part, scale: number): Input {
  const [w, h] = [Math.max(32, Math.round((part.width * scale) / 32) * 32), Math.max(32, Math.round((part.height * scale) / 32) * 32)];
  const out = new Float32Array(w * h * 3);
  const [sx, sy] = [part.width / w, part.height / h];
  // Averages over the pixels that fall together, so thin letters survive the shrinking.
  for (let y = 0; y < h; y++) {
    const [top, bottom] = [Math.floor(y * sy), Math.max(Math.floor(y * sy) + 1, Math.min(part.height, Math.floor((y + 1) * sy)))];
    for (let x = 0; x < w; x++) {
      const [left, right] = [Math.floor(x * sx), Math.max(Math.floor(x * sx) + 1, Math.min(part.width, Math.floor((x + 1) * sx)))];
      let [r, g, b] = [0, 0, 0];
      for (let v = top; v < bottom; v++) {
        for (let u = left; u < right; u++) {
          const at = ((part.top + v) * width + part.left + u) * 4;
          r += data[at]!; g += data[at + 1]!; b += data[at + 2]!;
        }
      }
      const n = (bottom - top) * (right - left) * 255;
      const to = y * w + x;
      out[to] = (b / n - MEAN[0]) / SPREAD[0];
      out[to + w * h] = (g / n - MEAN[1]) / SPREAD[1];
      out[to + w * h * 2] = (r / n - MEAN[2]) / SPREAD[2];
    }
  }
  return { data: out, width: w, height: h };
}

// --- 2 Lines -----------------------------------------------------------------------
/** From here on a spot counts as print, and a patch as a line. */
const PRINT = 0.3;
const LINE = 0.55;
/** The network marks only the core of each line, so its box grows by this much. */
const GROW = 1.5;
/** And at its ends by this part of its height, or the first and last letters are cut. */
const ENDS = 0.2;

type Point = readonly [number, number];

/** The outline of a cloud of points, without the dents. */
function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length > 1 && turn(out.at(-2)!, out.at(-1)!, p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** Where print is on the map, as lines in pixels of the photo. */
export function findLines(map: ArrayLike<number>, w: number, h: number, photo: { width: number; height: number }): TextLine[] {
  const seen = new Uint8Array(w * h);
  const lines: TextLine[] = [];
  const stack: number[] = [];
  const [sx, sy] = [photo.width / w, photo.height / h];
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || map[start]! < PRINT) continue;
    // One patch: all spots that touch.
    const spots: number[] = [];
    let sum = 0;
    seen[start] = 1;
    stack.push(start);
    while (stack.length) {
      const at = stack.pop()!;
      spots.push(at);
      sum += map[at]!;
      const x = at % w;
      for (const [ok, to] of [[x > 0, at - 1], [x < w - 1, at + 1], [at >= w, at - w], [at < w * (h - 1), at + w]] as const) {
        if (ok && !seen[to] && map[to]! >= PRINT) { seen[to] = 1; stack.push(to); }
      }
    }
    const score = sum / spots.length;
    if (spots.length < 12 || score < LINE) continue;

    // Its tightest box, however it is turned.
    const points = spots.map((at): Point => [(at % w) + 0.5, Math.floor(at / w) + 0.5]);
    const outline = hull(points);
    let best = { area: Infinity, angle: 0, a0: 0, a1: 0, b0: 0, b1: 0 };
    outline.forEach((p, i) => {
      const q = outline[(i + 1) % outline.length]!;
      const angle = Math.atan2(q[1] - p[1], q[0] - p[0]);
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      let [a0, a1, b0, b1] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const [x, y] of outline) {
        const [a, b] = [x * c + y * s, y * c - x * s];
        a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b);
      }
      const area = (a1 - a0 + 1) * (b1 - b0 + 1);
      if (area < best.area) best = { area, angle, a0, a1, b0, b1 };
    });
    if (best.area === Infinity) continue;
    let [long, high, angle] = [best.a1 - best.a0 + 1, best.b1 - best.b0 + 1, best.angle];
    const [ma, mb] = [(best.a0 + best.a1) / 2, (best.b0 + best.b1) / 2];
    const [x, y] = [ma * Math.cos(angle) - mb * Math.sin(angle), ma * Math.sin(angle) + mb * Math.cos(angle)];
    // Reading goes along the long side, and to the right.
    if (high > long * 1.2) [long, high, angle] = [high, long, angle + Math.PI / 2];
    while (angle > Math.PI / 2 + 0.01) angle -= Math.PI;
    while (angle <= -Math.PI / 2 + 0.01) angle += Math.PI;
    if (Math.abs(angle) > Math.PI / 4 && long < high * 1.2) [long, high, angle] = [high, long, angle - Math.sign(angle) * (Math.PI / 2)];

    // The bend: the parabola through the middles of narrow slices across the line.
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const slices = Array.from({ length: 12 }, () => [0, 0]);
    for (const [u, v] of points) {
      const along = ((u - x) * c + (v - y) * s) / long + 0.5;
      const slice = slices[Math.min(11, Math.max(0, Math.floor(along * 12)))]!;
      slice[0]! += (v - y) * c - (u - x) * s;
      slice[1]!++;
    }
    let bend = 0;
    if (long > high * 2.5 && slices.every(([, n]) => n)) {
      // Least squares for a + c·u², with u from -1 to 1. The tilt is already in the angle.
      let [s2, s4, t0, t2] = [0, 0, 0, 0];
      slices.forEach(([total, n], i) => {
        const u = (i + 0.5) / 6 - 1;
        const v = total! / n!;
        s2 += u * u; s4 += u ** 4; t0 += v; t2 += v * u * u;
      });
      bend = -(12 * t2 - s2 * t0) / (12 * s4 - s2 * s2);
    }
    const thick = Math.max(2, high - Math.abs(bend));
    const grow = (long * thick * GROW) / (2 * (long + thick));
    lines.push({ x: x * sx, y: y * sy, angle, halfLength: (long / 2 + grow + thick * ENDS) * sx, halfHeight: (thick / 2 + grow) * sy, bend: bend * sy, score });
  }
  return lines;
}

// --- 3 One line, straight and level ---------------------------------------------------
/** The second network reads strips of this height. */
export const STRIP = 48;
const [SHORTEST, LONGEST] = [48, 960];

/** `turned` reads the line from its other end, for a bottle that lies the other way. */
export function cutLine({ data, width, height }: Photo, line: TextLine, turned = false): Input {
  const scale = STRIP / (line.halfHeight * 2);
  const w = Math.min(LONGEST, Math.max(SHORTEST, Math.ceil((line.halfLength * 2 * scale) / 8) * 8));
  const out = new Float32Array(w * STRIP * 3);
  const [c, s] = [Math.cos(line.angle), Math.sin(line.angle)];
  const side = turned ? -1 : 1;
  /** A large print is averaged over a few points for each new pixel. */
  const fine = Math.min(3, Math.max(1, Math.round(1 / scale)));
  for (let j = 0; j < STRIP; j++) {
    for (let i = 0; i < w; i++) {
      let [r, g, b] = [0, 0, 0];
      for (let k = 0; k < fine * fine; k++) {
        const u = side * (((i + ((k % fine) + 0.5) / fine) / w) * 2 - 1);
        const v = side * (((j + (Math.floor(k / fine) + 0.5) / fine) / STRIP) * 2 - 1);
        const along = u * line.halfLength;
        const across = v * line.halfHeight + line.bend * (0.5 - u * u);
        const [px, py] = [line.x + along * c - across * s - 0.5, line.y + along * s + across * c - 0.5];
        const [x0, y0] = [Math.max(0, Math.min(width - 2, Math.floor(px))), Math.max(0, Math.min(height - 2, Math.floor(py)))];
        const [fx, fy] = [Math.max(0, Math.min(1, px - x0)), Math.max(0, Math.min(1, py - y0))];
        const at = (y0 * width + x0) * 4;
        const under = at + width * 4;
        const mix = (n: number) => (data[at + n]! * (1 - fx) + data[at + 4 + n]! * fx) * (1 - fy) + (data[under + n]! * (1 - fx) + data[under + 4 + n]! * fx) * fy;
        r += mix(0); g += mix(1); b += mix(2);
      }
      const n = fine * fine * 127.5;
      const to = j * w + i;
      out[to] = b / n - 1;
      out[to + w * STRIP] = g / n - 1;
      out[to + w * STRIP * 2] = r / n - 1;
    }
  }
  return { data: clearer(out), width: w, height: STRIP };
}

/** Bottles stand in dark cabinets: the darkest spot becomes black and the lightest white. */
function clearer(values: Float32Array): Float32Array {
  const counts = new Uint32Array(256);
  for (const v of values) counts[Math.round((v + 1) * 127.5)]!++;
  const spot = (part: number) => {
    let left = values.length * part;
    let at = 0;
    while (at < 255 && (left -= counts[at]!) > 0) at++;
    return at / 127.5 - 1;
  };
  const [dark, light] = [spot(0.01), spot(0.99)];
  const stretch = 2 / Math.max(0.25, light - dark);
  return values.map((v) => Math.max(-1, Math.min(1, (v - dark) * stretch - 1)));
}

// --- 4 From guesses to text ---------------------------------------------------------------
/** `letters` starts with the sign for "nothing here", which also parts double letters. */
export function readLine(guesses: ArrayLike<number>, letters: string[]): { text: string; confidence: number } {
  const steps = guesses.length / letters.length;
  let [text, sum, last] = ['', 0, 0];
  for (let t = 0; t < steps; t++) {
    let best = 0;
    for (let i = 1; i < letters.length; i++) if (guesses[t * letters.length + i]! > guesses[t * letters.length + best]!) best = i;
    if (best && best !== last) {
      text += letters[best]!;
      sum += guesses[t * letters.length + best]!;
    }
    last = best;
  }
  return { text, confidence: text ? sum / [...text].length : 0 };
}

// --- 5 The whole photo --------------------------------------------------------------------
export interface ReadLine extends TextLine {
  text: string;
  confidence: number;
}

/** The two networks: numbers in, numbers out. */
export interface Networks {
  find: (input: Input) => Promise<ArrayLike<number>>;
  read: (input: Input) => Promise<ArrayLike<number>>;
  letters: string[];
}

/** Longest side of the copies on which print is looked for: large names first, then small print. */
export const LOOKS = [960, 2208] as const;
/**
 * The larger copy is looked at in pieces of this size. In one go it would take 600 MB, which
 * makes a phone close the page. The pieces overlap, so print on a seam is whole on one of them.
 */
const [PIECE, OVERLAP] = [1184, 192];

function piecesOf({ width, height }: Photo, scale: number): Part[] {
  const cuts = (size: number): [number, number][] => {
    const n = Math.max(1, Math.ceil((size * scale - OVERLAP) / (PIECE - OVERLAP)));
    const length = Math.min(size, Math.ceil((size + ((n - 1) * OVERLAP) / scale) / n));
    return Array.from({ length: n }, (_, i) => [n === 1 ? 0 : Math.round((i * (size - length)) / (n - 1)), length]);
  };
  return cuts(height).flatMap(([top, h]) => cuts(width).map(([left, w]) => ({ left, top, width: w, height: h })));
}

/** Short print that a seam runs through. The next piece has it whole. */
function onSeam(line: TextLine, part: Part, photo: Photo, scale: number): boolean {
  if (line.halfLength * 2 * scale > OVERLAP * 0.9) return false;
  const [x, y] = [Math.abs(Math.cos(line.angle)) * line.halfLength + Math.abs(Math.sin(line.angle)) * line.halfHeight, Math.abs(Math.sin(line.angle)) * line.halfLength + Math.abs(Math.cos(line.angle)) * line.halfHeight];
  return (part.left > 0 && line.x - x < part.left) || (part.top > 0 && line.y - y < part.top)
    || (part.left + part.width < photo.width && line.x + x > part.left + part.width) || (part.top + part.height < photo.height && line.y + y > part.top + part.height);
}

/** On a photo of a whole store there are hundreds of lines. The largest are worth the wait. */
const MOST_LINES = 70;

/** Read this well, a line needs no second try. */
const SURE = 0.8;

/** Two lines that were taken for one, each on its own. */
const halves = (line: TextLine): TextLine[] => [-0.5, 0.5].map((part) => ({
  ...line,
  x: line.x - Math.sin(line.angle) * line.halfHeight * part,
  y: line.y + Math.cos(line.angle) * line.halfHeight * part,
  halfHeight: line.halfHeight * 0.58,
}));

const sameLine = (a: TextLine, b: TextLine): boolean => Math.hypot(a.x - b.x, a.y - b.y) < b.halfHeight && Math.abs(a.halfLength - b.halfLength) < b.halfHeight;
/** The same print as a line that was read well on the copy before. */
const known = (line: TextLine, before: ReadLine[]): boolean => before.some((b) => b.confidence > SURE && sameLine(b, line));

/** Reads a photo. `onLines` gets everything read so far, after each copy. */
export async function readPhoto(photo: Photo, { find, read, letters }: Networks, onPart: (part: number) => void, onLines: (lines: ReadLine[]) => void): Promise<ReadLine[]> {
  const all: ReadLine[] = [];
  const once = async (line: TextLine, turned: boolean): Promise<ReadLine> => ({ ...line, ...readLine(await read(cutLine(photo, line, turned)), letters) });
  /** Bottles that lie down are read from both ends. */
  const best = async (line: TextLine): Promise<ReadLine> => {
    const first = await once(line, false);
    if (first.confidence > SURE) return first;
    const second = await once(line, true);
    return second.confidence > first.confidence ? second : first;
  };
  for (const [look, longest] of LOOKS.entries()) {
    const scale = Math.min(LARGER, longest / Math.max(photo.width, photo.height));
    const from = look / LOOKS.length;
    const parts = piecesOf(photo, scale);
    const lines: TextLine[] = [];
    for (const [i, part] of parts.entries()) {
      const copy = toInput(photo, part, scale);
      const found = findLines(await find(copy), copy.width, copy.height, part).map((line) => ({ ...line, x: line.x + part.left, y: line.y + part.top }));
      lines.push(...found.filter((line) => !onSeam(line, part, photo, scale) && !known(line, all) && !lines.some((l) => sameLine(l, line))));
      onPart(from + (0.4 * (i + 1)) / parts.length / LOOKS.length);
    }
    const largest = lines.sort((a, b) => b.halfHeight - a.halfHeight).slice(0, MOST_LINES);
    for (const [i, line] of largest.entries()) {
      const whole = await best(line);
      all.push(whole);
      if (whole.confidence < SURE && line.halfHeight > 7) {
        const two = [await best(halves(line)[0]!), await best(halves(line)[1]!)];
        all.push(...two.filter((l) => l.confidence > 0.6 && l.text.length > 2));
      }
      onPart(from + (0.4 + (0.6 * (i + 1)) / largest.length) / LOOKS.length);
    }
    onPart((look + 1) / LOOKS.length);
    onLines(all);
  }
  return all;
}
