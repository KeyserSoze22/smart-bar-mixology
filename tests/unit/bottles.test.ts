// ============================================================================
// BOTTLES FROM A PHOTO: words on labels become ingredients
// The names come from src/data/menuWords.ts, so none has to be written here.
// ============================================================================
import { describe, expect, it } from 'vitest';
import { LABELS, PRODUCTS } from '../../src/data/menuWords';
import { CLEAR, findBottles, fit, type LabelWord } from '../../src/lib/bottles';
import { labelLines } from '../../src/lib/labels';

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

  it('is surer when several readings agree, and makes nothing of noise', () => {
    const weak = label(['AMARETTO'], 0, 20);
    expect(findBottles([...weak, ...weak, ...weak])[0]!.score).toBeGreaterThan(findBottles(weak)[0]!.score);
    expect(findBottles(label(['rnil', 'eel ooze', 'IIIl', 'gim', 'tme', '70cl', 'land page fame'], 0, 40))).toEqual([]);
    expect(findBottles(label(['GIN'], 0, 95)).every((b) => b.score < CLEAR)).toBe(true); // three letters are never sure
  });
});

describe('finding print', () => {
  it('cuts out a tilted row of letters and leaves out glass and shelves', () => {
    const [width, height] = [400, 200];
    const data = new Uint8ClampedArray(width * height).fill(210);
    const box = (x: number, y: number, w: number, h: number) => { for (let v = y; v < y + h; v++) for (let u = x; u < x + w; u++) data[v * width + u] = 30; };
    for (let i = 0; i < 8; i++) { box(80 + i * 24, 80 + i * 3, 5, 26); box(80 + i * 24, 80 + i * 3, 15, 5); } // eight letters like "Γ", going down
    box(0, 180, 400, 4); // the shelf
    const lines = labelLines({ data, width, height }, false);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.x0).toBe(80);
    expect(lines[0]!.picture.height).toBeLessThan(70);
    expect(labelLines({ data: data.map((v) => 255 - v), width, height }, true)).toHaveLength(1);
  });
});
