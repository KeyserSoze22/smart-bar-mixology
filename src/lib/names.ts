// ============================================================================
// NAMES OF DRINKS AND INGREDIENTS
// No two drinks may have the same name, and no two ingredients, or lists and menus would
// show twins. Capitals, accents and extra spaces make no difference: "pina  colada" is a
// Piña Colada. For ingredients "Limes" is a Lime as well.
// ============================================================================
import { fold } from './search';

export const MAX_NAME = 60;
export const plainName = (name: string): string => fold(name).replace(/\s+/g, ' ').trim();

export const plainThing = (name: string): string => plainName(name.replace(/[^\p{L}\p{N}]+/gu, ' ')).replace(/ies\b/g, 'y').replace(/(\w{2,}[^s\W])s\b/g, '$1');

/** The name itself if nobody has it, otherwise "My Mojito", "My Mojito 2" and so on. */
export function freeName(name: string, taken: ReadonlySet<string>, plain = plainName): string {
  if (!taken.has(plain(name))) return name;
  const own = /^my /i.test(name) ? name : `My ${name}`;
  for (let n = 1; ; n++) {
    const tail = n === 1 ? '' : ` ${n}`;
    const next = own.slice(0, MAX_NAME - tail.length).trim() + tail;
    if (!taken.has(plain(next))) return next;
  }
}

/** "my-smoky-thing-k3f9": readable, unique and safe in an address. */
export const newId = (start: 'my' | 'x' | 'w', name: string): string => {
  const slug = name.normalize('NFD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 30).replace(/^-|-$/g, '');
  return `${start}-${slug || 'drink'}-${Date.now().toString(36).slice(-5)}`;
};
