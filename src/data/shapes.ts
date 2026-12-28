// ============================================================================
// SHAPES OF GLASSES, and what else both ways of drawing a drink share
// src/components/DrinkArt.tsx draws them with lines, src/looks/pixel.tsx in squares.
// Coordinates are in a 120 x 140 box.
// ============================================================================
import type { GarnishArt, GlassId, Ice } from './types';

export interface DrinkArtProps {
  glass: GlassId;
  colors: string[];
  ice?: Ice;
  art?: GarnishArt;
  foam?: boolean;
  rim?: 'salt' | 'chili' | 'sugar';
  /** Trims the empty space above short glasses, for when art stands alone. */
  crop?: boolean;
  /** Adds a ring and a moon. For one large drawing, not a whole list. */
  orbit?: boolean;
}

export interface Shape {
  /** Inside of the bowl. */
  bowl: string;
  /** Where the liquid starts and ends, top to bottom. */
  top: number;
  bottom: number;
  /** Rim: left x, right x and y. */
  rim: [number, number, number];
  stem?: [from: number, to: number];
  handle?: string;
  /** Solid vessels hide the drink, so only the surface shows. */
  solid?: [light: string, dark: string];
}

export const SHAPES: Record<GlassId, Shape> = {
  coupe: { bowl: 'M20 36C20 62 38 76 60 76S100 62 100 36Z', top: 43, bottom: 76, rim: [20, 100, 36], stem: [76, 128] },
  martini: { bowl: 'M14 32L60 82L106 32Z', top: 40, bottom: 82, rim: [14, 106, 32], stem: [82, 128] },
  rocks: { bowl: 'M24 62L30 124Q31 130 37 130H83Q89 130 90 124L96 62Z', top: 74, bottom: 130, rim: [24, 96, 62] },
  highball: { bowl: 'M33 26L37 125Q37 130 42 130H78Q83 130 83 125L87 26Z', top: 38, bottom: 130, rim: [33, 87, 26] },
  collins: { bowl: 'M37 14L40 125Q40 130 45 130H75Q80 130 80 125L83 14Z', top: 27, bottom: 130, rim: [37, 83, 14] },
  hurricane: { bowl: 'M34 16C32 42 46 52 42 76C39 98 48 114 60 114S81 98 78 76C74 52 88 42 86 16Z', top: 28, bottom: 114, rim: [34, 86, 16], stem: [114, 128] },
  wine: { bowl: 'M31 22C24 60 36 88 60 88S96 60 89 22Z', top: 42, bottom: 88, rim: [31, 89, 22], stem: [88, 128] },
  flute: { bowl: 'M47 12C43 56 48 92 60 92S77 56 73 12Z', top: 24, bottom: 92, rim: [47, 73, 12], stem: [92, 128] },
  mug: { bowl: 'M28 44L31 122Q32 130 40 130H76Q84 130 85 122L88 44Z', top: 56, bottom: 130, rim: [28, 88, 44], handle: 'M88 58C112 54 112 106 86 108' },
  copper: { bowl: 'M26 46C24 76 28 130 38 130H78C88 130 92 76 90 46Z', top: 46, bottom: 130, rim: [26, 90, 46], handle: 'M90 60C113 57 113 106 88 109', solid: ['#e0935e', '#a9592c'] },
  julep: { bowl: 'M30 46L38 124Q39 130 45 130H75Q81 130 82 124L90 46Z', top: 46, bottom: 130, rim: [30, 90, 46], solid: ['#e3e8ea', '#9aa6ab'] },
  margarita: { bowl: 'M12 34C12 54 32 58 40 64C44 78 50 84 60 84S76 78 80 64C88 58 108 54 108 34Z', top: 41, bottom: 84, rim: [12, 108, 34], stem: [84, 128] },
  tiki: { bowl: 'M34 26C30 58 30 100 37 124Q39 130 46 130H74Q81 130 83 124C90 100 90 58 86 26Z', top: 26, bottom: 130, rim: [34, 86, 26], solid: ['#3f9a93', '#1d5f5b'] },
  pint: { bowl: 'M30 18L38 125Q39 130 44 130H76Q81 130 82 125L90 18Z', top: 32, bottom: 130, rim: [30, 90, 18] },
};

// --- Ice, fruit and rims ----------------------------------------------------
/** Fixed positions, as fractions of the liquid area, so art never flickers. */
export const CUBES = [[0.24, 0.1, -12], [0.6, 0.05, 14], [0.38, 0.34, 22], [0.7, 0.36, -16], [0.26, 0.62, 8], [0.6, 0.68, -20]] as const;

export const CITRUS: Partial<Record<GarnishArt, [rind: string, flesh: string]>> = {
  lime: ['#4d8f2d', '#cfe59a'],
  lemon: ['#e5b91d', '#fbeb9c'],
  orange: ['#e8761a', '#fcc27a'],
  grapefruit: ['#ea8b5a', '#f58c86'],
};

export const RIM_COLOURS = { salt: '#ffffff', sugar: '#ffffff', chili: '#cf4a22' };
