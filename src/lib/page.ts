// ============================================================================
// FROM PHOTO TO PAGE
// Turns a photo of a menu into what a scanner would have given: even light, dark
// letters on white, and level lines. No library and no canvas, so it can be tested.
//
// Workflow:
//   1. flatten()     evens out the light and the contrast, also for gold on black
//   2. inkOf()       notes where the letters are, on a small copy; printArea() is the
//                    part of the photo worth a closer look
//   3. isSideways()  finds out whether the phone was held sideways
//   4. findShape()   measures how the lines tilt, fan out (a photo taken at an angle)
//                    and bend (a curled page)
//   5. redraw()      draws the page straight, in one go so that letters stay sharp
//   6. onlyPrint()   takes away grain, stains and the dots that lead to a price
// ============================================================================

/** One byte for each pixel: 0 is black, 255 is white. */
export interface Gray {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

// --- 1 Light ----------------------------------------------------------------
/** Side of the squares whose average brightness stands for the paper around a letter. */
const CELL = 48;
/** Contrast in a square that counts as print. Less is grain or a stain, and stays pale. */
const FAINTEST = 0.16;

/** Average step between neighboring pixels, as a part of the brightness, that means grain. */
export const GRAINY = 0.035;

/** Each pixel becomes the average of the nine around it. */
function smooth(gray: Float32Array, width: number, height: number): void {
  const pass = (step: number, lines: number, length: number, next: number) => {
    for (let line = 0; line < lines; line++) {
      let at = line * next;
      let before = gray[at]!;
      for (let k = 1; k < length - 1; k++) {
        at += step;
        const here = gray[at]!;
        gray[at] = (before + here + gray[at + step]!) / 3;
        before = here;
      }
    }
  };
  pass(1, height, width, width);
  pass(width, width, height, 1);
}

/** Shades up to this part of full print count as paper. Their edges would look like brackets. */
const PALE = 0.14;

/** Averages in a grid of squares, and what lies between their middles. */
class Grid {
  readonly across: number;
  readonly down: number;
  readonly cells: Float32Array;
  constructor(readonly width: number, readonly height: number) {
    this.across = Math.ceil(width / CELL);
    this.down = Math.ceil(height / CELL);
    this.cells = new Float32Array(this.across * this.down);
  }
  /** Calls `visit` for every pixel with the value at that spot, which changes gradually. */
  each(visit: (i: number, value: number) => void): void {
    const { across, down, cells, width, height } = this;
    for (let y = 0, i = 0; y < height; y++) {
      const v = Math.min(down - 1, Math.max(0, (y + 0.5) / CELL - 0.5));
      const [top, bottom, lower] = [Math.floor(v) * across, Math.min(down - 1, Math.floor(v) + 1) * across, v % 1];
      for (let x = 0; x < width; x++, i++) {
        const u = Math.min(across - 1, Math.max(0, (x + 0.5) / CELL - 0.5));
        const left = u | 0;
        const right = left + 1 < across ? left + 1 : left;
        const further = u - left;
        const above = cells[top + left]! * (1 - further) + cells[top + right]! * further;
        const below = cells[bottom + left]! * (1 - further) + cells[bottom + right]! * further;
        visit(i, above * (1 - lower) + below * lower);
      }
    }
  }
}

/**
 * Evens out the light. Each pixel is compared with the brightness around it, so a
 * shadow or a dim corner no longer matters, and light text on dark becomes dark text on
 * light. Then faint print, such as thin gold letters, is made as dark as bold print.
 *
 * The averages are worked out here and not by shrinking the picture on a canvas:
 * Safari skips pixels when it shrinks that far, which left the page blotchy.
 */
export function flatten(pixels: Uint8ClampedArray, width: number, height: number): Gray & { grain: number } {
  const gray = new Float32Array(width * height);
  const paper = new Grid(width, height);
  const count = new Uint32Array(paper.cells.length);
  for (let y = 0, i = 0; y < height; y++) {
    const row = Math.floor(y / CELL) * paper.across;
    for (let x = 0; x < width; x++, i++) {
      const bright = pixels[i * 4]! * 0.3 + pixels[i * 4 + 1]! * 0.59 + pixels[i * 4 + 2]! * 0.11;
      gray[i] = bright;
      const cell = row + ((x / CELL) | 0);
      paper.cells[cell]! += bright;
      count[cell]!++;
    }
  }
  for (let c = 0; c < count.length; c++) paper.cells[c]! /= count[c]!;

  // Dark print or light print? However dim the photo, letters cover less than the paper
  // does. So with dark print a few pixels lie far below a square's average, with light
  // print far above it. Squares with more contrast have more to say.
  const [spread2, spread3] = [new Float64Array(count.length), new Float64Array(count.length)];
  for (let y = 0, i = 0; y < height; y++) {
    const row = Math.floor(y / CELL) * paper.across;
    for (let x = 0; x < width; x++, i++) {
      const cell = row + ((x / CELL) | 0);
      const off = gray[i]! - paper.cells[cell]!;
      spread2[cell]! += off * off;
      spread3[cell]! += off * off * off;
    }
  }
  const lean = new Float32Array(count.length);
  let all = 0;
  for (let c = 0; c < count.length; c++) {
    const deviation = Math.sqrt(spread2[c]! / count[c]!);
    if (deviation > paper.cells[c]! * 0.05 + 1) all += lean[c] = Math.max(-3, Math.min(3, spread3[c]! / count[c]! / deviation ** 3)) * Math.min(1, (deviation / (paper.cells[c]! + 8)) * 3);
  }
  // A page can have a panel in the opposite colors. It takes clear signs all around a
  // square to treat it differently from the rest of the page.
  let light = new Uint8Array(count.length);
  for (let y = 0; y < paper.down; y++) {
    for (let x = 0; x < paper.across; x++) {
      let [sum, n] = [0, 0];
      for (let v = Math.max(0, y - 2); v <= Math.min(paper.down - 1, y + 2); v++) {
        for (let u = Math.max(0, x - 3); u <= Math.min(paper.across - 1, x + 3); u++) {
          const weight = 1 / (1 + (v - y) ** 2 * 2 + (u - x) ** 2 * 0.5);
          sum += lean[v * paper.across + u]! * weight;
          n += weight;
        }
      }
      light[y * paper.across + x] = (Math.abs(sum) > n * 0.25 ? sum : all) > 0 ? 1 : 0;
    }
  }

  // One square on its own is a mistake: it goes along with those around it.
  light = light.map((own, c) => {
    const [x, y] = [c % paper.across, Math.floor(c / paper.across)];
    let [yes, n] = [0, 0];
    for (let v = Math.max(0, y - 1); v <= Math.min(paper.down - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(paper.across - 1, x + 1); u++, n++) yes += light[v * paper.across + u]!;
    return yes * 2 > n + 1 ? 1 : yes * 2 < n - 1 ? 0 : own;
  });

  // A photo taken in the dark is grainy. Grain differs from pixel to pixel, print does not.
  const steps = new Float32Array(count.length);
  for (let y = 0, i = 0; y < height; y++) {
    const row = Math.floor(y / CELL) * paper.across;
    for (let x = 0; x < width - 1; x++, i++) steps[row + ((x / CELL) | 0)]! += Math.abs(gray[i]! - gray[i + 1]!);
    i++;
  }
  const grains = Array.from(steps, (sum, c) => sum / count[c]! / Math.max(8, paper.cells[c]!)).sort((a, b) => a - b);
  const grain = grains[grains.length >> 2]!; // nearly everywhere, so not only where the print is
  if (grain > GRAINY) smooth(gray, width, height);

  // How much darker than the paper each pixel is, from 0 to 1.
  const ink = new Float32Array(gray.length);
  const strongest = new Grid(width, height);
  const buckets = new Uint16Array(strongest.cells.length * 32);
  paper.each((i, page) => {
    const x = i % width;
    const cell = Math.floor((i - x) / width / CELL) * strongest.across + ((x / CELL) | 0);
    const [here, around] = light[cell] ? [255 - gray[i]!, 255 - page] : [gray[i]!, page];
    const depth = Math.max(0, 0.99 - here / Math.max(around, 1)); // a hundredth is only grain
    ink[i] = depth;
    buckets[cell * 32 + Math.min(31, (depth * 32) | 0)]!++;
  });
  // The darkest few pixels of a square are its letters.
  for (let c = 0; c < strongest.cells.length; c++) {
    let [left, b] = [count[c]! * 0.02, 31];
    for (; b > 0 && left > 0; b--) left -= buckets[c * 32 + b]!;
    strongest.cells[c] = (b + 1.5) / 32;
  }
  // A square without print takes after its neighbors, or its grain would turn black.
  const faintest = Math.min(0.42, Math.max(FAINTEST, grain * 4));
  const spread = strongest.cells.slice();
  for (let y = 0; y < strongest.down; y++) {
    for (let x = 0; x < strongest.across; x++) {
      let most = 0;
      for (let v = Math.max(0, y - 1); v <= Math.min(strongest.down - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(strongest.across - 1, x + 1); u++) most = Math.max(most, spread[v * strongest.across + u]!);
      strongest.cells[y * strongest.across + x] = Math.max(faintest, (spread[y * strongest.across + x]! + most) / 2);
    }
  }
  const data = new Uint8ClampedArray(gray.length);
  strongest.each((i, most) => { data[i] = 245 - Math.min(1, Math.max(0, ink[i]! / (most * 0.92) - PALE) / (1 - PALE)) * 235; });
  return { data, width, height, grain };
}

// --- 2 Where the letters are ------------------------------------------------
/** Points measured from the middle of the page, on a copy this many times smaller. */
export interface Ink {
  x: Float32Array;
  y: Float32Array;
  width: number;
  height: number;
  scale: number;
  /** Spots of the small copy that belong to a frame or to the edge of the page. */
  frames: number[];
}
/** Longest side of the small copy: lines of text are still apart, and it takes no time. */
const SMALL = 900;
/** On that copy, a letter or a word is smaller than this. Table edges and wood grain are not. */
const LONGEST = 130;
const THICKEST = 40;
/** Longer than this both ways and mostly empty inside: a frame around the text, or the page's own edge. */
const FRAME = 200;

/** A connected dark shape: a letter, a joined word, a speck or a frame. */
interface Mark {
  left: number;
  top: number;
  wide: number;
  tall: number;
  /** Its spots, as places on the small copy. Only good until the next shape comes. */
  spots: Int32Array;
}

/** Calls `visit` with every dark shape on a copy that is `scale` times smaller. */
function eachShape({ data, width, height }: Gray, scale: number, visit: (shape: Mark) => void): { w: number; h: number } {
  const [w, h] = [Math.floor(width / scale), Math.floor(height / scale)];
  const reach = Math.ceil(scale);
  const print = new Uint8Array(w * h);
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      const [px, py] = [Math.floor(x * scale), Math.floor(y * scale)];
      let darkest = 255;
      for (let v = 0; v < reach; v++) for (let u = 0; u < reach; u++) darkest = Math.min(darkest, data[Math.min(height - 1, py + v) * width + Math.min(width - 1, px + u)]!);
      print[i] = darkest < 120 ? 1 : 0;
    }
  }
  const spots = new Int32Array(w * h);
  for (let start = 0; start < print.length; start++) {
    if (!print[start]) continue;
    print[start] = 0;
    spots[0] = start;
    let [n, left, right, top, bottom] = [1, w, 0, h, 0];
    for (let k = 0; k < n; k++) {
      const at = spots[k]!;
      const x = at % w;
      const y = (at - x) / w;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
      for (let v = Math.max(0, y - 1); v <= Math.min(h - 1, y + 1); v++) {
        for (let u = Math.max(0, x - 1); u <= Math.min(w - 1, x + 1); u++) {
          const next = v * w + u;
          if (!print[next]) continue;
          print[next] = 0;
          spots[n++] = next;
        }
      }
    }
    visit({ left, top, wide: right - left + 1, tall: bottom - top + 1, spots: spots.subarray(0, n) });
  }
  return { w, h };
}

export function inkOf(page: Gray): Ink {
  const scale = Math.max(1, Math.max(page.width, page.height) / SMALL);
  const [w, h] = [Math.floor(page.width / scale), Math.floor(page.height / scale)];
  const [xs, ys, frames]: [number[], number[], number[]] = [[], [], []];
  eachShape(page, scale, ({ wide, tall, spots }) => {
    if (((wide > FRAME && tall > 60) || tall > FRAME) && spots.length < wide * tall * 0.25) for (const spot of spots) frames.push(spot);
    if (spots.length < 3 || Math.max(wide, tall) > LONGEST || Math.min(wide, tall) > THICKEST) return;
    for (const spot of spots) {
      const x = spot % w;
      xs.push(x - w / 2);
      ys.push((spot - x) / w - h / 2);
    }
  });
  return { x: Float32Array.from(xs), y: Float32Array.from(ys), width: w, height: h, scale, frames };
}

/** Frames and page edges are read as "|" and "i" by the engine, so they go. */
function erase({ data, width, height }: Gray, { frames, width: w, scale }: Ink): void {
  for (const at of frames) {
    const [x, y] = [at % w, Math.floor(at / w)];
    for (let v = Math.max(0, Math.floor((y - 1) * scale)); v < Math.min(height, (y + 2) * scale); v++) data.fill(245, v * width + Math.max(0, Math.floor((x - 1) * scale)), v * width + Math.min(width, Math.ceil((x + 2) * scale)));
  }
}

/** Where the print is, as parts of the width and height, with room around it. */
export function printArea({ x, y, width, height }: Ink): { left: number; top: number; width: number; height: number } | null {
  if (x.length < 300) return null;
  // The outermost hundredth may be specks on the table.
  const ends = (list: Float32Array, size: number): [number, number] => {
    const sorted = list.slice().sort();
    const [low, high] = [sorted[Math.floor(sorted.length * 0.01)]!, sorted[Math.floor(sorted.length * 0.99)]!];
    const room = 14 + (high - low) * 0.07;
    return [Math.max(0, (low - room) / size + 0.5), Math.min(1, (high + room) / size + 0.5)];
  };
  const [[left, right], [top, bottom]] = [ends(x, width), ends(y, height)];
  return { left, top, width: right - left, height: bottom - top };
}

/**
 * How clearly the points fall into separate lines when looked at along a slope. Lines of
 * text seen exactly along their direction give sharp steps between print and paper.
 */
function sharpness(across: Float32Array, along: Float32Array, chosen: ArrayLike<number>, slope: number, rows: Float32Array): number {
  rows.fill(0);
  const half = rows.length / 2;
  for (let k = 0; k < chosen.length; k++) {
    const i = chosen[k]!;
    const at = along[i]! - across[i]! * slope + half;
    const row = Math.floor(at);
    if (row < 0 || row >= rows.length - 1) continue;
    rows[row]! += 1 - (at - row);
    rows[row + 1]! += at - row;
  }
  let sum = 0;
  for (let r = 1; r < rows.length; r++) sum += (rows[r]! - rows[r - 1]!) ** 2;
  return sum / Math.max(1, chosen.length);
}
/** The slope with the sharpest lines, how sharp they are, and how much sharper than elsewhere. */
function bestSlope(across: Float32Array, along: Float32Array, chosen: ArrayLike<number>, size: number, middle: number, reach: number): { slope: number; peak: number; clear: number } {
  const rows = new Float32Array(Math.ceil(size));
  let [slope, peak, sum, n] = [middle, 0, 0, 0];
  const look = (s: number) => {
    const value = sharpness(across, along, chosen, s, rows);
    if (value > peak) [slope, peak] = [s, value];
    return value;
  };
  for (let s = middle - reach; s <= middle + reach + 1e-6; s += 0.012) {
    sum += look(s);
    n++;
  }
  for (const step of [0.006, 0.003, 0.0015]) {
    const around = slope;
    look(around - step);
    look(around + step);
  }
  return { slope, peak, clear: peak / Math.max(1e-6, sum / n) };
}

/** Every so many points, so that a page full of print takes no longer than a short menu. */
const some = (n: number, most: number): number[] => Array.from({ length: Math.min(n, most) }, (_, k) => Math.floor((k * n) / Math.min(n, most)));

// --- 3 Which way up ---------------------------------------------------------
/** Steepest tilt that is looked for, about 17 degrees. */
const TILT = 0.3;

/** The points in one part of the page, measured from its middle. */
function partOf(x: Float32Array, y: Float32Array, cx: number, cy: number, w: number, h: number): { a: Float32Array; b: Float32Array; chosen: number[] } | null {
  const inside: number[] = [];
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]! - cx) < w / 2 && Math.abs(y[i]! - cy) < h / 2) inside.push(i);
  if (inside.length < 220) return null;
  const [a, b] = [new Float32Array(inside.length), new Float32Array(inside.length)];
  inside.forEach((i, k) => { a[k] = x[i]! - cx; b[k] = y[i]! - cy; });
  return { a, b, chosen: some(a.length, 4000) };
}

/** Each part of the page has a say, because lines that fan out look blurred as a whole. */
export function isSideways({ x, y, width, height }: Ink): boolean {
  const side = Math.min(width, height) / 2.5;
  let [level, upright] = [0, 0];
  for (let cy = side / 2; cy <= height - side / 2 + 1; cy += side * 0.75) {
    for (let cx = side / 2; cx <= width - side / 2 + 1; cx += side * 0.75) {
      const part = partOf(x, y, cx - width / 2, cy - height / 2, side, side);
      if (!part) continue;
      const [lines, columns] = [bestSlope(part.a, part.b, part.chosen, side * 1.6, 0, TILT).clear, bestSlope(part.b, part.a, part.chosen, side * 1.6, 0, TILT).clear];
      if (lines > columns) level += lines - columns;
      else upright += columns - lines;
    }
  }
  return upright > level * 1.5;
}

// --- 4 Tilt, angle and curl -------------------------------------------------
/** Lines run with slope a + bx + cy + dxy after the whole page is turned by `turn`. */
export interface Shape {
  turn: number;
  bend: [number, number, number, number];
}
const LEVEL: Shape = { turn: 0, bend: [0, 0, 0, 0] };

/** Fits four numbers to the slopes measured in different places, by weighted least squares. */
function fit(places: { x: number; y: number; slope: number; weight: number }[]): [number, number, number, number] {
  // A pull toward zero keeps a few places from inventing a wild curve.
  const m = [[1e-6, 0, 0, 0, 0], [0, 0.6, 0, 0, 0], [0, 0, 0.6, 0, 0], [0, 0, 0, 2.5, 0]];
  for (const { x, y, slope, weight } of places) {
    const row = [1, x, y, x * y];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) m[r]![c]! += weight * row[r]! * row[c]!;
      m[r]![4]! += weight * row[r]! * slope;
    }
  }
  for (let p = 0; p < 4; p++) {
    for (let r = 0; r < 4; r++) {
      if (r === p) continue;
      const by = m[r]![p]! / m[p]![p]!;
      for (let c = p; c < 5; c++) m[r]![c]! -= by * m[p]![c]!;
    }
  }
  return [0, 1, 2, 3].map((r) => m[r]![4]! / m[r]![r]!) as [number, number, number, number];
}

export function findShape({ x, y, width, height }: Ink): Shape {
  if (x.length < 300) return LEVEL;
  const size = Math.hypot(width, height);
  const whole = bestSlope(x, y, some(x.length, 30_000), size, 0, TILT);
  const turn = whole.clear > 1.12 ? Math.atan(whole.slope) : 0;

  // Turned level, each part of the page is looked at on its own.
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [u, v] = [new Float32Array(x.length), new Float32Array(x.length)];
  for (let i = 0; i < x.length; i++) {
    u[i] = x[i]! * cos + y[i]! * sin;
    v[i] = y[i]! * cos - x[i]! * sin;
  }
  const places: { x: number; y: number; slope: number; weight: number }[] = [];
  const [COLUMNS, ROWS] = [4, 6];
  const [w, h] = [width / COLUMNS, height / ROWS];
  for (let row = 0; row < ROWS * 2 - 1; row++) {
    for (let column = 0; column < COLUMNS * 2 - 1; column++) {
      const [cx, cy] = [(column + 1) * w * 0.5 - width / 2, (row + 1) * h * 0.5 - height / 2];
      const part = partOf(u, v, cx, cy, w, h);
      if (!part) continue;
      const found = bestSlope(part.a, part.b, part.chosen, h * 1.7, 0, 0.2);
      if (found.clear > 1.25) places.push({ x: cx / width * 2, y: cy / height * 2, slope: found.slope, weight: Math.min(3, found.clear - 1) });
    }
  }
  if (places.length < 5) return { turn, bend: LEVEL.bend };
  let bend = fit(places);
  // Pictures and borders have slopes of their own. What does not agree is left out.
  for (const allowed of [0.05, 0.03]) {
    const agreeing = places.filter((p) => Math.abs(bend[0] + bend[1] * p.x + bend[2] * p.y + bend[3] * p.x * p.y - p.slope) < allowed);
    if (agreeing.length < Math.max(5, places.length * 0.5)) return { turn, bend: LEVEL.bend };
    bend = fit(agreeing);
  }
  return { turn, bend };
}

// --- 5 Drawing it straight --------------------------------------------------
export function redraw({ data, width, height }: Gray, { turn, bend: [a, b, c, d] }: Shape): Gray {
  const steep = Math.abs(turn) + Math.abs(a) + Math.abs(b) + Math.abs(c) + Math.abs(d);
  if (steep < 0.006) return { data, width, height };
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [w, h] = [Math.ceil(width * Math.abs(cos) + height * Math.abs(sin)), Math.ceil(height * Math.abs(cos) + width * Math.abs(sin))];
  const out = new Uint8ClampedArray(w * h);
  const half = width / 2;
  for (let y = 0, i = 0; y < h; y++) {
    const v0 = y - h / 2;
    const ny = (v0 / height) * 2;
    for (let x = 0; x < w; x++, i++) {
      const u = x - w / 2;
      // Follow the line from the middle of the page to here. x is counted in half widths.
      const nx = u / half;
      const v = v0 + half * ((a + c * ny) * nx + ((b + d * ny) * nx * nx) / 2);
      const sx = u * cos - v * sin + half;
      const sy = v * cos + u * sin + height / 2;
      const [px, py] = [Math.floor(sx), Math.floor(sy)];
      if (px < 0 || py < 0 || px >= width - 1 || py >= height - 1) {
        out[i] = 245;
        continue;
      }
      const [fx, fy, p] = [sx - px, sy - py, py * width + px];
      out[i] = (data[p]! * (1 - fx) + data[p + 1]! * fx) * (1 - fy) + (data[p + width]! * (1 - fx) + data[p + width + 1]! * fx) * fy;
    }
  }
  return { data: out, width: w, height: h };
}

/** A quarter turn to the right, or a half turn. */
export function rotate({ data, width, height }: Gray, by: 90 | 180): Gray {
  const out = new Uint8ClampedArray(data.length);
  if (by === 180) {
    for (let i = 0; i < data.length; i++) out[data.length - 1 - i] = data[i]!;
    return { data: out, width, height };
  }
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) out[x * height + (height - 1 - y)] = data[y * width + x]!;
  return { data: out, width: height, height: width };
}

// --- 6 Only the print -------------------------------------------------------
/** Longest side of the copy on which single letters and dots are told apart. */
const FINE = 1800;
/** So many dots in a row lead to a price. Three are only "...". */
const DOTS = 6;

/**
 * Also measures the letters. Takes away what would be read as stray ones: everything that is not close to
 * something the size of a letter, and the rows of dots between a name and its price.
 */
export function onlyPrint(page: Gray): Gray & { letter: number } {
  const scale = Math.max(1, Math.max(page.width, page.height) / FINE);
  type Found = Omit<Mark, 'spots'> & { full: number };
  const [letters, dots]: [Found[], Found[]] = [[], []];
  // The usual height of a letter. Specks count for less than letters, or grain would decide
  // it, but large shapes do not count for more: they are the table, and there are few.
  const heights = new Float64Array(100);
  const { w, h } = eachShape(page, scale, ({ left, top, wide, tall, spots }) => {
    if (tall > 5 && tall < heights.length && wide < tall * 12) heights[tall]! += Math.min(60, spots.length);
    if (spots.length > 1) (tall > 5 ? letters : dots).push({ left, top, wide, tall, full: spots.length / (wide * tall) });
  });
  let [half, letter] = [heights.reduce((sum, n) => sum + n, 0) / 2, 0];
  while (half > 0) half -= heights[letter++]!;
  letter = Math.round(letter * 1.3); // from a small letter to a capital
  if (letters.length < 30 || letter < 7) return { ...page, letter: letter * scale };

  // Mark the surroundings of everything as tall as a small letter.
  const near = new Uint8Array(w * h);
  const [beside, above] = [Math.round(letter * 0.9), Math.round(letter * 0.45)];
  for (const { left, top, wide, tall, full } of letters) {
    // A large dark area may be a panel that the engine can still make sense of.
    const panel = full > 0.4 && Math.min(wide, tall) > letter * 5;
    if (!panel && (tall < letter * 0.36 || tall > letter * 7 || (tall > letter * 2.6 && wide < tall * 0.12))) continue;
    for (let y = Math.max(0, top - above); y < Math.min(h, top + tall + above); y++) near.fill(1, y * w + Math.max(0, left - beside), y * w + Math.min(w, left + wide + beside));
  }
  // Small round dots in a row, evenly apart and with gaps between them, are a leader.
  // Letters like "mnm" are as even, but stand closer together.
  const small = [...dots, ...letters].filter((d) => d.tall < letter * 0.36 && d.wide < letter * 0.36 && d.wide <= d.tall * 2 + 1 && d.tall <= d.wide * 2 + 1).sort((a, b) => a.left - b.left);
  const rows = new Map<number, typeof small>();
  for (const dot of small) {
    const row = Math.round((dot.top + dot.tall / 2) / 2);
    const at = [row, row - 1, row + 1].find((r) => rows.has(r) && dot.left - rows.get(r)!.at(-1)!.left < letter * 1.6);
    if (at === undefined) rows.set(row, [dot]);
    else rows.get(at)!.push(dot);
    const last = rows.get(at ?? row)!.slice(-DOTS);
    if (last.length < DOTS) continue;
    const steps = last.slice(1).map((d, i) => d.left - last[i]!.left);
    const widest = Math.max(...last.map((d) => d.wide));
    if (Math.max(...steps) - Math.min(...steps) > Math.max(2, letter * 0.2) || Math.min(...steps) < widest * 1.5) continue;
    for (const { left, top, wide, tall } of last) for (let y = Math.max(0, top - 1); y <= Math.min(h - 1, top + tall); y++) near.fill(0, y * w + Math.max(0, left - 1), y * w + Math.min(w, left + wide + 1));
  }

  const data = page.data.slice();
  for (let y = 0, i = 0; y < page.height; y++) {
    const row = Math.min(h - 1, Math.floor(y / scale)) * w;
    for (let x = 0; x < page.width; x++, i++) if (!near[row + Math.min(w - 1, (x / scale) | 0)]) data[i] = 245;
  }
  return { ...page, data, letter: letter * scale };
}

/** Draws the page level. `sideways` is left to the page itself unless it was wrong before. */
export function straighten(page: Gray, sideways?: boolean): { page: Gray & { letter: number }; sideways: boolean } {
  let ink = inkOf(page);
  const turned = sideways ?? isSideways(ink);
  const level = turned ? rotate(page, 90) : page;
  if (turned) ink = inkOf(level);
  erase(level, ink);
  return { page: onlyPrint(redraw(level, findShape(ink))), sideways: turned };
}
