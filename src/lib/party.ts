// ============================================================================
// PARTY MENU
// Packs a menu into a web address, which becomes the QR code guests scan. The menu
// travels inside the address itself, after the "#", and browsers never send that
// part to a server. So there is nothing to upload and nothing to delete later.
//
//   #/menu/negroni.mojito.=My%20Punch_rocks_d9a45c_lime_gin_lime-juice~Friday
//
//   built-in drink   its id
//   own drink        = name _ glass _ color _ garnish _ ingredients…
//   ~                the menu's title comes last
//
// A guest opens an address somebody else made, so decodeMenu() trusts none of it:
// unknown drinks, glasses and ingredients are dropped, and text is cut to size.
// ============================================================================
import { allergensIn } from '../data/allergens';
import { GLASSES } from '../data/glassware';
import { INGREDIENTS, ingredient } from '../data/ingredients';
import { RECIPE_BY_ID } from '../data/recipes';
import type { GarnishArt, GlassId, Ice, IngredientId, Recipe } from '../data/types';
import { ART } from '../state/saved';

export const MAX_TITLE = 40;
const MAX_DRINKS = 60;
/** Longer addresses still work, but the squares get too small to scan easily. */
export const MAX_ADDRESS = 700;

export interface GuestDrink {
  /** null for the host's own recipe, which the guest cannot open. */
  recipe: Recipe | null;
  name: string;
  ingredients: IngredientId[];
  alcohol: boolean;
  contains: string[];
  look: { glass: GlassId; colors: string[]; art: GarnishArt; ice?: Ice; foam?: boolean; rim?: Recipe['rim'] };
}
export interface GuestMenu {
  title: string;
  drinks: GuestDrink[];
}

// --- Packing ----------------------------------------------------------------
/** Also escapes the marks that separate the parts above. */
const pack = (text: string): string => encodeURIComponent(text).replace(/[!'()*._~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const used = (recipe: Recipe): IngredientId[] => [...new Set(recipe.lines.map((l) => l.id))];

export function encodeMenu(title: string, recipes: Recipe[]): string {
  const drinks = recipes.map((r) => (r.custom ? `=${[pack(r.name), r.glass, r.colors[0]!.slice(1), r.art, ...used(r)].join('_')}` : r.id));
  return drinks.join('.') + (title.trim() ? `~${pack(title.trim().slice(0, MAX_TITLE))}` : '');
}

/** With no alcohol on the menu, guests go to the edition that never asks their age. */
export const allZero = (recipes: Recipe[]): boolean => recipes.length > 0 && recipes.every((r) => r.lines.every((l) => ingredient(l.id).abv === 0));

// --- Unpacking --------------------------------------------------------------
/** Plain text only: no control characters, and none that reverse the reading order. */
function unpack(text: string, max: number): string {
  try {
    return decodeURIComponent(text).replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, max);
  } catch {
    return '';
  }
}

function describe(recipe: Recipe | null, name: string, ingredients: IngredientId[], look: GuestDrink['look']): GuestDrink {
  return { recipe, name, ingredients, look, alcohol: ingredients.some((id) => ingredient(id).abv > 0), contains: allergensIn(ingredients) };
}

function readDrink(part: string): GuestDrink | null {
  if (!part.startsWith('=')) {
    const recipe = RECIPE_BY_ID.get(part);
    return recipe ? describe(recipe, recipe.name, used(recipe), recipe) : null;
  }
  const [name = '', glass = '', color = '', art = '', ...ids] = part.slice(1).split('_');
  const known = [...new Set(ids)].filter((id): id is IngredientId => Object.hasOwn(INGREDIENTS, id)).slice(0, 20);
  const title = unpack(name, 60);
  if (!title || !known.length) return null;
  return describe(null, title, known, {
    glass: Object.hasOwn(GLASSES, glass) ? (glass as GlassId) : 'rocks',
    colors: [/^[0-9a-f]{6}$/i.test(color) ? `#${color}` : '#d9a45c'],
    art: ART.includes(art as GarnishArt) ? (art as GarnishArt) : 'none',
  });
}

export function decodeMenu(code: string): GuestMenu {
  const [drinks = '', title = ''] = code.split('~');
  const parts = [...new Set(drinks.split('.'))].slice(0, MAX_DRINKS);
  return { title: unpack(title, MAX_TITLE), drinks: parts.flatMap((part) => readDrink(part) ?? []) };
}
