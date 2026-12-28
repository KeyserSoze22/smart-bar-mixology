// ============================================================================
// DRINK NAMES
// No two drinks may have the same name, or lists and menus would show twins. Capitals,
// accents and extra spaces make no difference: "pina  colada" is a Piña Colada.
// ============================================================================
import { fold } from './search';

export const MAX_NAME = 60;
export const plainName = (name: string): string => fold(name).replace(/\s+/g, ' ').trim();

/** The name itself if nobody has it, otherwise "My Mojito", "My Mojito 2" and so on. */
export function freeName(name: string, taken: ReadonlySet<string>): string {
  if (!taken.has(plainName(name))) return name;
  const own = /^my /i.test(name) ? name : `My ${name}`;
  for (let n = 1; ; n++) {
    const tail = n === 1 ? '' : ` ${n}`;
    const next = own.slice(0, MAX_NAME - tail.length).trim() + tail;
    if (!taken.has(plainName(next))) return next;
  }
}
