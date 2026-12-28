// ============================================================================
// OWN RECIPES
// Turns a half-finished recipe into one that can be saved. The editor and the menu
// reader both use it, so their recipes get the same checks.
// ============================================================================
import { ingredient } from '../data/ingredients';
import type { Base, IngredientId, Line, Recipe } from '../data/types';
import { sanitizeRecipe } from '../state/saved';

/** Guesses the base from the biggest spirit, so filters work without asking. */
const BASE_OF: Partial<Record<IngredientId, Base>> = {
  gin: 'gin', vodka: 'vodka', 'citrus-vodka': 'vodka', 'vanilla-vodka': 'vodka', 'white-rum': 'rum', 'gold-rum': 'rum', 'dark-rum': 'rum', 'overproof-rum': 'rum', 'agricole-rum': 'rum', cachaca: 'rum',
  tequila: 'agave', reposado: 'agave', mezcal: 'agave', bourbon: 'whiskey', rye: 'whiskey', 'irish-whiskey': 'whiskey', 'blended-scotch': 'whiskey', 'smoky-scotch': 'whiskey', cognac: 'brandy', pisco: 'brandy', 'apple-brandy': 'brandy',
};
function guessBase(lines: Line[]): Base {
  if (lines.every((l) => ingredient(l.id).abv === 0)) return 'none';
  const top = [...lines].filter((l) => BASE_OF[l.id]).sort((a, b) => b.amount - a.amount)[0];
  return top ? BASE_OF[top.id]! : 'aperitif';
}

/** "my-smoky-thing-k3f9": readable, unique and safe in an address. */
const newId = (name: string): string => {
  const slug = name.normalize('NFD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 30).replace(/^-|-$/g, '');
  return `my-${slug || 'drink'}-${Date.now().toString(36).slice(-5)}`;
};

/** Checks a recipe and gives it an address and a base. Null if it cannot be used. */
export const finishRecipe = (recipe: Partial<Recipe>, lines: Line[], id = newId(recipe.name ?? '')): Recipe | null => sanitizeRecipe({ ...recipe, id, base: guessBase(lines), lines });
