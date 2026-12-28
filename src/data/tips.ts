// ============================================================================
// TIPS FOR ONE DRINK
// What bartenders say about getting this very drink right, gathered from interviews and
// guides by working bartenders and written in our own words. Where they disagree, such as
// how long to stir a Martini, there is no tip.
//
//   drinks   the ones it was found for, and their close relatives
//   fits     also any other drink that this is true for, a person's own ones included
//   over     the general tip in barTips.ts that it makes unnecessary
//
// Tips that fit drinks without alcohol come first and may not speak of any. The unit tests
// check that, and that every drink named here exists.
// ============================================================================
import type { IngredientId, Recipe } from './types';

export interface DrinkTip {
  title: string;
  text: string;
  drinks?: string[];
  fits?: (recipe: Recipe, has: (...ids: IngredientId[]) => boolean) => boolean;
  over?: string;
}

const pressed = (r: Recipe, ...ids: IngredientId[]): boolean => r.lines.some((l) => l.when === 'muddle' && ids.includes(l.id));

const FOR_ALL: DrinkTip[] = [
  // --- Ways of making it ----------------------------------------------------
  { title: 'Roll it, do not shake it', text: 'Pour it gently from one glass with ice into another and back, four or five times. Shaking makes tomato juice thin and foamy.', drinks: ['bloody-mary', 'bloody-maria', 'garden-mary', 'stout-mary'] },
  { title: 'Mix it the day before', text: 'Stir the juice and the spices together and leave them in the fridge overnight. The flavors come together, and it starts out cold.', drinks: ['bloody-mary', 'bloody-maria', 'garden-mary', 'stout-mary'] },
  { title: 'Easy on the brown sauce', text: 'Too much Worcestershire is the usual mistake. It covers everything else. Start low, taste, then add.', drinks: ['bloody-mary', 'garden-mary', 'michelada'] },
  { title: 'Let the foam set', text: 'Strain it into the glass and wait a minute or two. Then pour the soda in slowly, and the foam rises above the rim in one piece.', drinks: ['ramos-gin-fizz', 'orange-blossom-fizz'], over: 'Everything cold first' },
  { title: 'One minute, not twelve', text: 'The famous twelve minutes of shaking are not needed. Shake without ice first, then for about a minute with it.', drinks: ['ramos-gin-fizz', 'orange-blossom-fizz'], over: 'A second dry shake' },
  { title: 'Shake it twice', text: 'First without ice, so the egg and the cream thicken, then with ice until it is really cold.', drinks: ['eggnog', 'maple-nog'] },
  { title: 'Frozen pineapple', text: 'Use frozen pineapple pieces in place of part of the ice. The drink gets thick without getting watery.', drinks: ['pina-colada', 'coconut-pineapple-freeze'], over: 'Freeze the fruit' },
  { title: 'Let it sink', text: 'Pour the red syrup slowly down the inside of the glass. It is heavier than juice and slides under it. Do not stir, or the sunrise is gone.', drinks: ['tequila-sunrise', 'sunrise-punch'] },
  { title: 'Never let it boil', text: 'Keep it steaming, without bubbles. Boiling drives off the scent and makes the fruit taste stewed.', drinks: ['mulled-wine', 'hot-spiced-apple'] },
  { title: 'Cream like paint', text: 'Shake the cream in a closed jar for about 20 seconds, until it pours slowly, like paint. Thin cream sinks, and stiff cream sits on top like a lid.', drinks: ['irish-coffee', 'iced-irish-coffee', 'cold-brew-cream', 'white-russian'] },
  { title: 'Over the back of a spoon', text: 'Hold a spoon just above the surface and pour the cream over its back. Do not stir afterward: you drink the rest through the cold cream.', fits: (r) => r.lines.some((l) => l.id === 'cream' && l.when === 'float') },
  { title: 'Soda at the very end', text: 'Add it in the glass, last, and lift the mint up through it once with a long spoon. Added early, it goes flat while you work.', drinks: ['mojito', 'mint-lime-cooler'], over: 'Everything cold first' },
  // --- Things to buy or prepare ---------------------------------------------
  { title: 'Press the mint, do not crush it', text: 'Push down on it a few times and stop as soon as you smell it. Torn leaves taste bitter and end up in the straw.', fits: (r) => pressed(r, 'mint') },
  { title: 'Basil can take it', text: 'Unlike mint, basil wants a firm press, until its green color comes out. Shake hard and pour it through a fine sieve.', fits: (r) => pressed(r, 'basil') },
  { title: 'Taste the fruit first', text: 'Very ripe fruit brings its own sugar. Leave out a third of the syrup, taste, and add it back if you miss it.', fits: (r, has) => pressed(r, 'strawberry', 'blueberry') || (has('mango-puree', 'watermelon-juice') && has('agave', 'simple-syrup')) },
  { title: 'The right can', text: 'Cream of coconut is thick and already sweet. Coconut cream and coconut milk are not, and the drink falls flat with them.', fits: (_, has) => has('cream-of-coconut') },
  { title: 'Ginger beer that bites', text: 'Choose one that burns a little when you try it alone. A mild, sweet one disappears behind the lime.', fits: (_, has) => has('ginger-beer') },
  { title: 'A small bottle for each round', text: 'Open a new, cold one every time. In a large bottle that has been open since yesterday, the fizz is gone.', fits: (r) => r.method === 'build' && r.lines.some((l) => ['tonic', 'soda-water', 'cola', 'ginger-ale'].includes(l.id) && l.amount >= 4) },
  { title: 'Not one drop of yolk', text: 'Yolk or grease stops the foam. Crack the egg over a small cup first, and use a clean, dry shaker.', fits: (_, has) => has('egg-white') },
  { title: 'Foam without egg', text: 'Two tablespoons of the liquid from canned chickpeas foam like one egg white, and you cannot taste them.', fits: (_, has) => has('egg-white') && !has('cream') },
  { title: 'Dissolve the salt', text: 'Stir it into the lime juice before any ice goes in. Salt takes bitterness away and brings the fruit forward.', drinks: ['paloma', 'watermelon-cooler'], over: 'Two drops of salt water' },
  { title: 'A few grains of salt', text: 'They soften the bitterness of coffee long before you can taste them.', drinks: ['espresso-martini', 'espresso-tonic', 'cold-brew-cream'], over: 'Two drops of salt water' },
  { title: 'Tea without bitterness', text: 'Steep it in cold water in the fridge overnight in place of hot. It turns out smooth and clear.', fits: (_, has) => has('black-tea', 'green-tea') },
  { title: 'A whole nutmeg', text: 'Grate it over the glass at the last moment. Ground nutmeg from a jar has lost most of its smell.', fits: (r) => /nutmeg/i.test(r.garnish) },
  { title: 'Strain it twice', text: 'Hold a small kitchen sieve under the shaker while you pour. It catches the ice chips, which would water the drink down.', fits: (r, has) => r.method === 'shake' && r.ice === 'none' && !has('egg-white', 'egg') },
  { title: 'New ice in the glass', text: 'Strain it over fresh ice, not the ice you shook with. That is broken and wet, and thins the drink within minutes.', fits: (r) => r.method === 'shake' && (r.ice === 'cubes' || r.ice === 'large') },
  { title: 'Cubes to shake, crushed to serve', text: 'Crushed ice melts too fast in the shaker. Shake with normal cubes, then pour over fresh crushed ice that is dry, not dripping.', fits: (r) => r.method === 'shake' && r.ice === 'crushed' },
];

const WITH_ALCOHOL: DrinkTip[] = [
  // --- Stirred --------------------------------------------------------------
  { title: 'Small ice first, then the big cube', text: 'Stir it cold with normal cubes in another glass, then strain it over one large cube. The small ones chill, the large one only keeps it cold.', drinks: ['old-fashioned', 'smoked-old-fashioned', 'rum-old-fashioned', 'agave-old-fashioned', 'vieux-carre'], over: 'Cold tools' },
  { title: 'Peel, not fruit salad', text: 'Do not crush an orange slice or a cherry in the glass. They hide the spirit. A strip of peel, squeezed over the top, lifts it.', drinks: ['old-fashioned', 'rum-old-fashioned', 'agave-old-fashioned'], over: 'Oil from the peel' },
  { title: 'All its water comes from stirring', text: 'There is no ice in the glass, so stir a little longer than for a drink on the rocks, until the mixing glass is too cold to hold with pleasure.', drinks: ['manhattan', 'perfect-manhattan', 'black-manhattan', 'rob-roy', 'brooklyn', 'martinez', 'hanky-panky', 'tipperary', 'old-pal', 'toronto'], over: 'Cold tools' },
  { title: 'A good cherry', text: 'Dark cherries in thick syrup taste of cherry. The bright red ones taste of sugar and tint the drink. Let the syrup drip off first.', fits: (r) => /cocktail cherry/i.test(r.garnish) },
  { title: 'Leave the vermouth in', text: 'Half an ounce from a fresh, cold bottle is what makes it a drink and not just cold spirit. Drier is not better.', drinks: ['dry-martini', 'vodka-martini', 'gibson'], over: 'A fresh bottle' },
  { title: 'The dash people forget', text: 'One dash of orange bitters ties the spirit and the vermouth together. Try it once with and once without.', drinks: ['dry-martini', 'vodka-martini'] },
  { title: 'Several cubes, not a giant one', text: 'One huge piece of ice has too little surface to chill a drink in half a minute. Stir with a glass full of normal, dry cubes.', drinks: ['dry-martini', 'vodka-martini', 'gibson', 'vesper', 'fifty-fifty-martini', 'manhattan'], over: 'Cold tools' },
  { title: 'Do not build it in the glass', text: 'Stir it with plenty of ice in another glass first. Poured straight over one cube it stays thick and too sweet.', drinks: ['negroni', 'boulevardier', 'mezcal-negroni', 'white-negroni', 'dark-amaro-negroni'], over: 'Cold tools' },
  { title: 'Peel beats slice', text: 'Squeeze a wide strip of orange peel over the glass. Its oil gives the scent. A slice mostly takes up room.', drinks: ['negroni', 'mezcal-negroni', 'boulevardier'], over: 'Oil from the peel' },
  { title: 'Equal means equal', text: 'Equal parts only work when they really are. Fill the measure to the same line each time, and never pour by eye.', drinks: ['negroni', 'last-word', 'corpse-reviver-2', 'paper-plane', 'naked-and-famous'] },
  { title: 'Two glasses', text: 'Chill the one you will drink from with ice while you stir in the other. Tip the ice out, swirl the absinthe around until the inside is wet, and pour the rest away.', drinks: ['sazerac'], over: 'A frozen glass' },
  { title: 'The peel stays out', text: 'Squeeze the lemon peel over the drink, wipe the rim with it, and throw it away. Its scent is all this drink wants.', drinks: ['sazerac'], over: 'Oil from the peel' },
  // --- Shaken ---------------------------------------------------------------
  { title: 'Shake until it hurts', text: 'Shake hard for 10 to 15 seconds, until frost covers the shaker. Being only cool is the most common mistake with this drink.', drinks: ['daiquiri', 'hemingway-daiquiri', 'gimlet', 'kamikaze', 'bees-knees', 'jack-rose'] },
  { title: 'A lime shell in the shaker', text: 'Drop one squeezed half of the lime in before you shake. The ice knocks the oil out of the peel, and the drink smells of fresh lime.', drinks: ['mai-tai', 'daiquiri', 'margarita', 'agave-margarita', 'gimlet', 'planters-punch', 'jungle-bird'] },
  { title: 'Read the tequila label', text: 'Look for “100% agave”. Without those words, up to half of it may be made from other sugar, and with so few ingredients you taste that.', fits: (_, has) => has('tequila', 'reposado') },
  { title: 'The orange liqueur counts', text: 'It is a large part of the flavor here. A drier one tastes clean, a cheap one sticky.', drinks: ['margarita', 'sidecar', 'cosmopolitan', 'white-lady', 'kamikaze', 'between-the-sheets', 'corpse-reviver-2', 'pegu-club', 'mai-tai'] },
  { title: 'Fine sugar on half the rim', text: 'Rub half of the outer edge with lemon, not water, and roll it in very fine sugar. Water makes lumps, and coarse sugar falls off. Then you choose with every sip.', drinks: ['sidecar', 'brandy-crusta', 'lemon-drop', 'blueberry-lemon-drop', 'strawberry-lemon-drop'], over: 'Rim it early' },
  { title: 'Pink, not red', text: 'The cranberry is there for color and a little bite. Pale pink is right. Deep red means there is too much.', drinks: ['cosmopolitan'] },
  { title: 'Bitters on the foam', text: 'Let a few drops fall on top and pull a toothpick through them. It looks good, and the spice is the first thing you smell.', drinks: ['whiskey-sour', 'amaretto-sour', 'pisco-sour'] },
  { title: 'Strain it low, then wait', text: 'Pour it from just above the glass and leave it alone for a minute. The foam rises and turns into one smooth layer.', drinks: ['espresso-martini'], over: 'Strain it twice' },
  { title: 'Measure the violet', text: 'Too much of it tastes of soap. Use a spoon, never your eye.', drinks: ['aviation'] },
  { title: 'Keep the smoke on top', text: 'Do not mix the smoky Scotch in. Floating, it is the first thing you smell and only a small part of what you taste.', drinks: ['penicillin'] },
  { title: 'A clean red line', text: 'Pour the wine very slowly over the back of a spoon that touches the ice. It stays on top as its own layer.', drinks: ['new-york-sour'] },
  { title: 'Drizzle it and stop', text: 'Pour the blackberry liqueur over the top at the very end and leave it. It runs down through the ice, and each sip is a little different.', drinks: ['bramble'] },
  // --- Built, crushed and sparkling -----------------------------------------
  { title: 'Wait for the frost', text: 'Stir with half of the ice until the outside of the cup turns white, then pile the rest on top. A metal cup frosts best.', drinks: ['mint-julep'], over: 'Heap the ice' },
  { title: 'A short straw', text: 'Cut it so it ends just above the mint. Your nose is then in the leaves with every sip.', drinks: ['mint-julep'], over: 'Wake up the mint' },
  { title: 'Cut out the white core', text: 'Slice off both ends of the lime and the white strip in the middle before you cut it up. Most of the bitterness sits there.', drinks: ['caipirinha'] },
  { title: 'Sugar, not syrup', text: 'The grains rub the oil out of the peel while you press. Stop once the juice is out: grinding the peel makes it bitter.', drinks: ['caipirinha'] },
  { title: 'Bubbles never in the shaker', text: 'Shake and strain everything else first. Then add the sparkling wine slowly, down the side of the glass. In the shaker it would push the lid off.', drinks: ['french-75', 'airmail', 'old-cuban'], over: 'Everything cold first' },
  { title: 'In two goes', text: 'Foam climbs fast in a narrow glass. Pour a little sparkling wine, let it settle, then fill it up.', drinks: ['mimosa', 'bellini', 'kir-royale', 'champagne-cocktail', 'black-velvet'] },
  { title: 'Only a splash of soda', text: 'It is there to lighten the drink, not to fill the glass. Large cubes keep the rest from getting thin.', drinks: ['aperitivo-spritz', 'elderflower-spritz'], over: 'More ice, not less' },
  { title: 'An olive next to the orange', text: 'That is how many bars in Venice serve it. The salt makes the bitterness rounder.', drinks: ['aperitivo-spritz', 'sbagliato'] },
  { title: 'Swap a little soda for juice', text: 'Replace an ounce of the grapefruit soda with fresh juice. It is less sweet and brings the bitterness that soda lacks.', drinks: ['paloma'] },
  { title: 'Whisky first, then soda', text: 'Stir the whisky with the ice until the glass is cold, and add the soda only then. Lift it once with a spoon and stop.', drinks: ['whisky-highball'], over: 'Everything cold first' },
  { title: 'Measure all five', text: 'Half an ounce of each, no more. A little extra from every bottle makes it very strong, and it still does not taste better.', drinks: ['long-island-iced-tea'] },
  { title: 'A night in the fridge', text: 'Let the wine and the fruit stand together overnight, and add the soda just before you serve it.', drinks: ['red-sangria', 'white-sangria'] },
  { title: 'Make a paste first', text: 'Work soft butter, syrup and spice together before the hot water goes in. The butter then melts into the drink and does not float on it.', drinks: ['hot-buttered-rum'] },
];

/** The edition without alcohol leaves the second part out of its files. */
export const DRINK_TIPS: DrinkTip[] = __ZERO_EDITION__ ? FOR_ALL : [...WITH_ALCOHOL, ...FOR_ALL];
/** For the tests. */
export const TIPS_FOR_ALL = FOR_ALL;
