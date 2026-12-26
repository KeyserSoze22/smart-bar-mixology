// ============================================================================
// READABLE TEXT ON EVERY DRINK COLOUR
// Panels are tinted with the drink's own colour, so contrast depends on the
// recipe. This repeats the stylesheet's mixing for all of them, in both themes.
// WCAG AA asks for 4.5 to 1.
// ============================================================================
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { RECIPES } from '../../src/data/recipes';

const css = readFileSync('src/styles/app.css', 'utf8');
const light = /:root \{([\s\S]*?)\n\}/.exec(css)![1]!;
const dark = /:root\[data-theme='dark'\] \{([\s\S]*?)\n\}/.exec(css)![1]!;
const token = (block: string, name: string): string => new RegExp(`--${name}: ([^;]+);`).exec(block)![1]!;

const rgb = (hex: string): number[] => {
  const full = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex;
  return [1, 3, 5].map((i) => parseInt(full.slice(i, i + 2), 16));
};
const luminance = (c: number[]): number => {
  const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: number[], b: number[]): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

it.each([['light', light], ['dark', dark]])('keeps text readable on every drink, %s theme', (_, block) => {
  const surface = rgb(token(block, 'surface'));
  const strongest = (parseFloat(token(block, 'tint')) + 12) / 100; // the "drink of the day" panel
  const poor = RECIPES.flatMap((r) => {
    const drink = rgb(r.colors[Math.floor(r.colors.length / 2)]!);
    const panel = surface.map((v, i) => drink[i]! * strongest + v * (1 - strongest));
    const worst = Math.min(contrast(rgb(token(block, 'ink-tinted')), panel), contrast(rgb(token(block, 'ink')), panel));
    return worst < 4.5 ? [`${r.id} ${worst.toFixed(2)}`] : [];
  });
  expect(poor).toEqual([]);
});
