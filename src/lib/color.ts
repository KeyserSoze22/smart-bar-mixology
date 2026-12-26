// ============================================================================
// GLOW COLOR
// In the dark theme each drink is lit from behind. A drink's own color is often
// too pale or too dark to work as light: lime juice would glow gray, and coffee
// not at all. This makes the hue vivid and gives drinks an even brightness, so no
// card outshines the others and text stays readable. Yellow and lime turn olive when
// dimmed, so yellows glow gold and limes glow like the northern lights.
// ============================================================================
export type Rgb = [number, number, number];

export const parseHex = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const toHex = (c: Rgb): string => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** How bright a color looks, from 0 (black) to 1 (white), as defined by WCAG. */
export function luminance(color: Rgb): number {
  const [r, g, b] = color.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function hslToRgb(hue: number, saturation: number, lightness: number): Rgb {
  const reach = saturation * Math.min(lightness, 1 - lightness);
  const channel = (n: number) => {
    const k = (n + hue * 12) % 12;
    return 255 * (lightness - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return [channel(0), channel(8), channel(4)];
}

/** Hue in degrees, moved out of the range that looks muddy as light. */
const asLight = (hue: number): number => (hue >= 46 && hue < 66 ? 42 : hue >= 66 && hue < 150 ? 148 : hue);
/** Gold needs to be brighter than other hues before it stops looking brown. */
const brightnessFor = (hue: number): number => (hue >= 30 && hue < 46 ? 0.27 : 0.2);

const cache = new Map<string, string>();

export function glow(hex: string): string {
  const known = cache.get(hex);
  if (known) return known;

  const [r, g, b] = parseHex(hex).map((v) => v / 255) as Rgb;
  const max = Math.max(r, g, b);
  const spread = max - Math.min(r, g, b);
  const middle = max - spread / 2;
  const own = spread === 0 ? 0 : spread / (1 - Math.abs(2 * middle - 1));
  const own360 = 360 * (spread === 0 ? 0 : (max === r ? (g - b) / spread + 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4) / 6 % 1);
  const degrees = asLight(own360);
  const hue = degrees / 360;
  const target = brightnessFor(degrees);
  // Clear drinks have no real color, so they get white light instead of a guess.
  const saturation = spread < 0.03 ? 0 : Math.max(own, 0.72);

  // Halve the range until the brightness matches.
  let low = 0;
  let high = 1;
  for (let i = 0; i < 12; i++) {
    const lightness = (low + high) / 2;
    if (luminance(hslToRgb(hue, saturation, lightness)) < target) low = lightness;
    else high = lightness;
  }
  const result = toHex(hslToRgb(hue, saturation, low));
  cache.set(hex, result);
  return result;
}
