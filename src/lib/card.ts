// ============================================================================
// SHARE CARDS
// Draws a recipe, or a party menu with its code, as a picture that looks right in any
// message app.
//
// Workflow: paint the night sky, copy the drink's drawing from the screen onto it,
// then write the name, ratio bar and amounts. Everything happens on the device.
// ============================================================================
import type { Recipe } from '../data/types';
import { ingredient } from '../data/ingredients';
import { glow } from './color';
import { APP_NAME } from './edition';
import { inSentence } from '../data/ingredients';
import type { Analysis } from './strength';
import { formatLine, type UnitSystem } from './units';
import { t } from './language';

const WIDTH = 1080;
const HEIGHT = 1350;
const EDGE = 76;
const DISPLAY = '"Bricolage Grotesque Variable", sans-serif';
const BODY = '"Hanken Grotesk Variable", sans-serif';
const INK = '#f2f1fc';
const INK_2 = '#abaacb';

/** The drawing's stylesheet colors. A picture file cannot see the page's styles. */
const PAINT: Record<string, Record<string, string>> = {
  'art-glass': { fill: 'rgba(255,255,255,0.09)' },
  'art-line': { stroke: 'rgba(236,236,255,0.75)', fill: 'none', 'stroke-linecap': 'round' },
  'art-stem': { stroke: 'rgba(236,236,255,0.75)', fill: 'none', 'stroke-linecap': 'round' },
  'art-ice': { fill: 'rgba(255,255,255,0.3)', stroke: 'rgba(255,255,255,0.62)', 'stroke-width': '1.2' },
};
/** Ratio bar colors, as in the dark theme. */
const ROLES: Record<string, string> = { base: '#e9a04a', modifier: '#c46fa5', bitter: '#e8604c', sour: '#b9d548', sweet: '#f29db4', cream: '#dccba0', length: '#62bccd', accent: '#a98876' };

/** Copies the drawing on screen into a picture that can be painted. */
async function photograph(drawing: SVGSVGElement | HTMLCanvasElement): Promise<{ picture: HTMLImageElement | HTMLCanvasElement; ratio: number }> {
  if (drawing instanceof HTMLCanvasElement) return { picture: drawing, ratio: drawing.width / drawing.height };
  const copy = drawing.cloneNode(true) as SVGSVGElement;
  for (const [name, paint] of Object.entries(PAINT)) {
    for (const part of copy.querySelectorAll(`.${name}`)) for (const [key, value] of Object.entries(paint)) part.setAttribute(key, value);
  }
  // Room around the edge, because the ring reaches past the drawing's own frame.
  const [, top = 0, , tall = 140] = copy.getAttribute('viewBox')!.split(' ').map(Number);
  const [w, h] = [152, tall + 16];
  copy.setAttribute('viewBox', `-14 ${top - 8} ${w} ${h}`);
  copy.setAttribute('width', String(w * 6));
  copy.setAttribute('height', String(h * 6));
  const address = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }));
  try {
    const picture = new Image();
    picture.src = address;
    await picture.decode();
    return { picture, ratio: w / h };
  } finally {
    URL.revokeObjectURL(address);
  }
}

/** Shrinks the text until it fits the width. Returns the size it used. */
function fit(pen: CanvasRenderingContext2D, text: string, font: (size: number) => string, size: number, width: number): number {
  for (let s = size; ; s -= 2) {
    pen.font = font(s);
    if (s <= 20 || pen.measureText(text).width <= width) return s;
  }
}

function paintSky(pen: CanvasRenderingContext2D, light: string): void {
  pen.fillStyle = '#07071a';
  pen.fillRect(0, 0, WIDTH, HEIGHT);
  const cloud = (x: number, y: number, r: number, color: string, alpha: number) => {
    const fill = pen.createRadialGradient(x, y, 0, x, y, r);
    fill.addColorStop(0, color);
    fill.addColorStop(1, `${color}00`);
    pen.globalAlpha = alpha;
    pen.fillStyle = fill;
    pen.fillRect(0, 0, WIDTH, HEIGHT);
    pen.globalAlpha = 1;
  };
  cloud(1000, 0, 900, '#7e3ede', 0.34);
  cloud(0, 800, 800, '#166cc4', 0.24);
  cloud(800, 1400, 700, '#de3e8a', 0.17);
  cloud(WIDTH / 2, 370, 620, light, 0.4);
  // Fixed positions, so the same drink always gives the same picture.
  for (let i = 0; i < 90; i++) {
    pen.globalAlpha = 0.25 + ((i * 53) % 60) / 100;
    pen.fillStyle = '#ffffff';
    pen.beginPath();
    pen.arc((i * 397) % WIDTH, (i * 211) % 720, 1 + ((i * 29) % 20) / 10, 0, 7);
    pen.fill();
  }
  pen.globalAlpha = 1;
}

/** A blank canvas, with the fonts loaded that both cards use. */
async function canvasAndPen(): Promise<{ canvas: HTMLCanvasElement; pen: CanvasRenderingContext2D } | null> {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const pen = canvas.getContext('2d');
  if (!pen) return null;
  await Promise.all([document.fonts.load(`700 80px ${DISPLAY}`), document.fonts.load(`400 40px ${BODY}`), document.fonts.load(`700 40px ${BODY}`)]);
  return { canvas, pen };
}

/** Signs the picture with the app's name and turns it into a file. */
function finish(canvas: HTMLCanvasElement, pen: CanvasRenderingContext2D): Promise<Blob | null> {
  pen.textAlign = 'center';
  pen.fillStyle = INK_2;
  pen.font = `600 28px ${DISPLAY}`;
  pen.fillText(APP_NAME, WIDTH / 2, 1312);
  return new Promise((done) => canvas.toBlob(done, 'image/png'));
}

export async function drawCard(recipe: Recipe, analysis: Analysis, units: UnitSystem, servings: number, drawing: SVGSVGElement | HTMLCanvasElement): Promise<Blob | null> {
  const [blank, { picture, ratio }] = await Promise.all([canvasAndPen(), photograph(drawing)]);
  if (!blank) return null;
  const { canvas, pen } = blank;

  // --- Sky and drink
  paintSky(pen, glow(recipe.colors[Math.floor(recipe.colors.length / 2)]!));
  const tall = Math.min(600, 760 / ratio);
  pen.drawImage(picture, (WIDTH - tall * ratio) / 2, 350 - tall / 2, tall * ratio, tall);

  // --- Name, and how many drinks the amounts are for
  pen.textAlign = 'center';
  pen.fillStyle = INK;
  fit(pen, recipe.name, (s) => `700 ${s}px ${DISPLAY}`, 92, WIDTH - EDGE * 2);
  pen.fillText(recipe.name, WIDTH / 2, 752);
  let top = 792;
  if (servings > 1) {
    pen.fillStyle = INK_2;
    pen.font = `500 36px ${BODY}`;
    pen.fillText(t(`For ${servings} drinks`), WIDTH / 2, 808);
    top = 842;
  }

  // --- Ratio bar
  const total = analysis.byRole.reduce((sum, r) => sum + r.oz, 0);
  const wide = WIDTH - EDGE * 2 - 6 * (analysis.byRole.length - 1);
  let x = EDGE;
  for (const { role, oz } of analysis.byRole) {
    pen.fillStyle = ROLES[role] ?? INK_2;
    pen.beginPath();
    pen.roundRect(x, top, (wide * oz) / total, 18, 6);
    pen.fill();
    x += (wide * oz) / total + 6;
  }

  // --- Amounts and ingredients. Long lists get smaller rows.
  const lines = recipe.lines.map((l) => [t(formatLine(l, units, servings)), t(`${ingredient(l.id).name}${l.optional ? ' (optional)' : ''}`)] as const);
  const row = Math.min(62, (1262 - top - 40) / lines.length);
  const size = Math.min(40, row * 0.72);
  pen.font = `700 ${size}px ${BODY}`;
  const amountWidth = Math.min(420, Math.max(...lines.map(([amount]) => pen.measureText(amount).width)));
  pen.textAlign = 'left';
  for (const [i, [amount, name]] of lines.entries()) {
    const y = top + 40 + row * (i + 0.72);
    pen.fillStyle = INK;
    fit(pen, amount, (s) => `700 ${s}px ${BODY}`, size, amountWidth);
    pen.fillText(amount, EDGE, y);
    pen.fillStyle = '#dad8ed';
    fit(pen, name, (s) => `400 ${s}px ${BODY}`, size, WIDTH - EDGE * 2 - amountWidth - 36);
    pen.fillText(name, EDGE + amountWidth + 36, y);
  }

  return finish(canvas, pen);
}

/** Up to this many drinks get their ingredients too; longer menus list names in two columns. */
const ROOMY = 8;

/** A menu to send or print: the drinks, and the code that opens it on a phone. */
export async function drawMenu(title: string, drinks: Recipe[], code: boolean[][]): Promise<Blob | null> {
  const blank = await canvasAndPen();
  if (!blank) return null;
  const { canvas, pen } = blank;
  paintSky(pen, '#8a5cff');

  // --- Title
  pen.textAlign = 'center';
  pen.fillStyle = INK;
  fit(pen, title, (s) => `700 ${s}px ${DISPLAY}`, 84, WIDTH - EDGE * 2);
  pen.fillText(title, WIDTH / 2, 150);

  // --- Drinks
  const [top, bottom] = [205, 850];
  if (drinks.length <= ROOMY) {
    const row = Math.min(120, (bottom - top) / drinks.length);
    const size = Math.min(48, row * 0.45);
    const start = top + (bottom - top - row * drinks.length) / 2;
    for (const [i, drink] of drinks.entries()) {
      const y = start + row * i + row * 0.48;
      pen.fillStyle = INK;
      fit(pen, drink.name, (s) => `700 ${s}px ${BODY}`, size, WIDTH - EDGE * 2);
      pen.fillText(drink.name, WIDTH / 2, y);
      pen.fillStyle = INK_2;
      const parts = [...new Set(drink.lines.map((l) => l.id))].filter((id) => id !== 'water').map((id) => t(inSentence(id))).join(', ');
      fit(pen, parts, (s) => `400 ${s}px ${BODY}`, size * 0.72, WIDTH - EDGE * 2);
      pen.fillText(parts, WIDTH / 2, y + size * 0.92);
    }
  } else {
    const rows = Math.ceil(drinks.length / 2);
    const row = Math.min(72, (bottom - top) / rows);
    const wide = (WIDTH - EDGE * 2 - 40) / 2;
    const start = top + (bottom - top - row * rows) / 2;
    pen.fillStyle = INK;
    for (const [i, drink] of drinks.entries()) {
      fit(pen, drink.name, (s) => `700 ${s}px ${BODY}`, Math.min(38, row * 0.7), wide);
      pen.fillText(drink.name, EDGE + wide / 2 + (i < rows ? 0 : wide + 40), start + row * ((i % rows) + 0.7));
    }
  }

  // --- Code, on white so that any camera can read it. Whole pixels keep it sharp.
  const square = Math.floor(350 / code.length);
  const side = square * code.length;
  const [x, y] = [Math.round((WIDTH - side) / 2), 880];
  pen.fillStyle = '#ffffff';
  pen.beginPath();
  pen.roundRect(x - 8, y - 8, side + 16, side + 16, 24);
  pen.fill();
  pen.fillStyle = '#07071a';
  code.forEach((line, r) => line.forEach((dark, c) => { if (dark) pen.fillRect(x + c * square, y + r * square, square, square); }));
  return finish(canvas, pen);
}
