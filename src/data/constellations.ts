// ============================================================================
// CONSTELLATIONS
// One picture in "Your sky" for each style of drink, drawn as the glass or cup it
// is usually served in. Each picture is a few strokes in a 100 by 100 box.
//
// Workflow: the strokes are treated as one long line. Stars sit evenly along it,
// and each recipe tried lights the next one, so the picture draws itself.
// ============================================================================
import type { Style } from './types';

export type Point = readonly [x: number, y: number];
type Stroke = readonly Point[];

const STEM: Stroke[] = [[[50, 60], [50, 88]], [[32, 93], [50, 88], [68, 93]]];

export const CONSTELLATIONS: Record<Style, readonly Stroke[]> = {
  sour: [[[88, 18], [12, 18], [16, 36], [28, 50], [50, 60], [72, 50], [84, 36], [88, 18]], ...STEM],
  margarita: [[[92, 16], [8, 16], [16, 32], [36, 40], [50, 60], [64, 40], [84, 32], [92, 16]], ...STEM],
  stirred: [[[90, 16], [10, 16], [50, 60], [90, 16]], ...STEM],
  highball: [[[72, 14], [28, 14], [34, 92], [66, 92], [72, 14]], [[46, 70], [62, 2], [74, 4]]],
  tropical: [[[70, 8], [30, 8], [32, 26], [42, 42], [36, 58], [42, 72], [58, 72], [64, 58], [58, 42], [68, 26], [70, 8]], [[50, 72], [50, 88]], STEM[1]!],
  sparkling: [[[62, 5], [38, 5], [36, 34], [42, 54], [50, 60], [58, 54], [64, 34], [62, 5]], ...STEM],
  creamy: [[[68, 12], [32, 12], [25, 34], [32, 52], [50, 60], [68, 52], [75, 34], [68, 12]], ...STEM],
  minted: [[[76, 30], [24, 30], [32, 92], [68, 92], [76, 30]], [[56, 30], [44, 16], [56, 4], [64, 18], [56, 30]]],
  savory: [[[78, 34], [22, 34], [28, 92], [72, 92], [78, 34]], [[60, 34], [76, 6]]],
  hot: [[[70, 28], [22, 28], [26, 90], [66, 90], [70, 28]], [[70, 40], [90, 44], [87, 66], [67, 72]]],
};

// --- Measuring along the strokes --------------------------------------------
const gap = ([ax, ay]: Point, [bx, by]: Point): number => Math.hypot(bx - ax, by - ay);
const between = ([ax, ay]: Point, [bx, by]: Point, share: number): Point => [ax + (bx - ax) * share, ay + (by - ay) * share];
const lengthOf = (strokes: readonly Stroke[]): number => strokes.reduce((sum, s) => sum + s.slice(1).reduce((n, p, i) => n + gap(s[i]!, p), 0), 0);

/** `count` stars, evenly spaced from one end of the picture to the other. */
export function starsAlong(strokes: readonly Stroke[], count: number): Point[] {
  const total = lengthOf(strokes);
  return Array.from({ length: count }, (_, i) => {
    let left = count === 1 ? 0 : (total * i) / (count - 1);
    for (const stroke of strokes) {
      for (const [n, end] of stroke.slice(1).entries()) {
        const start = stroke[n]!;
        const size = gap(start, end);
        // The tiny margin keeps rounding from pushing the last star off the end.
        if (left <= size + 1e-6) return between(start, end, Math.min(1, left / size));
        left -= size;
      }
    }
    return strokes.at(-1)!.at(-1)!;
  });
}

/** The first part of the picture as an SVG path: `share` 0 draws nothing, 1 all of it. */
export function pathUpTo(strokes: readonly Stroke[], share: number): string {
  let left = lengthOf(strokes) * share;
  const spot = ([x, y]: Point) => `${+x.toFixed(2)} ${+y.toFixed(2)}`;
  let path = '';
  for (const stroke of strokes) {
    if (left <= 1e-6) break;
    path += `M${spot(stroke[0]!)}`;
    for (const [n, end] of stroke.slice(1).entries()) {
      const start = stroke[n]!;
      const size = gap(start, end);
      path += `L${spot(left >= size ? end : between(start, end, left / size))}`;
      left -= size;
      if (left <= 1e-6) break;
    }
  }
  return path;
}
