// ============================================================================
// RANDOM DRINKS
// Pure chance feels broken: it repeats itself and deals three gin sours in a row. This
// picks the way a person shuffling a deck by hand would like it to turn out.
//
//   1. Drinks marked "Not for me" are left out.
//   2. A drink that has not come up yet goes before one that has. When all have, the
//      ones longest ago are next, so nothing returns soon.
//   3. Among those, a drink like the last two is less likely than something different.
//
// Chance itself comes from the device's security-grade generator, the one that also makes
// encryption keys. It collects noise from the hardware, so there is no pattern to it.
//
// The history the person can look through is the only memory this needs.
// ============================================================================
import type { Recipe } from '../data/types';
import type { Verdict } from '../state/saved';

const noise = new Uint32Array(2);
/** An unpredictable number from 0 up to, but not including, 1. Uses all 53 bits a number can hold. */
export function chance(): number {
  crypto.getRandomValues(noise);
  return ((noise[0]! >>> 5) * 2 ** 26 + (noise[1]! >>> 6)) / 2 ** 53;
}

export interface Before {
  /** Drinks that came up, newest first, each one once. */
  rolled: readonly string[];
  tried: Readonly<Record<string, Verdict>>;
  /** The drink on the screen, which must not simply come up again. */
  current?: string | undefined;
}

/** How much less likely a drink is that shares something with the last one, and the one before. */
const SAME = { base: [0.2, 0.5], style: [0.3, 0.6], glass: [0.7, 0.9] } as const;

function weight(recipe: Recipe, last: readonly (Recipe | undefined)[]): number {
  let result = 1;
  last.forEach((other, i) => {
    if (!other) return;
    for (const key of ['base', 'style', 'glass'] as const) if (recipe[key] === other[key]) result *= SAME[key][i]!;
  });
  return result;
}

/** One drink from the pool, or undefined when there is no other than the one on screen. */
export function pickRandom(pool: readonly Recipe[], { rolled, tried, current }: Before, random: () => number = chance): Recipe | undefined {
  const others = pool.filter((r) => r.id !== current);
  const welcome = others.filter((r) => tried[r.id] !== 'no');
  const all = welcome.length ? welcome : others;

  const age = new Map(rolled.map((id, i) => [id, i]));
  const unseen = all.filter((r) => !age.has(r.id));
  const options = unseen.length ? unseen : [...all].sort((a, b) => age.get(b.id)! - age.get(a.id)!).slice(0, Math.ceil(all.length / 3));

  const before = [current, ...rolled.filter((id) => id !== current)].filter(Boolean).slice(0, 2);
  const last = before.map((id) => pool.find((r) => r.id === id));
  const weights = options.map((r) => weight(r, last));
  let point = random() * weights.reduce((sum, w) => sum + w, 0);
  return options.find((_, i) => (point -= weights[i]!) < 0) ?? options.at(-1);
}
