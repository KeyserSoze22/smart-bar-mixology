// ============================================================================
// AMOUNTS IN THE GUIDES: "1½ oz" becomes "45 ml" for someone who measures that way
// ============================================================================
import { formatVolume, type UnitSystem } from './units';

const PARTS: Record<string, number> = { '¼': 0.25, '⅓': 1 / 3, '½': 0.5, '¾': 0.75 };

export const inUnits = (text: string, units: UnitSystem): string =>
  units === 'oz' ? text : text.replace(/(\d+)?([¼⅓½¾])? oz\b/g, (all, whole: string | undefined, part: string | undefined) => (whole || part ? formatVolume(Number(whole ?? 0) + (part ? PARTS[part]! : 0), units) : all));
