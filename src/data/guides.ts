// ============================================================================
// GUIDES (the Learn tab)
// Short, practical reference. Each guide is a list of entries, so the screen can
// draw them all the same way.
// ============================================================================
import { GLASSES } from './glassware';

export interface Entry {
  title: string;
  text: string;
  /** Optional ingredient or step list. */
  points?: string[];
  /** Short fact shown beside the title. */
  tag?: string;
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
      { title: 'Sour', tag: '2 : ¾ : ¾', text: 'Two parts spirit, three quarters citrus, three quarters syrup. Daiquiri, Gimlet, Whiskey Sour. Some bars pour 2 : 1 : 1, which is bigger and a little sharper.' },
      { title: 'Daisy', tag: '2 : ¾ : ¾', text: 'A sour sweetened with liqueur in place of syrup. Margarita, Sidecar. It tastes drier, because orange liqueur has under half the sugar of simple syrup.' },
      { title: 'Collins and fizz', tag: '2 : 1 : ¾ : 3', text: 'A sour made long with soda. Citrus goes up a little because the soda thins it.' },
      { title: 'Highball', tag: '1 : 3', text: 'One part spirit to about three parts mixer. Go 1 : 2½ with tonic, or 1 : 4 for something light.' },
      { title: 'Old Fashioned', tag: '8 : 1', text: 'Two ounces of spirit, a quarter ounce of rich syrup and two dashes of bitters.' },
      { title: 'Manhattan', tag: '2 : 1', text: 'Two parts spirit to one part vermouth, with bitters. Rob Roy and Black Manhattan change one bottle each.' },
      { title: 'Martini', tag: '5 : 1', text: 'Gin or vodka with a little dry vermouth. It started near 2 : 1, and equal parts still makes a lovely drink.' },
      { title: 'Negroni', tag: '1 : 1 : 1', text: 'Spirit, bitter liqueur and sweet vermouth in equal parts.' },
      { title: 'Spritz', tag: '3 : 2 : 1', text: 'Three parts sparkling wine, two parts aperitif, one part soda.' },
      { title: 'Four equal parts', tag: '1 : 1 : 1 : 1', text: 'Spirit, two liqueurs and citrus. Last Word, Paper Plane.' },
    ],
  },
  {
    id: 'history',
    title: 'A short history',
    summary: 'From punch bowls to the craft revival',
    adults: true,
    entries: [
      { title: 'Punch', tag: '1600s', text: 'Sailors and traders came home from India with a shared bowl of spirit, citrus, sugar, water and spice. Every sour is a small punch.' },
      { title: 'The first “cocktail”', tag: '1806', text: 'A New York newspaper explained the word to a puzzled reader: spirits of any kind, sugar, water and bitters. Today that is an Old Fashioned.' },
      { title: 'The first bar guide', tag: '1862', text: 'Jerry Thomas printed the recipes bartenders had kept to themselves, with sours, juleps, crustas and the Champagne Cocktail.' },
      { title: 'Vermouth arrives', tag: '1880s', text: 'Italian and French vermouth changed everything. The Manhattan and the Martinez are both in print by 1884, and the Martini follows.' },
      { title: 'Prohibition', tag: '1920 to 1933', text: 'With American bars closed, drinkers and bartenders went to Havana, Paris and London. The Sidecar, Mary Pickford, Monkey Gland and Boulevardier belong to those years.' },
      { title: 'Tiki', tag: '1934', text: 'Donn Beach mixed several rums with citrus and spice in Hollywood. Victor Bergeron answered with the Mai Tai in 1944.' },
      { title: 'Vodka', tag: '1940s on', text: 'The Moscow Mule introduced Americans to vodka in 1941. By the 1970s drinks were sweeter, brighter and often made from a mix.' },
      { title: 'The revival', tag: '1980s on', text: 'Dick Bradsell in London and a new generation in New York went back to fresh juice and careful measuring. The Bramble, Cosmopolitan and Penicillin are theirs.' },
    ],
  },
  {
    id: 'zero-proof',
    title: 'Without alcohol',
    summary: 'What to use in its place',
    entries: [
      { title: 'What is missing', text: 'Alcohol carries aroma, adds a little burn and makes a drink feel full. Leave it out and something else has to do each of those jobs.' },
      { title: 'Bite', text: 'Fresh ginger, chili or a splash of cider vinegar catches the back of the throat, so you sip and do not gulp.', points: ['Raspberry Shrub', 'Spicy Pineapple Cooler', 'Ginger Lime Mule'] },
      { title: 'Grip', text: 'Strong tea, hibiscus and pomegranate contain tannin. It dries the mouth as oak and red wine do. Brew the tea double strength.', points: ['Hibiscus Sour', 'Black Tea Sour', 'Pomegranate Mule'] },
      { title: 'Bitterness', text: 'Tonic, grapefruit and coffee stop a drink from tasting like a soda. This is what most alcohol-free drinks lack.', points: ['Bitter Orange Spritz', 'Garden Tonic', 'Espresso Tonic'] },
      { title: 'Body', text: 'Egg white, fruit purée, honey or cream of coconut gives weight. A pinch of salt helps more than another spoon of sugar.', points: ['Mango Lime Fizz', 'Orange Blossom Fizz', 'Coconut Limeade'] },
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
      { title: 'Shake', tag: '12 seconds', text: 'For anything with juice, cream or egg. Fill the shaker with ice and shake hard, end to end, until the outside frosts.' },
      { title: 'Stir', tag: '30 seconds', text: 'For drinks without juice, cream or egg. Stirring keeps them clear and silky. Slide the spoon around the wall of the glass without churning.' },
      { title: 'Dry shake', tag: '15 seconds', text: 'Shake egg white without ice first to build foam, then add ice and shake again to chill. Hold the lid firmly: pressure builds.' },
      { title: 'Build', text: 'Make the drink in the glass you will serve it in. Add bubbles last and stir once, gently.' },
      { title: 'Muddle', text: 'Press mint softly, just enough to smell it. Press fruit, cucumber and basil firmly.' },
      { title: 'Double-strain', text: 'Pour through the shaker’s strainer and a fine sieve together. It catches ice chips, seeds and leaf fragments.' },
      { title: 'Express a peel', text: 'Hold a strip of peel over the drink, skin side down, and pinch. The fine spray of oil is most of the aroma. Avoid the white pith.' },
      { title: 'Rim a glass', text: 'Wet only the outside edge with citrus, then roll it in salt or sugar. Do half the rim so there is a choice.' },
      { title: 'Layer', text: 'Sweet liquids are dense and sink; light ones, such as cream, float. Pour slowly over the back of a spoon that touches the surface.' },
      { title: 'Blend', tag: '20 seconds', text: 'About one cup of crushed ice per drink. Start slow, finish fast, and serve at once.' },
    ],
  },
  {
    id: 'syrups',
    title: 'Syrups to make',
    summary: 'Better than bottled, ready in minutes',
    entries: [
      { title: 'Simple syrup', tag: 'Keeps 1 month', text: 'Stir until clear. Warm water is quicker, but boiling is not needed.', points: ['1 cup sugar', '1 cup water'] },
      { title: 'Demerara syrup', tag: 'Keeps 3 months', text: 'Warm gently until dissolved. The extra sugar makes it richer and helps it keep.', points: ['2 cups demerara or other raw sugar', '1 cup water'] },
      { title: 'Honey syrup', tag: 'Keeps 2 weeks', text: 'Stir together until smooth. Never use honey neat in a shaker; it sticks to the ice.', points: ['1 cup honey', '1 cup hot water'] },
      { title: 'Grenadine', tag: 'Keeps 3 weeks', text: 'Warm until the sugar dissolves, cool, then add the flower water.', points: ['1 cup unsweetened pomegranate juice', '1 cup sugar', '2 drops orange flower water, optional'] },
      { title: 'Ginger syrup', tag: 'Keeps 2 weeks', text: 'Simmer 5 minutes, steep for 30 minutes, then strain and press the ginger.', points: ['4 oz fresh ginger, finely chopped', '1 cup sugar', '1 cup water'] },
      { title: 'Cinnamon syrup', tag: 'Keeps 1 month', text: 'Simmer 5 minutes, leave to steep until cool, then strain.', points: ['4 cinnamon sticks, broken', '1 cup sugar', '1 cup water'] },
      { title: 'Raspberry syrup', tag: 'Keeps 2 weeks', text: 'Simmer 5 minutes, mash and strain through a fine sieve.', points: ['1 cup raspberries', '1 cup sugar', '1 cup water'] },
      { title: 'Passion fruit syrup', tag: 'Keeps 1 week', text: 'Stir together. No cooking, so it stays bright.', points: ['1 cup passion fruit purée', '1 cup simple syrup'] },
      { title: 'Quick orgeat', tag: 'Contains nuts', text: 'Warm gently until dissolved, then cool and add the flavorings. Keeps 1 week. Shake before use.', points: ['1 cup unsweetened almond milk', '1½ cups sugar', '¼ tsp orange flower water', '2 drops almond extract'] },
      { title: 'Cream of coconut', tag: 'Keeps 1 week', text: 'Warm until smooth and cool before using. It sets in the fridge, so stand the jar in warm water.', points: ['1 can full-fat coconut milk (13½ oz)', '1½ cups sugar', 'Pinch of salt'] },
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

/** The guides that suit what is on show. Help with drinking stays, except in the edition without any. */
export const guidesFor = (zero: boolean): Guide[] => GUIDES.filter((g) => !(zero && g.adults) && !(__ZERO_EDITION__ && g.id === 'sensible'));
