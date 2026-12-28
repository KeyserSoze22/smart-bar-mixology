// ============================================================================
// WHAT IS IN THAT BOTTLE?
// People type what is on the label. This turns a product's name into our ingredients, with
// the same list that reads bottles from a photo. That list is large, so it is fetched when
// somebody types. The edition without alcohol does not have it.
// ============================================================================
import { useEffect, useState } from 'react';

/** The ingredients a typed product name stands for, best first. */
export function useProduct(query: string): string[] {
  const [found, setFound] = useState<{ query: string; ids: string[] }>({ query: '', ids: [] });
  const text = query.trim();
  useEffect(() => {
    if (__ZERO_EDITION__ || text.length < 4) return;
    let current = true;
    import('../lib/bottles').then(({ typedBottles }) => { if (current) setFound({ query: text, ids: typedBottles(text) }); }, () => {}); // offline before the first visit: the search by kind still works
    return () => { current = false; };
  }, [text]);
  return found.query === text ? found.ids : [];
}
