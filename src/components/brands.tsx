// ============================================================================
// EXAMPLE BRANDS ON THE SCREEN
// "For example: ..." under an ingredient. The list is in src/data/brands.ts. It is fetched
// once, after the first screen, and people can turn it off in Settings.
// ============================================================================
import { useSyncExternalStore } from 'react';
import { kindOf } from '../data/ingredients';
import { useSaved } from '../state/store';

let list: Partial<Record<string, string>> = {};
let asked = false;
const waiting = new Set<() => void>();
function subscribe(tell: () => void): () => void {
  waiting.add(tell);
  if (!asked) {
    asked = true;
    import('../data/brands').then(({ EXAMPLES }) => { list = EXAMPLES; waiting.forEach((w) => w()); }, () => { asked = false; }); // offline before it was kept: next time
  }
  return () => waiting.delete(tell);
}

/** Gives the examples for an ingredient, or an empty text. The person's own ingredients have a name already. */
export function useExamples(): (id: string) => string {
  const known = useSyncExternalStore(subscribe, () => list);
  const { brands } = useSaved().settings;
  return (id) => (brands && kindOf(id) === id && known[id]) || '';
}

export function Examples({ of }: { of: string }) {
  const names = useExamples()(of);
  return names ? <small className="examples">For example: {names}</small> : null;
}
