// ============================================================================
// YOUR TASTE, for the screens: learned again whenever a rating changes
// ============================================================================
import { useMemo } from 'react';
import { learn, type Judge } from '../lib/liking';
import { useRecipes, useSaved } from './store';

/** Null until enough drinks are rated. */
export function useTaste(): Judge | null {
  const recipes = useRecipes();
  const { tried, favourites } = useSaved();
  return useMemo(() => learn(recipes, tried, favourites), [recipes, tried, favourites]);
}
