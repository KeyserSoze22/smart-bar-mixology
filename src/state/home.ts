// ============================================================================
// WHAT THE HOME PAGE SHOWS, worked out once for all its widgets
// Shared by the page itself and by its editor, so the numbers there are always right.
// ============================================================================
import { useMemo } from 'react';
import type { Recipe } from '../data/types';
import { filterRecipes, startWith } from '../lib/search';
import { MOST } from '../lib/widgets';
import { useDrinks, useReady, useRecipes, useSaved } from './store';
import { useTaste } from './taste';

/** Counts days, so that what is on show changes at midnight and not on every visit. */
export function today(): number {
  const now = new Date();
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
}
/** Starts a list somewhere else each day, or A to C would always be in front. */
const turned = <T,>(list: T[], by: number): T[] => [...list.slice(by % list.length), ...list.slice(0, by % list.length)];

export interface HomeDrinks {
  /** One card for each drink. */
  recipes: Recipe[];
  /** Every version too. */
  every: Recipe[];
  ready: ReadonlySet<string>;
  /** The drinks of a group, by its word. */
  of: (word: string) => Recipe[];
  /** Why someone would probably like a drink. */
  because: ReadonlyMap<string, string>;
}

export function useHomeDrinks(): HomeDrinks {
  const every = useRecipes();
  const recipes = useDrinks();
  const ready = useReady();
  const { favourites, custom, recent } = useSaved();
  const taste = useTaste();
  return useMemo(() => {
    const known = (ids: string[]) => ids.flatMap((id) => every.find((r) => r.id === id) ?? []);
    const likely = taste?.picks(recipes, MOST) ?? [];
    const of = (word: string): Recipe[] => {
      if (word === 'likely') return likely.map((l) => l.recipe);
      if (word === 'favorites') return known(favourites);
      if (word === 'mine') return known(custom.map((r) => r.id).reverse()); // the last one saved comes first
      if (word === 'recent') return known(recent);
      return turned(filterRecipes(recipes, startWith(word), new Set(), ready), today() * 5);
    };
    return { recipes, every, ready, of, because: new Map(likely.map((l) => [l.recipe.id, l.because?.name ?? ''])) };
  }, [every, recipes, ready, favourites, custom, recent, taste]);
}
