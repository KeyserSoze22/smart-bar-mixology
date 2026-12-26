// ============================================================================
// UNITS AND AMOUNTS
// Recipes are stored in US fluid ounces. This file converts and prints them.
//
// Bars treat 1 oz as 30 ml (the exact figure is 29.57). Using 30 keeps every
// amount on a real jigger mark: 3/4 oz becomes 22.5 ml, not 22.18.
// ============================================================================
import type { Line, Unit } from '../data/types';

export type UnitSystem = 'oz' | 'ml' | 'cl';
export const ML_PER_OZ = 30;

/** Rough volume of the small measures, in ounces. Countable things are 0. */
const SMALL_OZ: Record<Unit, number> = {
  oz: 1,
  dash: 1 / 32,
  drop: 1 / 600,
  barspoon: 1 / 6,
  tsp: 1 / 6,
  pinch: 0,
  leaf: 0,
  sprig: 0,
  slice: 0,
  piece: 0,
  cube: 0,
  scoop: 2,
};

/** Liquid volume of a line in ounces. */
export const volumeOz = (line: Line): number => line.amount * SMALL_OZ[line.unit];

const FRACTIONS: [number, string][] = [
  [0, ''],
  [1 / 8, '⅛'],
  [1 / 4, '¼'],
  [3 / 8, '⅜'],
  [1 / 2, '½'],
  [5 / 8, '⅝'],
  [3 / 4, '¾'],
  [7 / 8, '⅞'],
];

/** 1.75 becomes "1¾". Rounds to the nearest eighth, the finest useful pour. */
export function fraction(value: number): string {
  const eighths = Math.max(1, Math.round(value * 8));
  const whole = Math.floor(eighths / 8);
  const part = FRACTIONS[eighths % 8]![1];
  return whole ? `${whole}${part}` : part;
}

/** Prints a volume in the chosen system, rounded to something you can pour. */
export function formatVolume(oz: number, system: UnitSystem): string {
  if (system === 'oz') return `${fraction(oz)} oz`;
  const ml = oz * ML_PER_OZ;
  const step = ml < 60 ? 2.5 : 5;
  const rounded = Math.max(step, Math.round(ml / step) * step);
  if (system === 'cl') return `${trim(rounded / 10)} cl`;
  return rounded >= 1000 ? `${trim(Math.round(rounded / 10) / 100)} L` : `${trim(rounded)} ml`;
}

/** Drops needless zeros: 22.50 becomes 22.5 and 30.0 becomes 30. */
const trim = (n: number): string => String(Number(n.toFixed(2)));

const PLURALS: Partial<Record<Unit, string>> = { dash: 'dashes', leaf: 'leaves', pinch: 'pinches' };

/** Amount text for one recipe line, scaled for a number of servings. */
export function formatLine(line: Line, system: UnitSystem, servings = 1): string {
  const amount = line.amount * servings;
  if (line.unit === 'oz') return formatVolume(amount, system);

  // A long run of dashes is easier to measure than to count.
  if (line.unit === 'dash' && amount > 12) return formatVolume(amount * SMALL_OZ.dash, system);
  if ((line.unit === 'barspoon' || line.unit === 'tsp') && amount >= 3) return formatVolume(amount * SMALL_OZ.tsp, system);

  const count = Number.isInteger(amount) ? String(amount) : fraction(amount);
  if (line.unit === 'piece') return count;
  return `${count} ${amount > 1 ? (PLURALS[line.unit] ?? `${line.unit}s`) : line.unit}`;
}
