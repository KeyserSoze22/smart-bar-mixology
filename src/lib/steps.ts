// ============================================================================
// METHOD STEPS
// Writes the method from the recipe's own data, so the text can never disagree
// with the ingredient list. Recipes with unusual methods supply their own steps.
//
// Order: chill and rim, rinse, sink, muddle, mix, strain, top, float, garnish.
// ============================================================================
import { inSentence } from '../data/ingredients';
import type { GlassId, Line, Recipe, Step } from '../data/types';
import { GLASSES } from '../data/glassware';

/** "gin, lime juice and simple syrup" */
export function listWords(words: string[]): string {
  if (words.length < 2) return words.join('');
  return `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}

const names = (lines: Line[]): string => listWords(lines.map((l) => inSentence(l.id) + (l.optional ? ' (if using)' : '')));
const the = (glass: GlassId): string => GLASSES[glass].name.toLowerCase();

const RIMS = {
  salt: 'Run a lime wedge around half the rim and dip it in salt.',
  chili: 'Run a lime wedge around half the rim and dip it in chili-lime salt.',
  sugar: 'Run a lemon wedge around the rim and dip it in sugar.',
};

const ICE_WORDS = { none: '', cubes: 'fresh ice', large: 'one large ice cube', crushed: 'crushed ice', blended: '' };

export function stepsFor(recipe: Recipe): Step[] {
  if (recipe.steps) return recipe.steps;

  const { lines, method, glass, ice } = recipe;
  const at = (when?: Line['when']) => lines.filter((l) => l.when === when);
  const mix = at();
  const muddle = at('muddle');
  const steps: Step[] = [];
  const vessel = the(glass);
  const iceWords = ICE_WORDS[ice];

  // --- Prepare the glass ---------------------------------------------------
  if (ice === 'none' && method !== 'hot') steps.push({ text: `Chill a ${vessel} in the freezer while you mix.` });
  if (recipe.rim) steps.push({ text: RIMS[recipe.rim] });
  if (at('rinse').length) steps.push({ text: `Swirl the ${names(at('rinse'))} around the glass to coat it, then tip out the excess.` });

  // --- Mix -----------------------------------------------------------------
  if (method === 'build' || method === 'hot') {
    if (muddle.length) steps.push({ text: `Gently muddle the ${names(muddle)} in the ${vessel}.` });
    if (iceWords) steps.push({ text: `Fill the ${vessel} with ${iceWords}.` });
    if (mix.length) steps.push({ text: `Add the ${names(mix)} and stir${ice === 'large' ? ' until well chilled' : ' briefly'}.`, ...(ice === 'large' ? { seconds: 20 } : {}) });
  } else if (method === 'blend') {
    steps.push({ text: `Add the ${names([...muddle, ...mix])} to a blender with a cup of crushed ice.` });
    steps.push({ text: 'Blend until smooth, then pour into the glass.', seconds: 20 });
  } else {
    const tin = method === 'stir' ? 'mixing glass' : 'shaker';
    if (muddle.length) steps.push({ text: `Muddle the ${names(muddle)} in the ${tin}.` });
    steps.push({ text: `Add the ${names(mix)} to the ${tin}.` });

    // Egg needs a first shake without ice so the foam can form.
    const egg = mix.find((l) => l.id === 'egg-white' || l.id === 'egg');
    if (egg) steps.push({ text: `${egg.optional ? 'If using egg white, shake' : 'Shake'} without ice to build the foam.`, seconds: 15 });

    if (method === 'stir') steps.push({ text: 'Fill with ice and stir until very cold.', seconds: 30 });
    else steps.push({ text: 'Fill with ice and shake hard.', seconds: 12 });

    const solids = muddle.length > 0 || mix.some((l) => l.unit === 'leaf' || l.unit === 'sprig');
    const strain = method === 'shake' && (ice === 'none' || solids) ? 'Double-strain' : 'Strain';
    const sinkFirst = at('sink');
    if (sinkFirst.length) steps.push({ text: `Pour the ${names(sinkFirst)} into the ${vessel} and add ${iceWords || 'ice'}.` });
    steps.push({ text: `${strain} into the ${vessel}${iceWords && !sinkFirst.length ? ` over ${iceWords}` : ''}.` });
  }

  // --- Finish --------------------------------------------------------------
  if (at('top').length) steps.push({ text: `Top with the ${names(at('top'))}${ice === 'none' ? '.' : ' and stir once.'}` });
  if (method === 'build' && at('sink').length) steps.push({ text: `Pour the ${names(at('sink'))} slowly down the inside of the glass so it sinks. Do not stir.` });
  if (at('float').length) steps.push({ text: `Slowly pour the ${names(at('float'))} over the back of a spoon so it stays on top.` });
  if (at('side').length) steps.push({ text: `Serve the ${names(at('side'))} on the side in a small glass.` });
  if (!/^none\b/i.test(recipe.garnish)) steps.push({ text: `Garnish: ${recipe.garnish.charAt(0).toLowerCase()}${recipe.garnish.slice(1)}.` });
  return steps;
}
