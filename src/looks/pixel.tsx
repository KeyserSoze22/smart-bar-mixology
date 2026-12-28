// ============================================================================
// PIXEL: drinks as pixel art, set square by square on a small canvas
// The same data as the usual drawings: glass, colors, ice, foam, rim and garnish. One
// square is 3 units of the 120 x 140 box in src/data/shapes.ts. The browser enlarges the
// canvas with hard edges (see pixel.css).
//
// Order: planet, back of the ring, glass and liquid, ice, foam, garnish, front of the ring.
// ============================================================================
import './pixel.css';
import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { CITRUS, CUBES, RIM_COLOURS, SHAPES, type DrinkArtProps } from '../data/shapes';
import type { GarnishArt } from '../data/types';
import { glow } from '../lib/color';
import { glassLine, onLook } from '../lib/look';

const UNIT = 3;
const WIDE = 120 / UNIT;

// --- Garnishes, one letter for each square ----------------------------------
interface Stamp {
  /** On the right edge of the glass, or standing in the drink. */
  on: 'rim' | 'drink';
  paint: Record<string, string>;
  rows: string[];
}
const WHEEL = ['..rrrrr..', '.rwwwwwr.', 'rwffwffwr', 'rwffwffwr', 'rwwwwwwwr', 'rwffwffwr', 'rwffwffwr', '.rwwwwwr.', '..rrrrr..'];
const LEAVES = ['..g...G..', '.ggg.GGG.', '.ggG.GGg.', 'gg.gGg.gg', 'ggg.g.ggg', '..gGgGg..', '....g....'];
const STAMPS: Partial<Record<GarnishArt, Stamp>> = {
  ...Object.fromEntries(Object.entries(CITRUS).map(([fruit, [r, f]]) => [fruit, { on: 'rim', paint: { r, f, w: '#fff8e6' }, rows: WHEEL }])),
  cucumber: { on: 'rim', paint: { r: '#5b8f3c', f: '#c2da94', w: '#e6f3cb' }, rows: WHEEL },
  pineapple: { on: 'rim', paint: { g: '#5b9b45', y: '#f5c945', b: '#c98a1c' }, rows: ['g..g..g', '.g.g.g.', '..ggg..', '.yyyyy.', 'ybybyby', 'yyyyyyy', '.ybyby.', '..yyy..'] },
  strawberry: { on: 'rim', paint: { g: '#4b8f3b', r: '#d42a37', s: '#ffd98a' }, rows: ['.ggggg.', 'rrgggrr', 'rsrrrsr', 'rrrsrrr', '.rsrsr.', '..rrr..', '...r...'] },
  peel: { on: 'drink', paint: { o: '#f2ae2a', d: '#c77b12' }, rows: ['..oo.....', '.odoo..oo', '.d..oo.od', '.....ooo.', '......d..'] },
  cherry: { on: 'drink', paint: { b: '#7a5232', r: '#c2183a', d: '#86102a', w: '#ffd3da' }, rows: ['.....b', '....b.', '...b..', '..rrr.', '.rwrrr', '.rrrrd', '..rdd.'] },
  mint: { on: 'drink', paint: { g: '#3f8f4a', G: '#74c776' }, rows: LEAVES },
  basil: { on: 'drink', paint: { g: '#35752a', G: '#62a944' }, rows: LEAVES },
  olive: { on: 'drink', paint: { s: '#b39c70', o: '#97a63f', d: '#6b7828', r: '#d2432a' }, rows: ['.......s', '......s.', '.....s..', '.ooos...', 'oroood..', 'oooood..', '.oddd...'] },
  celery: { on: 'drink', paint: { g: '#6ea43e', G: '#8fc65a', l: '#b6d984', d: '#8db55a' }, rows: ['.gg.GG', 'gGgGGg', '.gGgg.', '..ld..', '..ld..', '..ld..', '..ld..', '..ld..'] },
  berry: { on: 'drink', paint: { g: '#4b8f47', p: '#8c2a57', P: '#5a1b48', w: '#d88bb0' }, rows: ['...gg.', '.ppg..', 'pwpPP.', 'pppPPP', '.pPPP.'] },
  dust: { on: 'drink', paint: { b: '#7a4a24' }, rows: ['b.bb.b.bb.b'] },
  beans: { on: 'drink', paint: { b: '#3a1c0f', l: '#9a6a48' }, rows: ['.bb...bb.', 'bllb.bllb', '...bbb...', '...llb...'] },
  chili: { on: 'drink', paint: { g: '#3f8a34', l: '#d4e8a8' }, rows: ['.gg..gg.', 'gllggllg', 'gllggllg', '.gg..gg.'] },
  rosemary: { on: 'drink', paint: { g: '#5d9a5b', s: '#3d6b3c' }, rows: ['..g..', 'g.s.g', '.gsg.', 'g.s.g', '.gsg.', 'g.s.g', '..s..', '..s..'] },
  cinnamon: { on: 'drink', paint: { b: '#a35c2c', d: '#6e3a18' }, rows: ['.....bd', '....bbd', '...bbd.', '..bbd..', '.bbd...', '.bd....'] },
};

// --- Painting ---------------------------------------------------------------
/** A fixed pattern of thresholds. It blends two colors with squares of each, as old consoles did. */
const PATTERN = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const threshold = (x: number, y: number): number => PATTERN[(y & 3) * 4 + (x & 3)]!;

function draw(canvas: HTMLCanvasElement, line: string, top: number, { glass, colors, ice = 'none', art = 'none', foam, rim, orbit }: DrinkArtProps): void {
  const pen = canvas.getContext('2d');
  if (!pen) return;
  const shape = SHAPES[glass];
  const [left, right, rimY] = shape.rim;
  const tall = canvas.height;
  const light = glow(colors[Math.floor(colors.length / 2)]!);
  pen.clearRect(0, 0, WIDE, tall);
  const dot = (x: number, y: number, color: string, strength = 1) => {
    pen.globalAlpha = strength;
    pen.fillStyle = color;
    pen.fillRect(x, y, 1, 1);
  };
  /** From the drawing's units to squares. */
  const col = (x: number) => Math.floor(x / UNIT);
  const row = (y: number) => Math.floor((y - top) / UNIT);
  const each = (paint: (x: number, y: number) => void) => {
    for (let y = 0; y < tall; y++) for (let x = 0; x < WIDE; x++) paint(x, y);
  };

  // The planet behind the glass, lit from the top left in four steps.
  const [px, py, size] = [64 / UNIT, ((rimY + shape.bottom) / 2 - 3 - top) / UNIT, 44 / UNIT];
  each((x, y) => {
    if (Math.hypot(x + 0.5 - px, y + 0.5 - py) > size) return;
    const far = Math.hypot(x - px + size * 0.4, y - py + size * 0.5) / (size * 1.6);
    dot(x, y, light, [0.85, 0.55, 0.32, 0.16][Math.min(3, Math.floor(far * 3 + threshold(x, y)))]);
  });
  const ring = (from: number, to: number, color: string) => {
    for (let a = from; a < to; a += 0.02) {
      const [dx, dy] = [Math.cos(a) * size * 1.27, Math.sin(a) * size * 0.3];
      dot(Math.round(px - 1 + dx), Math.round(py + dy - dx * 0.27), color);
    }
  };
  if (orbit) ring(Math.PI, Math.PI * 2, light);

  // Which squares lie inside the bowl.
  const bowl = new Path2D(shape.bowl);
  const inside = new Set<number>();
  each((x, y) => {
    if (pen.isPointInPath(bowl, (x + 0.5) * UNIT, (y + 0.5) * UNIT + top)) inside.add(y * WIDE + x);
  });
  const holds = (x: number, y: number) => x >= 0 && x < WIDE && inside.has(y * WIDE + x);
  const edge = (x: number, y: number) => holds(x, y) && !(holds(x - 1, y) && holds(x + 1, y) && holds(x, y - 1) && holds(x, y + 1));

  if (shape.stem) {
    const foot = row(shape.stem[1]);
    for (let y = row(shape.stem[0]); y < foot; y++) for (const x of [19, 20]) dot(x, y, line, x === 19 ? 1 : 0.6);
    for (let x = 13; x < 27; x++) dot(x, foot + (x < 16 || x > 23 ? 1 : 0), line);
  }
  if (shape.handle) {
    const [from, to, x] = [row(rimY + 15), row(107), col(right)];
    const color = shape.solid?.[1] ?? line;
    for (let y = from; y <= to; y++) dot(x + (y === from || y === to ? 1 : 5), y, color);
    for (const dx of [2, 3, 4]) for (const y of [from, to]) dot(x + dx, y, color);
  }

  // Glass and drink.
  const surface = row(shape.top);
  const base = row(shape.bottom);
  each((x, y) => {
    if (!holds(x, y)) return;
    if (shape.solid) {
      const across = (x * UNIT - left) / (right - left);
      dot(x, y, across > 0.18 + threshold(x, y) * 0.12 && across < 0.55 + threshold(x, y) * 0.25 ? shape.solid[0] : shape.solid[1]);
      if (glass === 'tiki' && (y === row(56) || y === row(80) || y === row(104)) && !edge(x, y)) dot(x, y, '#0f403d', 0.6);
      return;
    }
    if (y < surface) return dot(x, y, '#fff', 0.1);
    const up = Math.min(1, Math.max(0, (base - y) / Math.max(1, base - surface))) * (colors.length - 1);
    dot(x, y, colors[Math.min(colors.length - 1, Math.floor(up) + (up % 1 > threshold(x, y) ? 1 : 0))]!);
    if (y === surface) dot(x, y, '#fff', 0.35);
    if (!holds(x + 2, y)) dot(x, y, '#000', 0.22);
  });

  // Ice.
  const cube = (x: number, y: number, wide: number) => {
    for (let dy = 0; dy < wide; dy++) for (let dx = 0; dx < wide; dx++) {
      if (!shape.solid && !holds(x + dx, y + dy)) continue;
      dot(x + dx, y + dy, '#fff', dx === 0 || dy === 0 ? 0.8 : dx === wide - 1 || dy === wide - 1 ? 0.24 : 0.42);
    }
  };
  if (shape.solid) {
    for (let x = col(left); x < col(right); x++) dot(x, row(rimY), colors.at(-1)!);
    if (ice !== 'none') [-5, -1, 3].forEach((dx, i) => cube(WIDE / 2 + dx - 1, row(rimY) - 2 - (i % 2), 3));
  } else if (ice === 'cubes') {
    for (const [fx, fy] of CUBES) cube(col(left + fx * (right - left)) - 2, surface - 1 + Math.round(fy * (base - surface)), right - left < 55 ? 4 : 5);
  } else if (ice === 'large') cube(14, surface + 1, 12);
  else if (ice === 'crushed') {
    each((x, y) => {
      if (holds(x, y) && y >= surface - 2 && (x * 7 + y * 5) % 6 < 2) dot(x, y, '#fff', (x + y) % 2 ? 0.7 : 0.4);
    });
  } else if (ice === 'blended') {
    each((x, y) => {
      if (y < surface && y >= surface - 4 + Math.abs(x + 0.5 - (left + right) / 2 / UNIT) / 3 && x >= col(left) && x < col(right)) dot(x, y, threshold(x, y) > 0.7 ? '#fff' : colors.at(-1)!);
    });
  }
  if (foam) for (let x = 0; x < WIDE; x++) for (const y of [surface - 1, surface]) if (holds(x, y)) dot(x, y, y < surface ? '#fffaf0' : '#eadfc6');

  // The edge of the glass, a shine on its left, and what is on the rim.
  if (!shape.solid) {
    each((x, y) => edge(x, y) && dot(x, y, line));
    for (let y = row(rimY) + 3; y < Math.min(base - 4, row(rimY) + 11); y++) {
      let x = 0;
      while (x < WIDE && !holds(x, y)) x++;
      dot(x + 2, y, '#fff', 0.6);
    }
  }
  if (rim) for (let x = col(left); x < (rim === 'sugar' ? col(right) : WIDE / 2); x++) dot(x, row(rimY) - (x % 2), RIM_COLOURS[rim]);
  const stamp = STAMPS[art];
  if (stamp) {
    const [w, h] = [stamp.rows[0]!.length, stamp.rows.length];
    const [x0, y0] = stamp.on === 'rim' ? [col(right - 5) - (w >> 1), row(rimY + 2) - (h >> 1)] : [col((left + right) / 2 + 6) - (w >> 1), (shape.solid ? row(rimY) : surface) + 2 - h];
    stamp.rows.forEach((letters, dy) => [...letters].forEach((letter, dx) => stamp.paint[letter] && dot(x0 + dx, y0 + dy, stamp.paint[letter])));
  }
  if (orbit) {
    ring(0, Math.PI, '#fff');
    pen.globalAlpha = 1;
    pen.fillRect(Math.round(px - size * 0.95), Math.round(py + 4), 3, 3);
  }
  pen.globalAlpha = 1;
}

export default function PixelArt(props: DrinkArtProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const line = useSyncExternalStore(onLook, glassLine);
  const top = props.crop ? Math.floor(Math.max(0, SHAPES[props.glass].rim[2] - 27) / UNIT) * UNIT : 0;
  useLayoutEffect(() => {
    if (canvas.current) draw(canvas.current, line, top, props);
  });
  return <canvas ref={canvas} className="art pixel-art" width={WIDE} height={Math.ceil((140 - top) / UNIT)} aria-hidden="true" />;
}
