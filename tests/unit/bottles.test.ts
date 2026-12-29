// ============================================================================
// BOTTLES FROM A PHOTO: words on labels become ingredients
// The names come from src/data/menuWords.ts, so none has to be written here.
// ============================================================================
import { describe, expect, it } from 'vitest';
import { EITHER, LABELS, PRODUCTS } from '../../src/data/menuWords';
import { CLEAR, findBottles, fit, surer, type LabelWord } from '../../src/lib/bottles';
import { cutLine, findLines, readLine, readPhoto, STRIP, type Photo } from '../../src/lib/photoText';

/** A label: each line of words below the one before, `at` bottles from the left. */
const label = (lines: string[], at = 0, confidence = 90): LabelWord[] =>
  lines.flatMap((line, row) => line.split(' ').map((text, i) => ({ text, confidence, x0: at * 0.3 + i * 0.06, x1: at * 0.3 + i * 0.06 + 0.055, y0: row * 0.03, y1: row * 0.03 + 0.02 })));
const ids = (words: LabelWord[]) => findBottles(words).map((b) => b.id);

describe('labels', () => {
  it('reads the kind when that is all there is', () => {
    expect(ids(label(['LONDON', 'DRY GIN']))).toEqual(['gin']);
    expect(ids(label(['COFFEE', 'LIQUEUR']))).toEqual(['coffee-liqueur']);
    expect(ids([...label(['SWEET', 'VERMOUTH']), ...label(['ORANGE BITTERS'], 1)]).sort()).toEqual(['orange-bitters', 'sweet-vermouth']);
  });

  it('knows every maker in the list', () => {
    const wrong: string[] = [];
    for (const words of [PRODUCTS, LABELS]) for (const [id, names] of Object.entries(words)) for (const name of names.split('|')) {
      const [best] = findBottles(label(name.toUpperCase().split(' ')));
      if (best?.id !== id) wrong.push(`${name}: ${best?.id}`);
    }
    // A few names are too short to trust, or belong to two bottles.
    expect(wrong.length, wrong.join(', ')).toBeLessThan(8);
  });

  it('forgives a wrong letter and an end that curves away, but is less sure', () => {
    expect(fit('vermoutn', 'vermouth')).toBeGreaterThan(0.8);
    expect(fit('ermouth', 'vermouth')).toBeGreaterThan(0.7);
    expect(fit('mouth', 'vermouth')).toBeGreaterThan(0.7);
    expect(fit('mout', 'vermouth')).toBe(0);
    expect(fit('gin', 'rum')).toBe(0);
  });

  it('lets the more exact word on one label win', () => {
    const maker = PRODUCTS.tequila!.split('|')[0]!;
    expect(ids(label([maker, 'TEQUILA']))).toEqual(['tequila']);
    expect(ids(label([maker, 'REPOSADO', 'TEQUILA']))).toEqual(['reposado']);
    // On two bottles they are two finds.
    expect(ids([...label([maker]), ...label(['REPOSADO'], 2)]).sort()).toEqual(['reposado', 'tequila']);
  });

  it('does not let one bottle overrule the next', () => {
    expect(ids([...label(['LONDON', 'DRY GIN']), ...label(['COFFEE', 'LIQUEUR'], 1), ...label(['SWEET', 'VERMOUTH'], 2)]).sort()).toEqual(['coffee-liqueur', 'gin', 'sweet-vermouth']);
  });

  it('asks when a maker sells reds and whites, and makes nothing of words on every label', () => {
    const [wine] = findBottles(label([EITHER.split('|')[0]!.toUpperCase()]));
    expect(wine!.id).toBe('red-wine');
    expect(wine!.score).toBeLessThan(CLEAR);
    expect(ids(label(['SMALL BATCH', 'SINGLE BARREL', 'SPECIAL RESERVE', 'IMPORTED']))).toEqual([]);
  });

  it('is surer when several readings agree, and makes nothing of noise', () => {
    const weak = label(['AMARETTO'], 0, 20);
    expect(findBottles([...weak, ...weak, ...weak])[0]!.score).toBeGreaterThan(findBottles(weak)[0]!.score);
    expect(surer(0.6, 0.6)).toBeGreaterThan(0.7); // the same bottle on two photos
    expect(surer(0.8, 0)).toBe(0.8);
    expect(findBottles(label(['rnil', 'eel ooze', 'IIIl', 'gim', 'tme', '70cl', 'land page fame'], 0, 40))).toEqual([]);
    expect(findBottles(label(['GIN'], 0, 95)).every((b) => b.score < CLEAR)).toBe(true); // three letters are never sure
  });
});

describe('finding print', () => {
  /** A map on which one bar of print runs through (cx, cy), turned by `angle` and bent. */
  const bar = (w: number, h: number, cx: number, cy: number, half: number, angle: number, bend = 0) => Float32Array.from({ length: w * h }, (_, i) => {
    const [x, y] = [(i % w) + 0.5 - cx, Math.floor(i / w) + 0.5 - cy];
    const [along, across] = [x * Math.cos(angle) + y * Math.sin(angle), y * Math.cos(angle) - x * Math.sin(angle)];
    const middle = bend * (0.5 - (along / half) ** 2);
    return Math.abs(along) <= half && Math.abs(across - middle) <= 5 ? 0.9 : 0;
  });
  const size = { width: 400, height: 300 };

  it('finds a line with its place and direction, also when the bottle lies down', () => {
    for (const angle of [0, 0.3, -0.9, 1.2]) {
      const lines = findLines(bar(200, 150, 100, 75, 50, angle), 200, 150, size);
      expect(lines).toHaveLength(1);
      expect(lines[0]!.x).toBeCloseTo(200, -1);
      expect(lines[0]!.y).toBeCloseTo(150, -1);
      expect(Math.abs(Math.sin(lines[0]!.angle - angle))).toBeLessThan(0.06);
      expect(lines[0]!.halfLength).toBeGreaterThan(100);
    }
    expect(findLines(new Float32Array(200 * 150), 200, 150, size)).toEqual([]);
  });

  it('follows the curve of a label', () => {
    expect(Math.abs(findLines(bar(200, 150, 100, 75, 60, 0), 200, 150, size)[0]!.bend)).toBeLessThan(2);
    const [curved] = findLines(bar(200, 150, 100, 75, 60, 0, 12), 200, 150, size);
    expect(curved!.bend).toBeGreaterThan(14);
    expect(curved!.bend).toBeLessThan(32);
  });

  it('draws a line level, and from its other end when asked', () => {
    const photo: Photo = { data: new Uint8ClampedArray(200 * 100 * 4).fill(255), width: 200, height: 100 };
    for (let y = 40; y < 60; y++) for (let x = 40; x < 60; x++) photo.data.fill(0, (y * 200 + x) * 4, (y * 200 + x) * 4 + 3); // dark on the left
    const line = { x: 100, y: 50, angle: 0, halfLength: 60, halfHeight: 10, bend: 0, score: 1 };
    const dark = (turned: boolean) => { const { data, width, height } = cutLine(photo, line, turned); expect(height).toBe(STRIP); const row = width * (STRIP / 2); return data[row + 8]! < data[row + width - 8]!; };
    expect(dark(false)).toBe(true);
    expect(dark(true)).toBe(false);
  });

  it('turns guesses into letters, and keeps double ones', () => {
    const letters = ['', 'g', 'i', 'n'];
    const say = (...order: number[]) => order.flatMap((n) => letters.map((_, i) => (i === n ? 0.9 : 0.03)));
    expect(readLine(say(1, 1, 0, 2, 3, 0, 3), letters).text).toBe('ginn');
    expect(readLine(say(1, 2, 3), letters).confidence).toBeCloseTo(0.9);
    expect(readLine(say(0, 0), letters)).toEqual({ text: '', confidence: 0 });
  });

  it('tries a doubtful line from both ends and as two lines, and a clear one once', async () => {
    const photo: Photo = { data: new Uint8ClampedArray(700 * 500 * 4).fill(200), width: 700, height: 500 };
    const letters = ['', 'a', 'b', 'c'];
    const run = async (sure: number) => {
      let reads = 0;
      const steps: number[] = [];
      await readPhoto(photo, { letters, find: async ({ width, height }) => bar(width, height, width / 2, height / 2, 90, 0), read: async () => { reads++; return [1, 2, 3].flatMap((n) => letters.map((_, i) => (i === n ? sure : 0))); } }, (part) => steps.push(part), () => {});
      expect(steps.at(-1)).toBe(1);
      expect([...steps].sort((a, b) => a - b)).toEqual(steps);
      return reads;
    };
    expect(await run(0.99)).toBeLessThanOrEqual(2);
    expect(await run(0.5)).toBeGreaterThanOrEqual(6);
  });
});
