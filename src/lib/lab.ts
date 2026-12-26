// ============================================================================
// RATIO LAB
// The handful of formulas behind most cocktails. Pick one, swap the parts and
// move the amounts; the app recalculates strength and balance as you go.
// ============================================================================
import type { GlassId, Ice, IngredientId, Line, Method, Style, Timing } from '../data/types';

export interface Slot {
  label: string;
  amount: number;
  /** Ingredients that suit this slot. The first is the default. */
  options: IngredientId[];
  when?: Timing;
}

export interface Formula {
  id: string;
  name: string;
  ratio: string;
  about: string;
  examples: string;
  method: Method;
  style: Style;
  glass: GlassId;
  ice: Ice;
  slots: Slot[];
}

const SPIRITS: IngredientId[] = ['gin', 'vodka', 'white-rum', 'gold-rum', 'dark-rum', 'tequila', 'reposado', 'mezcal', 'bourbon', 'rye', 'irish-whiskey', 'blended-scotch', 'cognac', 'pisco', 'apple-brandy', 'cachaca'];
const aged: IngredientId[] = ['bourbon', 'rye', 'gold-rum', 'reposado', 'cognac', 'blended-scotch', 'irish-whiskey', 'mezcal', 'apple-brandy'];
const SOURS: IngredientId[] = ['lemon-juice', 'lime-juice'];
const SYRUPS: IngredientId[] = ['simple-syrup', 'honey-syrup', 'demerara-syrup', 'agave', 'orgeat', 'grenadine', 'raspberry-syrup', 'ginger-syrup', 'cinnamon-syrup', 'passionfruit-syrup'];
const LIQUEURS: IngredientId[] = ['orange-liqueur', 'cognac-orange-liqueur', 'maraschino-liqueur', 'elderflower-liqueur', 'peach-liqueur', 'apricot-liqueur', 'cherry-liqueur', 'cassis', 'amaretto', 'green-herbal', 'yellow-herbal', 'orange-aperitivo'];
const VERMOUTHS: IngredientId[] = ['sweet-vermouth', 'dry-vermouth', 'blanc-vermouth', 'blanc-aperitif', 'fino-sherry', 'amaro', 'dark-amaro'];
const BITTERS: IngredientId[] = ['red-aperitivo', 'orange-aperitivo', 'gentian-aperitif', 'amaro', 'dark-amaro'];
const FIZZ: IngredientId[] = ['soda-water', 'tonic', 'ginger-beer', 'ginger-ale', 'grapefruit-soda', 'cola', 'sparkling-wine'];

export const FORMULAS: Formula[] = [
  { id: 'sour', name: 'Sour', ratio: '2 : ¾ : ¾', about: 'Strong, sour, sweet. The most useful ratio in the bar.', examples: 'Daiquiri, Gimlet, Whiskey Sour, Gold Rush', method: 'shake', style: 'sour', glass: 'coupe', ice: 'none',
    slots: [{ label: 'Spirit', amount: 2, options: SPIRITS }, { label: 'Sour', amount: 0.75, options: SOURS }, { label: 'Sweet', amount: 0.75, options: SYRUPS }] },
  { id: 'daisy', name: 'Daisy', ratio: '2 : ¾ : ¾', about: 'A sour sweetened with liqueur, so it is drier and stronger.', examples: 'Margarita, Sidecar, White Lady', method: 'shake', style: 'sour', glass: 'coupe', ice: 'none',
    slots: [{ label: 'Spirit', amount: 2, options: ['tequila', ...SPIRITS.filter((s) => s !== 'tequila')] }, { label: 'Liqueur', amount: 0.75, options: LIQUEURS }, { label: 'Sour', amount: 0.75, options: ['lime-juice', 'lemon-juice'] }] },
  { id: 'collins', name: 'Collins', ratio: '2 : 1 : ¾ : 3', about: 'A sour made long with something fizzy.', examples: 'Tom Collins, Gin Fizz, Mojito', method: 'shake', style: 'highball', glass: 'collins', ice: 'cubes',
    slots: [{ label: 'Spirit', amount: 2, options: SPIRITS }, { label: 'Sour', amount: 1, options: SOURS }, { label: 'Sweet', amount: 0.75, options: SYRUPS }, { label: 'Fizz', amount: 3, options: FIZZ, when: 'top' }] },
  { id: 'highball', name: 'Highball', ratio: '1 : 3', about: 'Spirit and a mixer. The squeeze of citrus is what wakes it up.', examples: 'Gin and Tonic, Moscow Mule, Paloma', method: 'build', style: 'highball', glass: 'highball', ice: 'cubes',
    slots: [{ label: 'Spirit', amount: 1.5, options: ['blended-scotch', ...SPIRITS.filter((s) => s !== 'blended-scotch')] }, { label: 'Citrus', amount: 0.25, options: ['lime-juice', 'lemon-juice'] }, { label: 'Mixer', amount: 4.5, options: FIZZ, when: 'top' }] },
  { id: 'old-fashioned', name: 'Old Fashioned', ratio: '8 : 1', about: 'A spirit you like, lightly seasoned. Add two dashes of bitters.', examples: 'Old Fashioned, Rum Old Fashioned, Ti’ Punch', method: 'stir', style: 'stirred', glass: 'rocks', ice: 'large',
    slots: [{ label: 'Spirit', amount: 2, options: aged }, { label: 'Sweet', amount: 0.25, options: ['demerara-syrup', ...SYRUPS.filter((s) => s !== 'demerara-syrup')] }] },
  { id: 'manhattan', name: 'Manhattan', ratio: '2 : 1', about: 'Spirit softened with a fortified wine or amaro.', examples: 'Manhattan, Rob Roy, Black Manhattan', method: 'stir', style: 'stirred', glass: 'coupe', ice: 'none',
    slots: [{ label: 'Spirit', amount: 2, options: ['rye', 'gin', ...SPIRITS.filter((s) => s !== 'rye' && s !== 'gin')] }, { label: 'Wine or amaro', amount: 1, options: VERMOUTHS }] },
  { id: 'martini', name: 'Martini', ratio: '5 : 1', about: 'Mostly spirit, with just enough vermouth to round it. Slide it toward 1 : 1 and it turns soft and fragrant.', examples: 'Dry Martini, Gibson, Fifty-Fifty Martini', method: 'stir', style: 'stirred', glass: 'martini', ice: 'none',
    slots: [{ label: 'Spirit', amount: 2.5, options: ['gin', 'vodka', ...SPIRITS.filter((s) => s !== 'gin' && s !== 'vodka')] }, { label: 'Vermouth', amount: 0.5, options: ['dry-vermouth', 'blanc-vermouth', 'blanc-aperitif', 'fino-sherry', 'sweet-vermouth'] }] },
  { id: 'negroni', name: 'Negroni', ratio: '1 : 1 : 1', about: 'Strong, bitter and sweet in equal parts.', examples: 'Negroni, Boulevardier, Mezcal Negroni', method: 'stir', style: 'stirred', glass: 'rocks', ice: 'large',
    slots: [{ label: 'Spirit', amount: 1, options: SPIRITS }, { label: 'Bitter', amount: 1, options: BITTERS }, { label: 'Wine', amount: 1, options: VERMOUTHS }] },
  { id: 'spritz', name: 'Spritz', ratio: '3 : 2 : 1', about: 'Bubbles, something bittersweet and a splash of soda.', examples: 'Aperitivo Spritz, Elderflower Spritz', method: 'build', style: 'sparkling', glass: 'wine', ice: 'cubes',
    slots: [{ label: 'Aperitif', amount: 2, options: ['orange-aperitivo', 'red-aperitivo', 'elderflower-liqueur', 'blanc-vermouth', 'peach-liqueur'] }, { label: 'Bubbles', amount: 3, options: ['sparkling-wine', 'tonic'], when: 'top' }, { label: 'Soda', amount: 1, options: ['soda-water'], when: 'top' }] },
  { id: 'equal-four', name: 'Four Equal Parts', ratio: '1 : 1 : 1 : 1', about: 'Spirit, two liqueurs and citrus. Bold flavors that keep each other in check.', examples: 'Last Word, Paper Plane, Naked and Famous', method: 'shake', style: 'sour', glass: 'coupe', ice: 'none',
    slots: [{ label: 'Spirit', amount: 0.75, options: SPIRITS }, { label: 'First liqueur', amount: 0.75, options: ['green-herbal', 'yellow-herbal', 'amaro', 'orange-aperitivo', 'elderflower-liqueur'] }, { label: 'Second liqueur', amount: 0.75, options: ['maraschino-liqueur', 'orange-aperitivo', 'orange-liqueur', 'apricot-liqueur', 'cherry-liqueur'] }, { label: 'Sour', amount: 0.75, options: ['lime-juice', 'lemon-juice'] }] },
];

/** Joins a formula with the chosen ingredients and amounts. */
export const labLines = (formula: Formula, picks: string[], amounts: number[]): Line[] =>
  formula.slots.map((slot, i) => ({ id: (picks[i] ?? slot.options[0]) as IngredientId, amount: amounts[i] ?? slot.amount, unit: 'oz', ...(slot.when ? { when: slot.when } : {}) }));
