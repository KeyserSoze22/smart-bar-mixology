// ============================================================================
// LIKE IN A BAR
// What a good bar does that most people at home do not, for this one drink. First come
// the tips for this very drink, from data/tips.ts. The general rules below fill up the rest:
// the recipe's own ice, method, glass and ingredients decide which fit, so nobody reads
// about large ice cubes under a frozen Margarita. They are in order of how much they matter.
// ============================================================================
import { ingredient } from '../data/ingredients';
import { DRINK_TIPS } from '../data/tips';
import type { IngredientId, Recipe } from '../data/types';

export interface BarTip {
  title: string;
  text: string;
  /** A page in the app that explains it further. */
  link?: string;
}

const MOST = 3;
const FRESH: IngredientId[] = ['lemon-juice', 'lime-juice', 'grapefruit-juice', 'orange-juice'];
const FORTIFIED: IngredientId[] = ['sweet-vermouth', 'dry-vermouth', 'fino-sherry'];

/** Homemade beats bought most clearly for these. The recipes are under Learn. */
const SYRUPS: Partial<Record<IngredientId, string>> = { 'ginger-syrup': 'ginger syrup', grenadine: 'grenadine', orgeat: 'orgeat', 'raspberry-syrup': 'raspberry syrup', 'passionfruit-syrup': 'passion fruit syrup', 'cinnamon-syrup': 'cinnamon syrup' };

type Rule = [fits: (r: Recipe, has: (...ids: IngredientId[]) => boolean) => boolean, tip: BarTip | ((r: Recipe) => BarTip)];
const bubbles = (r: Recipe): boolean => r.lines.some((l) => l.when === 'top' && ingredient(l.id).role === 'length');

const RULES: Rule[] = [
  [(r) => r.method === 'hot', { title: 'Warm the glass', text: 'Fill it with hot water for a minute and pour that out just before you start. A cold glass takes the heat out of the drink.' }],
  [(_, has) => has('espresso'), { title: 'Fresh, hot coffee', text: 'Brew it last and use it within a minute or two. Its oils make the thick foam. Shake harder and a little longer than feels right.' }],
  [(_, has) => has('egg-white'), { title: 'A second dry shake', text: 'After shaking with ice, strain, throw the ice away and shake once more without it. The foam turns out thicker and stands up.' }],
  [(r) => r.ice === 'none' && r.method !== 'hot', { title: 'A frozen glass', text: 'Give the glass 30 minutes in the freezer, not just the time it takes to mix. Use a small one: bars fill it nearly to the rim.' }],
  [(r) => r.ice === 'large', { title: 'A clear cube', text: 'Fill a small picnic cooler with water and put it in the freezer for a day with the lid off. It freezes from the top down, so the cloudy part ends up at the bottom. Cut that off.' }],
  [(_, has) => has(...FORTIFIED), (r) => ({ title: 'A fresh bottle', text: `${r.lines.some((l) => l.id === 'fino-sherry') ? 'Dry sherry is a wine: once open, keep it in the fridge and finish it within a week or two.' : 'Vermouth is a wine: once open, keep it in the fridge and finish it within a month or two.'} An old bottle is a common reason a drink tastes better in a bar.` })],
  [bubbles, { title: 'Everything cold first', text: 'Put the glass and the bottle of bubbles in the fridge beforehand. Pour down the side, then lift the ice once with a spoon in place of stirring. The fizz lasts far longer.' }],
  [(_, has) => has(...FRESH), { title: 'Juice from today', text: 'Squeeze it within a few hours of using it and pour it through a sieve. Few changes make as much difference.' }],
  [(r) => r.ice === 'crushed', { title: 'Heap the ice', text: 'Fill the glass, stir until frost forms on the outside, then pile more ice on top like a snow cone. It should stand above the rim.' }],
  [(r) => r.ice === 'blended' || r.method === 'blend', { title: 'Freeze the fruit', text: 'Frozen fruit and cold ingredients need less ice, so the drink is thicker and tastes of more. Stop when the sound turns smooth.' }],
  [(r) => r.lines.some((l) => SYRUPS[l.id]), (r) => ({ title: 'Make the syrup', text: `Homemade ${SYRUPS[r.lines.find((l) => SYRUPS[l.id])!.id]} takes minutes and tastes fresher than bottled.`, link: '#/learn/syrups' })],
  [(r) => r.art === 'mint', { title: 'Wake up the mint', text: 'Clap the sprig once between your hands and put it right beside the straw. You smell it with every sip.' }],
  [(r) => /\b(twist|peel)\b/i.test(r.garnish), { title: 'Oil from the peel', text: 'Cut a wide strip with a vegetable peeler. Pinch it over the glass, skin side down, then wipe it around the rim before you drop it in.' }],
  [(r) => Boolean(r.rim), { title: 'Rim it early', text: 'Wet only the outside of the rim and do it ten minutes before, so it dries and stays on. Half the rim is enough.' }],
  [(r) => r.method === 'shake', { title: 'Two drops of salt water', text: 'Dissolve one part salt in four parts water. Two drops do not taste salty; they make the fruit taste brighter. Many bars do this without saying so.' }],
  [(r) => r.method === 'stir', { title: 'Cold tools', text: 'Keep the mixing glass and the spirits in the freezer, and use plenty of dry ice cubes. The drink gets colder before it gets watery.' }],
  [(r) => r.method === 'build', { title: 'More ice, not less', text: 'Fill the glass to the top with large, dry cubes. A full glass melts more slowly, so the last sip tastes like the first.' }],
];

/** Tips for this very drink, then ones that hold for everything made like it. An own version gets those of the original. */
export function barTips(recipe: Recipe, most = MOST): BarTip[] {
  const has = (...ids: IngredientId[]) => recipe.lines.some((l) => ids.includes(l.id));
  const ids = [recipe.id, recipe.from ?? ''];
  // Those that name the drink come before those that only fit it.
  const named = DRINK_TIPS.filter((t) => t.drinks?.some((id) => ids.includes(id)));
  const special = [...named, ...DRINK_TIPS.filter((t) => !named.includes(t) && t.fits?.(recipe, has))];
  const covered = new Set(special.map((t) => t.over));
  const general = RULES.filter(([fits]) => fits(recipe, has)).map(([, tip]) => (typeof tip === 'function' ? tip(recipe) : tip)).filter((t) => !covered.has(t.title));
  // At least one of the general ones, as long as there is room for it.
  const first = special.slice(0, general.length ? Math.max(1, most - 1) : most);
  return [...first, ...general, ...special.slice(first.length)].slice(0, most).map(({ title, text, link }: BarTip) => ({ title, text, ...(link ? { link } : {}) }));
}

/** For a drink from a menu: how to get from a good guess to the bar's own version. */
export const MATCH_IT: BarTip = { title: 'Match the original', text: 'When you order it next, notice one thing: is it sweeter, sourer or lighter than yours? Change that one amount a little and save it.' };
