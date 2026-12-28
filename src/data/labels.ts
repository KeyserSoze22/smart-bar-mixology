// ============================================================================
// DISPLAY LABELS
// The words shown for each internal id, kept in one place so filters, cards and
// search always agree.
// ============================================================================
import type { Pick, Verdict } from '../state/saved';
import type { Base, Method, Role, Style, Taste } from './types';

/** How much is left of something on the shelf. */
export const LEVEL_LABELS = { full: 'Enough', low: 'Low', out: 'Used up' } as const;

/** Answers to "Have you tried it?". */
export const VERDICT_LABELS: Record<Verdict, string> = { no: 'Not for me', good: 'Good', great: 'Great' };

/** What the random button chooses from. */
export const PICK_LABELS: Record<Pick, string> = { all: 'Any drink', ready: 'Can make now', new: 'Not tried yet' };

export const BASE_LABELS: Record<Base, string> = {
  gin: 'Gin',
  vodka: 'Vodka',
  rum: 'Rum',
  agave: 'Tequila & mezcal',
  whiskey: 'Whiskey',
  brandy: 'Brandy',
  aperitif: 'Wine & aperitif',
  none: 'Zero-proof',
};

export const STYLE_LABELS: Record<Style, string> = {
  sour: 'Sours',
  margarita: 'Margaritas',
  stirred: 'Stirred and strong',
  highball: 'Highballs and fizzes',
  tropical: 'Tropical',
  sparkling: 'Spritzes and sparkling',
  creamy: 'Creamy',
  minted: 'Smashes and juleps',
  savory: 'Savory',
  hot: 'Hot',
};

export const TASTE_LABELS: Record<Taste, string> = {
  tart: 'Tart',
  sweet: 'Sweet',
  bitter: 'Bitter',
  herbal: 'Herbal',
  smoky: 'Smoky',
  creamy: 'Creamy',
  spicy: 'Spicy',
  fruity: 'Fruity',
  strong: 'Spirit-forward',
  refreshing: 'Refreshing',
  nutty: 'Nutty',
  coffee: 'Coffee',
};

/** Practical groups worked out from the recipe itself. */
export type Need = 'original' | 'few' | 'crowd' | 'noshaker';
export const NEED_LABELS: Record<Need, string> = {
  original: 'The originals, before 1920',
  few: 'Three ingredients or fewer',
  crowd: 'A crowd',
  noshaker: 'No shaker needed',
};

export const ROLE_LABELS: Record<Role, string> = {
  base: 'Base',
  modifier: 'Modifier',
  bitter: 'Bitter',
  sour: 'Sour',
  sweet: 'Sweet',
  cream: 'Texture',
  length: 'Lengthener',
  accent: 'Accent',
};

export const METHOD_LABELS: Record<Method, string> = {
  shake: 'Shaken',
  stir: 'Stirred',
  build: 'Built in the glass',
  blend: 'Blended',
  swizzle: 'Swizzled',
  hot: 'Served hot',
};
