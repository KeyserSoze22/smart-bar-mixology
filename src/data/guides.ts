// ============================================================================
// GUIDES (the Learn tab)
// Short, practical reference. Each guide is a list of entries, so the screen can draw them
// all the same way and search through them. Amounts in "oz" are shown in the person's own
// units, except in lists of things to buy or weigh (`points`).
// ============================================================================
import { GLASSES } from './glassware';
import type { IngredientId } from './types';

export interface Entry {
  title: string;
  text: string;
  /** Optional ingredient or step list. */
  points?: string[];
  /** Short fact shown beside the title. */
  tag?: string;
  /** Drinks to try it with, by id. */
  drinks?: string[];
  /** The ingredient this makes. It can then be ticked as on the shelf, and leads to drinks with it. */
  makes?: IngredientId;
  /** Offers a timer. */
  seconds?: number;
  /** About alcohol: left out when only zero-proof drinks are shown. */
  adults?: true;
}

export interface Guide {
  id: string;
  title: string;
  summary: string;
  entries: Entry[];
  /** Hidden when only zero-proof drinks are shown. */
  adults?: true;
}

export const GUIDES: Guide[] = [
  {
    id: 'ratios',
    title: 'Ratios',
    summary: 'Ten formulas that cover most drinks',
    adults: true,
    entries: [
      { title: 'Sour', tag: '2 : ¾ : ¾', text: 'Two parts spirit, three quarters citrus, three quarters syrup. Daiquiri, Gimlet, Whiskey Sour. Some bars pour 2 : 1 : 1, which is bigger and a little sharper.', drinks: ['daiquiri', 'gimlet', 'whiskey-sour'] },
      { title: 'Daisy', tag: '2 : ¾ : ¾', text: 'A sour sweetened with liqueur in place of syrup. Margarita, Sidecar. It tastes drier, because orange liqueur has under half the sugar of simple syrup.', drinks: ['margarita', 'sidecar'] },
      { title: 'Collins and fizz', tag: '2 : 1 : ¾ : 3', text: 'A sour made long with soda. Citrus goes up a little because the soda thins it.', drinks: ['tom-collins', 'gin-fizz'] },
      { title: 'Highball', tag: '1 : 3', text: 'One part spirit to about three parts mixer. Go 1 : 2½ with tonic, or 1 : 4 for something light.', drinks: ['gin-tonic', 'whisky-highball'] },
      { title: 'Old Fashioned', tag: '8 : 1', text: 'Two ounces of spirit, a quarter ounce of rich syrup and two dashes of bitters.', drinks: ['old-fashioned', 'rum-old-fashioned'] },
      { title: 'Manhattan', tag: '2 : 1', text: 'Two parts spirit to one part vermouth, with bitters. Rob Roy and Black Manhattan change one bottle each.', drinks: ['manhattan', 'rob-roy', 'black-manhattan'] },
      { title: 'Martini', tag: '5 : 1', text: 'Gin or vodka with a little dry vermouth. It started near 2 : 1, and equal parts still makes a lovely drink.', drinks: ['dry-martini', 'fifty-fifty-martini'] },
      { title: 'Negroni', tag: '1 : 1 : 1', text: 'Spirit, bitter liqueur and sweet vermouth in equal parts.', drinks: ['negroni', 'boulevardier'] },
      { title: 'Spritz', tag: '3 : 2 : 1', text: 'Three parts sparkling wine, two parts aperitif, one part soda.', drinks: ['aperitivo-spritz'] },
      { title: 'Four equal parts', tag: '1 : 1 : 1 : 1', text: 'Spirit, two liqueurs and citrus. Last Word, Paper Plane.', drinks: ['last-word', 'paper-plane'] },
    ],
  },
  {
    id: 'history',
    title: 'A short history',
    summary: 'From punch bowls to the craft revival',
    adults: true,
    entries: [
      { title: 'Punch', tag: '1600s', text: 'Sailors and traders came home from India with a shared bowl of spirit, citrus, sugar, water and spice. Every sour is a small punch.', drinks: ['planters-punch'] },
      { title: 'The first “cocktail”', tag: '1806', text: 'A New York newspaper explained the word to a puzzled reader: spirits of any kind, sugar, water and bitters. Today that is an Old Fashioned.', drinks: ['old-fashioned'] },
      { title: 'The first bar guide', tag: '1862', text: 'Jerry Thomas printed the recipes bartenders had kept to themselves, with sours, juleps, crustas and the Champagne Cocktail.', drinks: ['brandy-crusta', 'champagne-cocktail'] },
      { title: 'Vermouth arrives', tag: '1880s', text: 'Italian and French vermouth changed everything. The Manhattan and the Martinez are both in print by 1884, and the Martini follows.', drinks: ['manhattan', 'martinez'] },
      { title: 'Prohibition', tag: '1920 to 1933', text: 'With American bars closed, drinkers and bartenders went to Havana, Paris and London. The Sidecar, Mary Pickford, Monkey Gland and Boulevardier belong to those years.', drinks: ['sidecar', 'mary-pickford', 'monkey-gland', 'boulevardier'] },
      { title: 'Tiki', tag: '1934', text: 'Donn Beach mixed several rums with citrus and spice in Hollywood. Victor Bergeron answered with the Mai Tai in 1944.', drinks: ['zombie', 'mai-tai'] },
      { title: 'Vodka', tag: '1940s on', text: 'The Moscow Mule introduced Americans to vodka in 1941. By the 1970s drinks were sweeter, brighter and often made from a mix.', drinks: ['moscow-mule'] },
      { title: 'The revival', tag: '1980s on', text: 'Dick Bradsell in London and a new generation in New York went back to fresh juice and careful measuring. The Bramble, Cosmopolitan and Penicillin are theirs.', drinks: ['bramble', 'cosmopolitan', 'penicillin'] },
    ],
  },
  {
    id: 'zero-proof',
    title: 'Without alcohol',
    summary: 'What to use in its place',
    entries: [
      { title: 'What is missing', text: 'Alcohol carries aroma, adds a little burn and makes a drink feel full. Leave it out and something else has to do each of those jobs.' },
      { title: 'Bite', text: 'Fresh ginger, chili or a splash of cider vinegar catches the back of the throat, so you sip and do not gulp.', drinks: ['raspberry-shrub', 'spicy-pineapple-cooler', 'ginger-lime-mule'] },
      { title: 'Grip', text: 'Strong tea, hibiscus and pomegranate contain tannin. It dries the mouth as oak and red wine do. Brew the tea double strength.', drinks: ['hibiscus-sour', 'black-tea-sour', 'pomegranate-mule'] },
      { title: 'Bitterness', text: 'Tonic, grapefruit and coffee stop a drink from tasting like a soda. This is what most alcohol-free drinks lack.', drinks: ['bitter-orange-spritz', 'garden-tonic', 'espresso-tonic'] },
      { title: 'Body', text: 'Egg white, fruit purée, honey or cream of coconut gives weight. A pinch of salt helps more than another spoon of sugar.', drinks: ['mango-lime-fizz', 'orange-blossom-fizz', 'coconut-limeade'] },
      { title: 'Check the label', text: 'Bitters are often around 45% alcohol and vanilla extract at least 35%. Some ginger beer and most kombucha contain a little. No zero-proof recipe here uses bitters, extract or kombucha.' },
      { title: 'Serve it like you mean it', text: 'Same glass, same ice, same garnish. Whoever is not drinking should not get the plastic cup.' },
      { title: 'Allergies', text: 'Orgeat contains almonds, some recipes use raw egg or dairy, and Worcestershire sauce contains fish. Check your labels.' },
    ],
  },
  {
    id: 'fixes',
    title: 'Fix a drink',
    summary: 'Taste, then change one thing',
    entries: [
      { title: 'Too sour', text: 'Add a barspoon of simple syrup, stir and taste again. Small steps beat starting over.' },
      { title: 'Too sweet', text: 'Add ¼ oz of lemon or lime, or a pinch of salt. In a stirred drink with spirits, add a dash of bitters.' },
      { title: 'Too strong', text: 'Stir for another 10 seconds, or add ½ oz of cold water. Water is an ingredient.' },
      { title: 'Watery', text: 'Use more ice, not less. A full glass melts more slowly than a half-full one. Drain wet ice before you shake.' },
      { title: 'Flat or dull', text: 'Add two drops of salt water (one part salt, four parts water) or a squeeze of fresh citrus.' },
      { title: 'Too bitter', text: 'A tiny pinch of salt softens bitterness better than sugar does.' },
      { title: 'No foam', text: 'Shake egg white without ice first, and use fresh juice. Fat, including yolk, stops foam from forming.' },
    ],
  },
  {
    id: 'techniques',
    title: 'Techniques',
    summary: 'Shake, stir, muddle, strain and more',
    entries: [
      { title: 'Measure', text: 'Use a jigger every time. A quarter ounce too much of anything is enough to unbalance a sour.' },
      { title: 'Shake', tag: '12 seconds', text: 'For anything with juice, cream or egg. Fill the shaker with ice and shake hard, end to end, until the outside frosts.', seconds: 12 },
      { title: 'Stir', tag: '30 seconds', text: 'For drinks without juice, cream or egg. Stirring keeps them clear and silky. Slide the spoon around the wall of the glass without churning.', seconds: 30 },
      { title: 'Dry shake', tag: '15 seconds', text: 'Shake egg white without ice first to build foam, then add ice and shake again to chill. Hold the lid firmly: pressure builds.', seconds: 15 },
      { title: 'Build', text: 'Make the drink in the glass you will serve it in. Add bubbles last and stir once, gently.', drinks: ['moscow-mule', 'ginger-lime-mule'] },
      { title: 'Muddle', text: 'Press mint softly, just enough to smell it. Press fruit, cucumber and basil firmly.', drinks: ['mojito', 'mint-lime-cooler', 'basil-lemon-smash'] },
      { title: 'Double-strain', text: 'Pour through the shaker’s strainer and a fine sieve together. It catches ice chips, seeds and leaf fragments.' },
      { title: 'Express a peel', text: 'Hold a strip of peel over the drink, skin side down, and pinch. The fine spray of oil is most of the aroma. Avoid the white pith.' },
      { title: 'Rim a glass', text: 'Wet only the outside edge with citrus, then roll it in salt or sugar. Do half the rim so there is a choice.' },
      { title: 'Layer', text: 'Sweet liquids are dense and sink; light ones, such as cream, float. Pour slowly over the back of a spoon that touches the surface.', drinks: ['tequila-sunrise', 'sunrise-punch'] },
      { title: 'Blend', tag: '20 seconds', text: 'About one cup of crushed ice per drink. Start slow, finish fast, and serve at once.', seconds: 20 },
    ],
  },
  {
    id: 'syrups',
    title: 'Syrups to make',
    summary: 'Better than bottled, ready in minutes',
    entries: [
      { title: 'Simple syrup', tag: 'Keeps 1 month', text: 'Stir until clear. Warm water is quicker, but boiling is not needed.', points: ['1 cup sugar', '1 cup water'], makes: 'simple-syrup' },
      { title: 'Demerara syrup', tag: 'Keeps 3 months', text: 'Warm gently until dissolved. The extra sugar makes it richer and helps it keep.', points: ['2 cups demerara or other raw sugar', '1 cup water'], makes: 'demerara-syrup' },
      { title: 'Honey syrup', tag: 'Keeps 2 weeks', text: 'Stir together until smooth. Never use honey neat in a shaker; it sticks to the ice.', points: ['1 cup honey', '1 cup hot water'], makes: 'honey-syrup' },
      { title: 'Grenadine', tag: 'Keeps 3 weeks', text: 'Warm until the sugar dissolves, cool, then add the flower water.', points: ['1 cup unsweetened pomegranate juice', '1 cup sugar', '2 drops orange flower water, optional'], makes: 'grenadine' },
      { title: 'Ginger syrup', tag: 'Keeps 2 weeks', text: 'Simmer 5 minutes, steep for 30 minutes, then strain and press the ginger.', points: ['4 oz fresh ginger, finely chopped', '1 cup sugar', '1 cup water'], makes: 'ginger-syrup' },
      { title: 'Cinnamon syrup', tag: 'Keeps 1 month', text: 'Simmer 5 minutes, leave to steep until cool, then strain.', points: ['4 cinnamon sticks, broken', '1 cup sugar', '1 cup water'], makes: 'cinnamon-syrup' },
      { title: 'Raspberry syrup', tag: 'Keeps 2 weeks', text: 'Simmer 5 minutes, mash and strain through a fine sieve.', points: ['1 cup raspberries', '1 cup sugar', '1 cup water'], makes: 'raspberry-syrup' },
      { title: 'Passion fruit syrup', tag: 'Keeps 1 week', text: 'Stir together. No cooking, so it stays bright.', points: ['1 cup passion fruit purée', '1 cup simple syrup'], makes: 'passionfruit-syrup' },
      { title: 'Quick orgeat', tag: 'Contains nuts', text: 'Warm gently until dissolved, then cool and add the flavorings. Keeps 1 week. Shake before use.', points: ['1 cup unsweetened almond milk', '1½ cups sugar', '¼ tsp orange flower water', '2 drops almond extract'], makes: 'orgeat' },
      { title: 'Cream of coconut', tag: 'Keeps 1 week', text: 'Warm until smooth and cool before using. It sets in the fridge, so stand the jar in warm water.', points: ['1 can full-fat coconut milk (13½ oz)', '1½ cups sugar', 'Pinch of salt'], makes: 'cream-of-coconut' },
      { title: 'Chili-lime salt', tag: 'For rims', text: 'Rub together with your fingers and use the same day.', points: ['2 tbsp flaky salt', '1 tbsp mild chili powder', 'Grated zest of 2 limes'] },
    ],
  },
  {
    id: 'glasses',
    title: 'Glasses and ice',
    summary: 'What each one is for',
    entries: [
      { title: 'Ice cubes', text: 'Hard, dry cubes straight from the freezer melt slowest. Ice that looks wet has already started diluting your drink.' },
      { title: 'One large cube', text: 'Less surface than several small ones, so it melts slowly. Best under strong, stirred drinks.' },
      { title: 'Crushed ice', text: 'Chills and dilutes quickly. Wrap cubes in a clean towel and hit them with a rolling pin.' },
      ...Object.values(GLASSES).map((g) => ({ title: g.name, tag: `${g.oz} oz`, text: g.about })),
    ],
  },
  {
    id: 'bottles',
    title: 'Your first bottles',
    summary: 'What to buy, and in which order',
    adults: true,
    entries: [
      { title: 'Buy for one drink you love', text: 'Do not start with twelve bottles. Pick one drink, buy what it needs, and add one bottle at a time. My bar shows which next bottle opens up the most new drinks.' },
      { title: '1. One spirit', text: 'Gin or bourbon goes furthest. With lemons, limes, sugar and soda, it already makes a handful of classics.', drinks: ['tom-collins', 'gimlet', 'whiskey-sour'] },
      { title: '2. Aromatic bitters', text: 'One small bottle lasts for years and turns whiskey and sugar into a real drink.', drinks: ['old-fashioned'] },
      { title: '3. Orange liqueur', text: 'It is the sweet half of many sours. With tequila, cognac or vodka it makes three famous ones.', drinks: ['margarita', 'sidecar', 'cosmopolitan'] },
      { title: '4. Sweet vermouth', text: 'Buy a small bottle and keep it in the fridge from the day you open it.', drinks: ['manhattan', 'rob-roy'] },
      { title: '5. Red bitter aperitif', text: 'With gin and the vermouth you already have, it makes the most famous drink of equal parts.', drinks: ['negroni', 'americano', 'boulevardier'] },
      { title: '6. White rum and tequila', text: 'Now most sours, highballs and long drinks are within reach. Look for “100% agave” on the tequila.', drinks: ['daiquiri', 'mojito', 'paloma'] },
      { title: 'Where to spend', text: 'A good middle shelf is enough for mixing. Save the expensive bottles for drinks where nothing hides them, and for sipping.' },
    ],
  },
  {
    id: 'tools',
    title: 'Tools',
    summary: 'What you need, and what a kitchen has already',
    entries: [
      { title: 'Something to measure with', text: 'The one thing worth buying first. A tablespoon holds ½ oz and a teaspoon a third of that, so spoons work until then.' },
      { title: 'Shaker', text: 'A large jar with a tight lid does the same job. Leave room at the top so the ice can move.' },
      { title: 'Strainer and fine sieve', text: 'Hold the lid of the jar almost closed to keep the ice back, and pour through a small tea strainer.' },
      { title: 'Long spoon', text: 'Any spoon that reaches the bottom. A chopstick stirs well too, because it moves the ice without churning.' },
      { title: 'Citrus press', text: 'A fork twisted in half a lime gets most of the juice. Roll the fruit on the table first.' },
      { title: 'Muddler', text: 'The handle of a wooden spoon. Avoid anything with sharp teeth, which tears mint.' },
      { title: 'Peeler', text: 'A vegetable peeler makes wide strips of peel with little of the bitter white part.' },
      { title: 'Large ice mold', text: 'A small food box works: freeze it full of water, and let the block stand for a few minutes before you cut it.' },
    ],
  },
  {
    id: 'measures',
    title: 'Measures',
    summary: 'Ounces, milliliters, spoons and dashes',
    entries: [
      { title: 'Ounce', tag: '30 ml', text: 'The exact figure is 29.6 ml, but bars use 30. Choose which one you see in Settings.' },
      { title: 'Jigger', text: 'A double cup for measuring. Most hold 1 oz on one side and 2 oz on the other, with lines for the parts between.' },
      { title: 'Barspoon and teaspoon', tag: '5 ml', text: 'Both count as about a sixth of an ounce here. Barspoons differ, so check yours once with water.' },
      { title: 'Tablespoon', tag: '15 ml', text: 'Half an ounce. Three teaspoons make one.' },
      { title: 'Cup', tag: '240 ml', text: 'Eight ounces. The syrup recipes work with any cup, as long as you use the same one for everything.' },
      { title: 'Dash', text: 'One firm shake of a bitters bottle, a little under a milliliter. Some 30 dashes make an ounce.' },
      { title: 'Parts', text: 'A ratio such as 2 : 1 : 1 works in any size. Make a part one ounce for one drink, or one cup for a pitcher.' },
      { title: 'Juice from one fruit', text: 'Roll it first, and squeeze it at room temperature. About:', points: ['Lime: 1 oz (30 ml)', 'Lemon: 1½ oz (45 ml)', 'Orange: 2½ oz (75 ml)', 'Grapefruit: 6 oz (180 ml)'] },
    ],
  },
  {
    id: 'keeping',
    title: 'How long things keep',
    summary: 'What goes in the fridge, and for how long',
    entries: [
      { title: 'Lime juice', tag: 'Today', text: 'It is at its best in the first hours, and dull by the next day.' },
      { title: 'Lemon juice', tag: '1 to 2 days', text: 'It holds up a little better than lime. Keep it cold and closed.' },
      { title: 'Freeze what is left', text: 'Pour juice into an ice cube tray. The cubes are good for a few months, and thaw in minutes.' },
      { title: 'Syrups', tag: '1 to 4 weeks', text: 'In a clean, closed bottle in the fridge. Those with fruit go first. Cloudy or fizzy means it is time to throw it out. Each recipe under Syrups to make has its own time.' },
      { title: 'Vermouth', tag: '1 to 2 months', adults: true, text: 'It is wine, so keep it in the fridge once it is open. Dry vermouth fades sooner than sweet.' },
      { title: 'Fino sherry', tag: 'About a week', adults: true, text: 'The most delicate bottle of all. Treat it like an open white wine.' },
      { title: 'Sparkling wine', tag: '1 to 3 days', adults: true, text: 'Only with a proper stopper, and cold. It loses some fizz each time you open it.' },
      { title: 'Cream liqueur', tag: 'See the label', adults: true, text: 'The date on the bottle counts. Keep it cool, and throw it out if it is lumpy or smells sour.' },
      { title: 'Spirits, liqueurs and bitters', tag: 'Years', adults: true, text: 'Closed, out of the sun, at room temperature. A bottle that is nearly empty loses its scent faster.' },
      { title: 'Soda, tonic and ginger beer', tag: 'Today', text: 'Small bottles beat large ones, because the fizz is gone soon after opening.' },
      { title: 'Mint and basil', tag: 'About a week', text: 'Stand mint in a glass of water in the fridge, with a bag over the leaves. Basil turns black in the cold, so leave it on the counter.' },
    ],
  },
  {
    id: 'party',
    title: 'Host a party',
    summary: 'How much to buy, and what to do before',
    entries: [
      { title: 'Two or three drinks, not ten', text: 'Pick one with bubbles, one that is sour and one without alcohol. Plan a party suggests them from your bar, works out the shopping, and makes a menu that guests can scan.' },
      { title: 'How many drinks', text: 'People often plan two drinks for each guest in the first hour and one for every hour after. Not everyone drinks that much, and leftovers keep.', adults: true },
      { title: 'How much ice', tag: '1 to 2 lb each', text: 'That is half a kilo to a kilo for each guest, and more on a hot day or to cool bottles. It always runs out first.' },
      { title: 'Make a pitcher', text: 'Every drink here has a pitcher size, with the right amount of water. Leave out bubbles and ice until you pour.' },
      { title: 'Do it the day before', text: 'Syrups, clean glasses, ice, and a full fridge. Squeeze the lemons and limes on the day itself.' },
      { title: 'Water in sight', text: 'Put out a jug and glasses where nobody has to ask for them.' },
      { title: 'Something good without alcohol', text: 'Give it the same glass and the same care, and it will be the first jug that is empty.', drinks: ['mint-lime-cooler', 'pomegranate-mule', 'hibiscus-sour'] },
      { title: 'Ways home', text: 'Know the number of a taxi, and offer the sofa before anyone has to ask.', adults: true },
    ],
  },
  {
    id: 'words',
    title: 'Bar words',
    summary: 'Neat, up, on the rocks and the rest',
    adults: true,
    entries: [
      { title: 'Neat', text: 'Straight from the bottle into the glass. No ice, nothing cooled.' },
      { title: 'Up', text: 'Chilled with ice, then strained into a glass without any, usually one with a stem.', drinks: ['manhattan', 'daiquiri'] },
      { title: 'On the rocks', text: 'Over ice.' },
      { title: 'Twist', text: 'A strip of citrus peel, squeezed over the drink for its oil.' },
      { title: 'Dry', text: 'Not sweet. In a Martini, it means less vermouth.' },
      { title: 'Wet', text: 'A Martini with more vermouth.', drinks: ['fifty-fifty-martini'] },
      { title: 'Dirty', text: 'With some brine from the olive jar.' },
      { title: 'Perfect', text: 'Half sweet and half dry vermouth, not a compliment.', drinks: ['perfect-manhattan'] },
      { title: 'Float', text: 'Poured gently on top, so it stays there.', drinks: ['new-york-sour'] },
      { title: 'Rinse', text: 'A glass wetted inside with something strong, which is then poured out. Only the scent stays.', drinks: ['sazerac'] },
      { title: 'Back', text: 'A small glass of something else on the side, such as water or pickle juice.' },
      { title: 'Proof', text: 'In the United States, twice the percentage: 80 proof is 40% alcohol.' },
    ],
  },
  {
    id: 'sensible',
    title: 'Drink sensibly',
    summary: 'Standard drinks, and where to get help',
    entries: [
      { title: 'What a standard drink is', text: 'In the United States it is 14 grams of pure alcohol: 1½ oz of spirit at 40%, 5 oz of wine at 12%, or 12 oz of beer at 5%. The UK counts 8 gram units and Australia 10 grams. Choose yours in Settings.' },
      { title: 'About the numbers here', text: 'Strength and standard drinks are estimates from typical bottles. Never use this app to decide whether it is safe or legal to drive.' },
      { title: 'Go slowly', text: 'Eat first, have water between drinks, and stop early. Sweet and tropical drinks hide their strength.' },
      { title: 'When not to drink', text: 'If you are driving, pregnant, under the legal age, or taking medicine that does not mix with alcohol. Every zero-proof recipe here is made to stand on its own.' },
      { title: 'Allergies', text: 'Orgeat and amaretto are made with nuts or taste of them, some recipes use raw egg or dairy, and Worcestershire sauce contains fish. Check your labels.' },
      { title: 'Help and advice', text: 'Free and confidential:', points: ['United States: 1-800-662-4357, all day, every day', 'United Kingdom: 0300 123 1110', 'Australia: 1800 250 015, all day, every day'] },
    ],
  },
];

/** In the order they are shown: how to begin, how to do it, and good to know. */
const ORDER = ['bottles', 'tools', 'techniques', 'ratios', 'fixes', 'syrups', 'measures', 'glasses', 'keeping', 'party', 'words', 'zero-proof', 'history', 'sensible'];

/** The guides that suit what is on show. Help with drinking stays, except in the edition without any. */
export const guidesFor = (zero: boolean): Guide[] =>
  GUIDES.filter((g) => !(zero && g.adults) && !(__ZERO_EDITION__ && g.id === 'sensible'))
    .map((g) => (zero ? { ...g, entries: g.entries.filter((e) => !e.adults) } : g))
    .sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
