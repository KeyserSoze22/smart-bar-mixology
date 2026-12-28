// ============================================================================
// THE COLOR OF A MIX
// Estimates what a drink looks like from its parts, for drinks nobody has drawn yet:
// those made in the Lab or guessed from a menu.
// ============================================================================
import { ingredient, kindOf } from '../data/ingredients';
import type { IngredientId, Line, Role } from '../data/types';

/** Typical color of each ingredient. Clear ones are left out. */
const COLORS: Partial<Record<IngredientId, string>> = {
  bourbon: '#c9772c', rye: '#bf6a26', 'irish-whiskey': '#d39a48', 'blended-scotch': '#cf8f3e', cognac: '#bd6a28', 'gold-rum': '#c98436', 'dark-rum': '#74381a', reposado: '#dcb563', 'apple-brandy': '#cf8b3c',
  'red-aperitivo': '#c4252a', 'orange-aperitivo': '#ee6a22', 'gentian-aperitif': '#e6cf52', amaro: '#8f4420', 'dark-amaro': '#4a2010', 'sweet-vermouth': '#8e3322', grenadine: '#cf2740', 'raspberry-syrup': '#d63a5c', cassis: '#6d1540', port: '#7a1a2c', 'walnut-liqueur': '#4a2614', 'guava-nectar': '#f08a7c', 'cherry-liqueur': '#8e1a2c',
  cola: '#5c2d15', 'grapefruit-soda': '#f3b29a', 'green-herbal': '#b9cf5a', 'yellow-herbal': '#e6cf5a', 'honey-syrup': '#e8b84a', 'demerara-syrup': '#b5702c', amaretto: '#c07832',
  'coffee-liqueur': '#3a1c0e', espresso: '#2b160c', 'cold-brew': '#2b160c', 'hot-coffee': '#2b160c', 'blue-curacao': '#2a7fd0', 'blackberry-liqueur': '#6a1a44', 'raspberry-liqueur': '#8a1c48', 'violet-liqueur': '#9a86c8',
  'orange-juice': '#f6a628', 'grapefruit-juice': '#f3a08c', 'pineapple-juice': '#f4d35a', 'watermelon-juice': '#ea5560', 'cranberry-juice': '#c21f3c', 'tomato-juice': '#c8321f', 'apple-cider': '#d9a24a', 'pomegranate-juice': '#9c1c3a', 'black-tea': '#a85a22', 'green-tea': '#c9d683', 'hibiscus-tea': '#b3173f',
  'mango-puree': '#f3a51f', 'dragonfruit-puree': '#d62d86', 'passionfruit-puree': '#f0b12e', 'passionfruit-syrup': '#f0b12e', 'peach-puree': '#f6c08a', 'red-wine': '#6d1226', stout: '#1c0f0a', lager: '#e8b23a', 'root-beer': '#4a2412', 'irish-cream': '#c9a680', 'chocolate-sauce': '#4a2818',
};
const ROLE_COLORS: Record<Role, string> = { base: '#f0efe0', modifier: '#f0d9a0', sour: '#eef0c0', sweet: '#f4ead0', bitter: '#c4252a', length: '#f1f5ec', cream: '#f7efe0', accent: '#d9a45c' };

/** Blends the parts by volume, giving strong colors more pull than clear ones. */
export function blend(lines: Pick<Line, 'id' | 'amount' | 'unit'>[]): string {
  let total = 0;
  const sum = [0, 0, 0];
  for (const { id, amount, unit } of lines) {
    if (unit !== 'oz') continue;
    const color = COLORS[kindOf(id)];
    const hex = color ?? ROLE_COLORS[ingredient(id).role];
    const weight = amount * (color ? 2.2 : 1);
    total += weight;
    [1, 3, 5].forEach((at, i) => (sum[i]! += parseInt(hex.slice(at, at + 2), 16) * weight));
  }
  return `#${sum.map((v) => Math.round(v / (total || 1)).toString(16).padStart(2, '0')).join('')}`;
}
