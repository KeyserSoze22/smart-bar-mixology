// ============================================================================
// SHARED DATA TYPES
// Every recipe, ingredient and glass in the app is described with these shapes.
// Keeping them strict means the compiler catches a misspelled ingredient before
// a person ever sees a broken recipe.
// ============================================================================
import type { INGREDIENTS } from './ingredients';

/** What an ingredient does in a drink. Drives the coloured ratio bar. */
export type Role = 'base' | 'modifier' | 'sour' | 'sweet' | 'bitter' | 'length' | 'cream' | 'accent';

/** Where you would find it in a shop. Drives the shopping list grouping. */
export type Aisle =
  | 'spirits'
  | 'liqueurs'
  | 'wine'
  | 'bitters'
  | 'fresh'
  | 'mixers'
  | 'syrups'
  | 'dairy'
  | 'pantry';

export interface Ingredient {
  name: string;
  /** Shorter wording inside a sentence: "gin" for "London dry gin". */
  say?: string;
  aisle: Aisle;
  role: Role;
  /** Typical strength in % alcohol by volume. 0 for anything non-alcoholic. */
  abv: number;
  /** Approximate grams per US fluid ounce. Used only for the balance meter. */
  sugar?: number;
  acid?: number;
  /** Brand-neutral advice on what to look for. */
  about?: string;
  /** Workable stand-ins, best first. */
  subs?: string[];
  /** Fresh juice is bought as fruit: which fruit, and how many oz one gives. */
  from?: { id: string; perPieceOz: number };
  /** Assumed to be in any kitchen, so never reported as missing. */
  staple?: boolean;
  /** Usual pack size in oz, for turning a total into "1 bottle". */
  packOz?: number;
  /** What one pack is called: "bottle", "can", "bunch"... */
  pack?: string;
}

export type IngredientId = keyof typeof INGREDIENTS;

/** An ingredient the person added. */
export interface OwnItem {
  /** Starts with "x-", so it never meets a built-in one. */
  id: string;
  name: string;
  aisle: Aisle;
  abv: number;
  /** The built-in ingredient it comes closest to, which it can stand in for. */
  like?: IngredientId;
  fizzy?: boolean;
}

/** Measures. Everything except oz is a small or countable amount. */
export type Unit =
  | 'oz'
  | 'dash'
  | 'drop'
  | 'barspoon'
  | 'tsp'
  | 'pinch'
  | 'leaf'
  | 'sprig'
  | 'slice'
  | 'piece'
  | 'cube'
  | 'scoop';

/** When an ingredient goes in. No value means "with everything else". */
export type Timing = 'muddle' | 'top' | 'float' | 'sink' | 'rinse' | 'side';

export interface Line {
  id: IngredientId;
  amount: number;
  unit: Unit;
  when?: Timing;
  optional?: boolean;
}

export type GlassId =
  | 'coupe'
  | 'martini'
  | 'rocks'
  | 'highball'
  | 'collins'
  | 'hurricane'
  | 'wine'
  | 'flute'
  | 'mug'
  | 'copper'
  | 'julep'
  | 'margarita'
  | 'tiki'
  | 'pint';

export type Ice = 'none' | 'cubes' | 'large' | 'crushed' | 'blended';
export type Method = 'shake' | 'stir' | 'build' | 'blend' | 'swizzle' | 'hot';

export type Base = 'gin' | 'vodka' | 'rum' | 'agave' | 'whiskey' | 'brandy' | 'aperitif' | 'none';

export type Style =
  | 'sour'
  | 'margarita'
  | 'stirred'
  | 'highball'
  | 'tropical'
  | 'sparkling'
  | 'creamy'
  | 'minted'
  | 'savory'
  | 'hot';

export type Taste =
  | 'tart'
  | 'sweet'
  | 'bitter'
  | 'herbal'
  | 'smoky'
  | 'creamy'
  | 'spicy'
  | 'fruity'
  | 'strong'
  | 'refreshing'
  | 'nutty'
  | 'coffee';

export type GarnishArt =
  | 'none'
  | 'lime'
  | 'lemon'
  | 'orange'
  | 'grapefruit'
  | 'peel'
  | 'cherry'
  | 'mint'
  | 'olive'
  | 'celery'
  | 'pineapple'
  | 'berry'
  | 'strawberry'
  | 'cucumber'
  | 'dust'
  | 'beans'
  | 'chili'
  | 'basil'
  | 'rosemary'
  | 'cinnamon';

export interface Recipe {
  id: string;
  name: string;
  aka?: string[];
  base: Base;
  style: Style;
  method: Method;
  glass: GlassId;
  ice: Ice;
  taste: Taste[];
  lines: Line[];
  garnish: string;
  /** One or two sentences on what it tastes like. */
  blurb: string;
  /** Why the ratio works, or how to adjust it. */
  why: string;
  /** Liquid colours from the bottom of the glass to the top. */
  colors: string[];
  art: GarnishArt;
  foam?: boolean;
  rim?: 'salt' | 'chili' | 'sugar';
  /** Hand-written steps, only for drinks the step generator cannot describe. */
  steps?: Step[];
  /** 'iba' = checked against the bartenders' association's official spec. */
  ref: 'iba' | 'classic' | 'modern' | 'house';
  /** True for drinks the user created on this device. */
  custom?: boolean;
  /** The drink this is a version of. */
  from?: string;
}

export interface Step {
  text: string;
  /** Adds a timer button to the step. */
  seconds?: number;
}
