// ============================================================================
// READABLE TEXT ON EVERY DRINK COLOUR
// Panels are lit or tinted with the drink's own color, so contrast depends on the
// recipe. This repeats the stylesheet's mixing for all of them, in both themes.
// WCAG AA asks for 4.5 to 1.
// ============================================================================
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { RECIPES } from '../../src/data/recipes';
import { glow, luminance, parseHex, type Rgb } from '../../src/lib/color';
import { EMPTY } from '../../src/state/saved';

const css = readFileSync('src/styles/app.css', 'utf8');
const dark = /:root \{([\s\S]*?)\n\}/.exec(css)![1]!;
const light = /:root\[data-theme='light'\] \{([\s\S]*?)\n\}/.exec(css)![1]!;
const auto = /:root\[data-theme='auto'\] \{([\s\S]*?)\n {2}\}/.exec(css)![1]!;
/** A theme names only the colors it changes. The first one found counts, so they go before the dark ones. */
const theme = (name: string) => {
  const sheet = readFileSync(`src/looks/${name}.css`, 'utf8');
  return { sheet, block: `${new RegExp(`:where\\(\\[data-look='${name}'\\]\\) \\{([\\s\\S]*?)\\n\\}`).exec(sheet)![1]!}\n${dark}` };
};
const pixel = theme('pixel');
const noir = theme('noir');
const token = (block: string, name: string): string => new RegExp(`--${name}: ([^;]+);`).exec(block)![1]!;
const share = (text: string): number => parseFloat(text) / 100;

const contrast = (a: Rgb, b: Rgb): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

const mix = (top: Rgb, amount: number, under: Rgb): Rgb => under.map((v, i) => top[i]! * amount + v * (1 - amount)) as Rgb;

it.each([['light', light], ['dark', dark], ['pixel', pixel.block], ['noir', noir.block]])('keeps text readable on every drink, %s theme', (_, block) => {
  const lit = token(block, 'lit') === '1';
  const wash = share(token(block, 'tint')) * 1.5; // the recipe and "drink of the day" panels
  const brightest = share(/hover\) \{ \.card:hover[^{]*\{ --power: ([^;]+);/.exec(css)![1]!);
  const shine = share(token(block, 'shine')); // lies wherever the mouse is, so also behind text
  const tiles = [...readFileSync('src/screens/Home.tsx', 'utf8').matchAll(/color: '(#\w{6})'/g)].map(([, color]) => ({ id: `tile ${color}`, colors: [color!] }));
  expect(tiles).toHaveLength(11);
  const poor = [...RECIPES, ...tiles].flatMap((r) => {
    const drink = r.colors[Math.floor(r.colors.length / 2)]!;
    const flat = mix(parseHex(lit ? glow(drink) : drink), wash, parseHex(token(block, 'surface')));
    // Judged at the center of the light, although the text sits beside or below it.
    const panel = lit ? mix(parseHex(glow(drink)), brightest, flat) : flat;
    const worst = Math.min(...[panel, mix([255, 255, 255], shine, panel)].flatMap((p) => ['ink-tinted', 'ink'].map((ink) => contrast(parseHex(token(block, ink)), p))));
    return worst < 4.5 ? [`${r.id} ${worst.toFixed(2)}`] : [];
  });
  expect(poor).toEqual([]);
});

it.each([['pixel', pixel], ['noir', noir]])('keeps plain text and buttons readable in %s', (_, { sheet, block }) => {
  const clouds = [...sheet.matchAll(/--cloud-\d: rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/g)].map(([, r, g, b, a]) => {
    const [color, strength] = [[Number(r), Number(g), Number(b)] as Rgb, Number(a)];
    const once = mix(color, strength, parseHex(token(block, 'bg')));
    return mix(color, strength, once); // the bands of Pixel lie on top of each other
  });
  expect(clouds.length).toBeGreaterThan(1);
  for (const behind of [...clouds, ...['bg', 'surface', 'sunken', 'sheet'].map((name) => parseHex(token(block, name)))]) {
    for (const name of ['ink', 'ink-2', 'action', 'accent']) expect(contrast(parseHex(token(block, name)), behind), `${name} on ${behind}`).toBeGreaterThanOrEqual(4.5);
  }
  expect(contrast(parseHex(token(block, 'on-action')), parseHex(token(block, 'action')))).toBeGreaterThanOrEqual(4.5);
  expect(contrast(parseHex(token(block, 'ink')), parseHex(token(block, 'raised')))).toBeGreaterThanOrEqual(4.5);
});

it('gives every drink a light of similar brightness, never muddy', () => {
  for (const color of RECIPES.flatMap((r) => r.colors)) {
    const brightness = luminance(parseHex(glow(color)));
    expect(brightness, color).toBeGreaterThan(0.17);
    expect(brightness, color).toBeLessThan(0.3);
  }
  expect(glow('#ffffff')).toMatch(/^#(..)\1\1$/); // clear drinks get white light
});

it('uses the same light colors for Light and for Auto', () => {
  const tidy = (block: string) => block.split(/\s+/).join(' ').trim();
  expect(tidy(auto)).toBe(tidy(light));
});

it('starts in the dark everywhere, with no flash of another color', () => {
  expect(EMPTY.settings.theme).toBe('dark');
  const night = token(dark, 'bg');
  for (const file of ['index.html', 'public/manifest.webmanifest', 'public/privacy.css', 'capacitor.config.ts', 'android/app/src/main/res/values/colors.xml']) {
    expect(readFileSync(file, 'utf8'), file).toContain(night);
  }
});

it('keeps text readable where the clouds are brightest, at any hour', () => {
  const clouds = [...css.matchAll(/--cloud-\d: rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/g)];
  expect(clouds).toHaveLength(12); // three each for dawn, day, dusk and night
  for (const [text, r, g, b, strength] of clouds) {
    const behind = mix([Number(r), Number(g), Number(b)], Number(strength), parseHex(token(dark, 'bg')));
    for (const name of ['ink', 'ink-2', 'action', 'accent']) expect(contrast(parseHex(token(dark, name)), behind), `${name} on ${text}`).toBeGreaterThanOrEqual(4.5);
  }
});
