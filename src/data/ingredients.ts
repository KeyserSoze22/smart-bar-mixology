// ============================================================================
// INGREDIENT REGISTRY
// One entry per ingredient, described by STYLE and never by brand. Example products are in
// brands.ts.
//
// Strengths are typical for the style; bottles vary. Sugar and acid are
// approximate grams per US fluid ounce and feed the balance meter only.
//
// Workflow for adding one: add it here, then use its id in a recipe. The unit
// tests fail if a recipe uses an unknown id, a substitute does not exist, or a
// brand name slips into the text.
// ============================================================================
import type { Aisle, Ingredient, IngredientId, OwnItem, Role } from './types';

type Extra = Partial<Omit<Ingredient, 'name' | 'aisle' | 'abv'>>;

/** Builders: each fills in the usual defaults for its shelf. */
const make =
  (aisle: Aisle, role: Role, defaults: Extra = {}) =>
  (name: string, abv: number, extra: Extra = {}): Ingredient => ({ name, aisle, role, abv, ...defaults, ...extra });

const spirit = make('spirits', 'base', { packOz: 25.4, pack: 'bottle' });
const liqueur = make('liqueurs', 'modifier', { packOz: 25.4, pack: 'bottle' });
const bitter = make('liqueurs', 'bitter', { packOz: 25.4, pack: 'bottle' });
const wine = make('wine', 'modifier', { packOz: 25.4, pack: 'bottle' });
const bitters = make('bitters', 'accent', { packOz: 4, pack: 'bottle' });
const syrup = make('syrups', 'sweet', { packOz: 12, pack: 'bottle' });
const mixer = make('mixers', 'length', { packOz: 33.8, pack: 'bottle' });
const juice = make('fresh', 'length');
const fresh = make('fresh', 'accent');
const pantry = make('pantry', 'accent');

export const INGREDIENTS = {
  // --- Spirits -------------------------------------------------------------
  vodka: spirit('Vodka', 40, { about: 'Any clean, unflavored vodka. Texture matters more than price in mixed drinks.' }),
  'citrus-vodka': spirit('Citrus vodka', 38, { about: 'Vodka infused with lemon peel.', subs: ['vodka'] }),
  'vanilla-vodka': spirit('Vanilla vodka', 38, { about: 'Vodka infused with vanilla bean.', subs: ['vodka'] }),
  gin: spirit('London dry gin', 43, { say: 'gin', about: 'Juniper-forward and dry. The default gin for almost every classic.' }),
  'white-rum': spirit('White rum', 40, { about: 'Light, dry and lightly aged, then filtered clear.', subs: ['gold-rum'] }),
  'gold-rum': spirit('Aged gold rum', 40, { say: 'gold rum', about: 'A few years in oak: vanilla, dried fruit, light spice.', subs: ['dark-rum', 'white-rum'] }),
  'dark-rum': spirit('Dark rum', 42, { about: 'Rich and molasses-heavy, for depth and for floating on top.', subs: ['gold-rum'] }),
  'overproof-rum': spirit('Overproof rum', 63, { about: 'Very strong. Use small amounts and keep it away from flames.', subs: ['dark-rum'] }),
  'agricole-rum': spirit('Agricole rum', 45, { about: 'Made from fresh cane juice: grassy and dry.', subs: ['cachaca', 'white-rum'] }),
  cachaca: spirit('Cachaça', 40, { about: 'Brazilian cane-juice spirit, fresh and slightly funky.', subs: ['agricole-rum', 'white-rum'] }),
  tequila: spirit('Blanco tequila', 40, { say: 'tequila', about: 'Look for “100% agave” on the label.', subs: ['reposado'] }),
  reposado: spirit('Reposado tequila', 40, { about: 'Rested in oak for 2 to 12 months. Look for “100% agave”.', subs: ['tequila'] }),
  mezcal: spirit('Mezcal', 43, { about: 'Agave spirit from pit-roasted hearts, so it is smoky.', subs: ['reposado'] }),
  bourbon: spirit('Bourbon', 45, { about: 'Corn-led American whiskey with caramel and vanilla.', subs: ['rye'] }),
  rye: spirit('Rye whiskey', 45, { about: 'Drier and spicier than bourbon.', subs: ['bourbon'] }),
  'irish-whiskey': spirit('Irish whiskey', 40, { about: 'Light, smooth and usually triple distilled.', subs: ['blended-scotch', 'bourbon'] }),
  'blended-scotch': spirit('Blended Scotch', 40, { about: 'Malt and grain whisky blended for balance.', subs: ['irish-whiskey'] }),
  'smoky-scotch': spirit('Smoky single malt', 46, { about: 'A heavily peated island style. A little goes a long way.', subs: ['mezcal', 'blended-scotch'] }),
  cognac: spirit('Cognac or grape brandy', 40, { say: 'cognac', about: 'Oak-aged grape brandy. A VSOP grade is plenty for mixing.' }),
  pisco: spirit('Pisco', 42, { about: 'Unaged South American grape brandy, floral and clean.', subs: ['white-rum'] }),
  'apple-brandy': spirit('Apple brandy', 42, { about: 'Distilled from cider. Aged versions add baking spice.', subs: ['cognac'] }),
  absinthe: spirit('Absinthe', 60, { role: 'accent', about: 'Strong anise spirit, used by the drop or as a glass rinse.' }),

  // --- Liqueurs ------------------------------------------------------------
  'orange-liqueur': liqueur('Orange liqueur', 40, { sugar: 7.5, about: 'Triple sec or dry curaçao. Choose one near 40% for a drier drink.', subs: ['cognac-orange-liqueur'] }),
  'cognac-orange-liqueur': liqueur('Cognac-based orange liqueur', 40, { sugar: 7, about: 'Richer and rounder than triple sec.', subs: ['orange-liqueur'] }),
  'blue-curacao': liqueur('Blue curaçao', 24, { sugar: 8.5, about: 'Orange liqueur with color added.', subs: ['orange-liqueur'] }),
  'coffee-liqueur': liqueur('Coffee liqueur', 20, { sugar: 10, about: 'Sweet, with a rum or neutral base.' }),
  'irish-cream': liqueur('Irish cream liqueur', 17, { sugar: 6, role: 'cream', about: 'Whiskey, cream and cocoa. Refrigerate after opening.' }),
  'creme-de-cacao': liqueur('Crème de cacao', 22, { sugar: 11, about: 'Chocolate liqueur. White for pale drinks, dark for richer ones.' }),
  'creme-de-menthe': liqueur('Crème de menthe', 22, { sugar: 11, about: 'Peppermint liqueur, in white or green.' }),
  'peach-liqueur': liqueur('Peach liqueur', 20, { sugar: 8, about: 'Peach schnapps works; a fruit-based liqueur is less sharp.', subs: ['apricot-liqueur'] }),
  'apricot-liqueur': liqueur('Apricot liqueur', 24, { sugar: 8, subs: ['peach-liqueur'] }),
  'banana-liqueur': liqueur('Banana liqueur', 22, { sugar: 9 }),
  'blackberry-liqueur': liqueur('Blackberry liqueur', 18, { sugar: 11, about: 'Often sold as crème de mûre.', subs: ['cassis', 'raspberry-liqueur'] }),
  'raspberry-liqueur': liqueur('Black raspberry liqueur', 17, { sugar: 10, subs: ['blackberry-liqueur', 'cassis'] }),
  cassis: liqueur('Crème de cassis', 17, { sugar: 13, about: 'Blackcurrant liqueur, tart and deep.', subs: ['blackberry-liqueur'] }),
  'elderflower-liqueur': liqueur('Elderflower liqueur', 20, { sugar: 5.5, about: 'Floral with pear and lychee notes.' }),
  'maraschino-liqueur': liqueur('Maraschino liqueur', 32, { sugar: 10, about: 'Dry, nutty cherry-stone liqueur. Not the syrup from a cherry jar.' }),
  'walnut-liqueur': liqueur('Walnut liqueur', 26, { sugar: 9, about: 'Dark, spiced and bittersweet, made from green walnuts.', subs: ['amaro'] }),
  'cherry-liqueur': liqueur('Cherry liqueur', 24, { sugar: 9, about: 'Dark, red cherry liqueur, also sold as cherry brandy.' }),
  'violet-liqueur': liqueur('Violet liqueur', 20, { sugar: 9, about: 'Sold as crème de violette. Floral, so measure carefully.' }),
  'passionfruit-liqueur': liqueur('Passion fruit liqueur', 18, { sugar: 8, subs: ['peach-liqueur'] }),
  'coconut-rum': liqueur('Coconut rum liqueur', 21, { sugar: 5.5 }),
  amaretto: liqueur('Amaretto', 25, { sugar: 8.5, about: 'Almond-flavored liqueur.' }),
  'green-herbal': liqueur('Green herbal liqueur', 55, { sugar: 7.5, about: 'Strong alpine style with mint, thyme and spice.', subs: ['yellow-herbal'] }),
  'yellow-herbal': liqueur('Yellow herbal liqueur', 42, { sugar: 9, about: 'The softer, honeyed alpine style.', subs: ['honey-herbal', 'green-herbal'] }),
  'honey-herbal': liqueur('Honeyed herbal liqueur', 40, { sugar: 8, about: 'French monastery style: honey, saffron and baking spice.', subs: ['yellow-herbal'] }),
  'scotch-honey-liqueur': liqueur('Honeyed Scotch liqueur', 40, { sugar: 9, about: 'Scotch sweetened with heather honey and spice.' }),
  'allspice-liqueur': liqueur('Allspice liqueur', 22, { sugar: 9, role: 'accent', about: 'Also called allspice or pimento dram. Intense.' }),
  falernum: liqueur('Falernum', 11, { sugar: 12, role: 'sweet', about: 'Lime, almond, ginger and clove. Sold as a liqueur or a syrup.', subs: ['orgeat'] }),
  'fruit-cup': liqueur('Gin-based fruit cup', 25, { sugar: 4, role: 'base', about: 'Amber, bittersweet summer liqueur with spice and citrus.' }),
  'red-aperitivo': bitter('Red bitter aperitivo', 24, { sugar: 7, about: 'Bright red, properly bitter, with orange peel.', subs: ['orange-aperitivo'] }),
  'orange-aperitivo': bitter('Orange aperitivo', 11, { sugar: 7, about: 'The lighter, sweeter, low-strength style.', subs: ['red-aperitivo'] }),
  'gentian-aperitif': bitter('Gentian aperitif', 18, { sugar: 5, about: 'Yellow, earthy and floral-bitter.' }),
  amaro: bitter('Amber amaro', 32, { sugar: 6, about: 'A lighter Italian amaro with orange and honey.', subs: ['dark-amaro'] }),
  'dark-amaro': bitter('Dark amaro', 30, { sugar: 8, about: 'Fuller and cola-like, with bitter herbs.', subs: ['amaro'] }),
  fernet: bitter('Fernet', 39, { sugar: 2.5, about: 'Very bitter and minty. Measure in quarter ounces.', subs: ['dark-amaro'] }),

  // --- Wine and beer -------------------------------------------------------
  'dry-vermouth': wine('Dry vermouth', 18, { sugar: 0.9, about: 'Refrigerate after opening and use within a month or two.', subs: ['fino-sherry'] }),
  'sweet-vermouth': wine('Sweet vermouth', 16, { sugar: 4.5, about: 'Red and spiced. Refrigerate after opening.' }),
  'blanc-vermouth': wine('Blanc vermouth', 16, { sugar: 4, about: 'Clear but sweet, with vanilla and herbs.', subs: ['blanc-aperitif'] }),
  'blanc-aperitif': wine('Blanc aperitif wine', 17, { sugar: 3, about: 'Wine with citrus liqueur and a hint of quinine.', subs: ['blanc-vermouth'] }),
  'fino-sherry': wine('Fino sherry', 15, { sugar: 0.1, about: 'Bone dry and saline. Drink within a week or two of opening.', subs: ['dry-vermouth'] }),
  port: wine('Port', 20, { sugar: 3, about: 'Sweet, strong red wine. Ruby is fruity, tawny is nutty.', subs: ['sweet-vermouth'] }),
  'amontillado-sherry': wine('Amontillado sherry', 18, { sugar: 0.3, about: 'Dry and nutty.', subs: ['fino-sherry'] }),
  'sparkling-wine': wine('Dry sparkling wine', 12, { say: 'sparkling wine', sugar: 0.3, acid: 0.2, role: 'length', about: 'Any brut style: prosecco, cava, crémant or champagne.' }),
  'red-wine': wine('Dry red wine', 13.5, { sugar: 0.1, acid: 0.2, role: 'base', about: 'Fruity and low in tannin.' }),
  'white-wine': wine('Dry white wine', 12.5, { sugar: 0.1, acid: 0.2, role: 'base', about: 'Crisp and unoaked.' }),
  stout: wine('Dry stout', 4.5, { sugar: 0.6, role: 'length', packOz: 12, pack: 'can' }),
  lager: wine('Pale lager', 4.5, { sugar: 0.3, role: 'base', packOz: 12, pack: 'can' }),

  // --- Bitters -------------------------------------------------------------
  'aromatic-bitters': bitters('Aromatic bitters', 45, { about: 'Clove, cinnamon and gentian. The one bottle to own first.' }),
  'orange-bitters': bitters('Orange bitters', 35, { subs: ['aromatic-bitters'] }),
  'creole-bitters': bitters('Creole-style bitters', 35, { about: 'Lighter, with anise and cherry.', subs: ['aromatic-bitters'] }),

  // --- Fresh juice and fruit -----------------------------------------------
  'lime-juice': juice('Lime juice', 0, { role: 'sour', sugar: 0.5, acid: 1.8, from: { id: 'lime', perPieceOz: 1 }, subs: ['lemon-juice'], about: 'Squeeze it the same day. Bottled juice tastes cooked.' }),
  'lemon-juice': juice('Lemon juice', 0, { role: 'sour', sugar: 0.7, acid: 1.8, from: { id: 'lemon', perPieceOz: 1.5 }, subs: ['lime-juice'], about: 'Squeeze it the same day.' }),
  'orange-juice': juice('Orange juice', 0, { sugar: 2.6, acid: 0.24, from: { id: 'orange', perPieceOz: 2.5 } }),
  'grapefruit-juice': juice('Grapefruit juice', 0, { sugar: 2.2, acid: 0.7, from: { id: 'grapefruit', perPieceOz: 6 } }),
  'guava-nectar': juice('Guava nectar', 0, { sugar: 4, acid: 0.1, packOz: 32, pack: 'carton', about: 'Thick and sweet, sold in cartons.' }),
  'pineapple-juice': juice('Pineapple juice', 0, { sugar: 3.2, acid: 0.25, packOz: 32, pack: 'carton', about: 'Unsweetened. Fresh juice also gives a better foam.' }),
  'watermelon-juice': juice('Watermelon juice', 0, { sugar: 1.8, acid: 0.04, packOz: 48, pack: 'watermelon', about: 'Blend seedless watermelon and strain it. Use it the same day.' }),
  lime: fresh('Lime', 0),
  lemon: fresh('Lemon', 0),
  orange: fresh('Orange', 0),
  grapefruit: fresh('Grapefruit', 0),
  mint: fresh('Mint', 0, { packOz: 30, pack: 'bunch' }),
  basil: fresh('Basil', 0, { packOz: 30, pack: 'bunch', subs: ['mint'] }),
  rosemary: fresh('Rosemary', 0, { packOz: 10, pack: 'bunch' }),
  cucumber: fresh('Cucumber', 0, { packOz: 24, pack: 'cucumber' }),
  jalapeno: fresh('Jalapeño', 0, { packOz: 12, pack: 'pepper' }),
  strawberry: fresh('Strawberries', 0, { role: 'sweet', packOz: 18, pack: 'punnet' }),
  blueberry: fresh('Blueberries', 0, { role: 'sweet', packOz: 100, pack: 'punnet' }),
  'peach-puree': fresh('White peach purée', 0, { role: 'sweet', sugar: 3, acid: 0.15, packOz: 16, pack: 'pouch' }),
  'mango-puree': fresh('Mango purée', 0, { role: 'sweet', sugar: 4, acid: 0.15, packOz: 16, pack: 'pouch', about: 'Blend ripe or thawed mango until smooth.' }),
  'dragonfruit-puree': fresh('Dragon fruit purée', 0, { role: 'sweet', sugar: 2.6, acid: 0.1, packOz: 14, pack: 'pouch', about: 'Use the red-fleshed fruit for the vivid color.' }),
  'passionfruit-puree': fresh('Passion fruit purée', 0, { role: 'sour', sugar: 3.2, acid: 0.8, packOz: 14, pack: 'pouch' }),
  'egg-white': fresh('Egg white', 0, { role: 'cream', packOz: 12, pack: 'dozen eggs', about: 'Use pasteurized if you are cautious. Chickpea-can liquid (aquafaba) works too.' }),
  egg: fresh('Whole egg', 0, { say: 'egg', role: 'cream', packOz: 12, pack: 'dozen eggs', about: 'Use pasteurized if you are cautious.' }),

  // --- Mixers --------------------------------------------------------------
  'soda-water': mixer('Soda water', 0, { about: 'Very cold and freshly opened keeps the bubbles.' }),
  tonic: mixer('Tonic water', 0, { sugar: 2.6, acid: 0.1 }),
  cola: mixer('Cola', 0, { sugar: 3.2, acid: 0.05 }),
  'ginger-beer': mixer('Ginger beer', 0, { sugar: 3.3, acid: 0.06, about: 'Spicier than ginger ale. Check the label: some are alcoholic.', subs: ['ginger-ale'] }),
  'ginger-ale': mixer('Ginger ale', 0, { sugar: 2.7, acid: 0.05, subs: ['ginger-beer'] }),
  'lemon-lime-soda': mixer('Lemon-lime soda', 0, { sugar: 3.2, acid: 0.05 }),
  'grapefruit-soda': mixer('Grapefruit soda', 0, { sugar: 3, acid: 0.1, about: 'Or mix equal parts grapefruit juice and soda with a little syrup.' }),
  'root-beer': mixer('Root beer', 0, { sugar: 3.6 }),
  'cranberry-juice': mixer('Cranberry juice', 0, { sugar: 3.5, acid: 0.3, about: 'Juice drink, not the unsweetened concentrate.' }),
  'tomato-juice': mixer('Tomato juice', 0, { sugar: 1, acid: 0.12 }),
  'apple-cider': mixer('Cloudy apple juice', 0, { sugar: 3.2, acid: 0.15, about: 'Fresh-pressed and non-alcoholic.' }),
  'pomegranate-juice': mixer('Pomegranate juice', 0, { sugar: 3.7, acid: 0.3, about: 'Pure juice, unsweetened. It has the grip of red wine.' }),
  'white-grape-juice': mixer('White grape juice', 0, { sugar: 4.6, acid: 0.15, about: 'Pure juice, not from concentrate if you can find it.' }),
  'black-tea': mixer('Black tea, chilled', 0, { say: 'chilled black tea', packOz: 128, pack: 'box of tea bags', about: 'Brew double strength, then chill.' }),
  'green-tea': mixer('Green tea, chilled', 0, { say: 'chilled green tea', packOz: 128, pack: 'box of tea bags', subs: ['black-tea'], about: 'Brew 3 minutes in water just off the boil, then chill. Longer turns it bitter.' }),
  'hibiscus-tea': mixer('Hibiscus tea, chilled', 0, { say: 'chilled hibiscus tea', acid: 0.1, packOz: 128, pack: 'box of tea bags', about: 'Dried hibiscus flowers: deep red, tart and dry. Brew it strong, then chill.' }),
  'hot-coffee': mixer('Hot coffee', 0, { packOz: 160, pack: 'bag of coffee' }),
  espresso: mixer('Espresso', 0, { packOz: 60, pack: 'bag of coffee', subs: ['cold-brew'], about: 'Freshly pulled gives the best foam.' }),
  'cold-brew': mixer('Cold brew coffee', 0, { subs: ['espresso'] }),
  water: mixer('Water', 0, { staple: true }),

  // --- Syrups --------------------------------------------------------------
  'simple-syrup': syrup('Simple syrup', 0, { sugar: 18, staple: true, about: 'Equal parts sugar and water. See the syrup recipes in Learn.' }),
  'demerara-syrup': syrup('Demerara syrup', 0, { sugar: 26, about: 'Two parts raw sugar to one part water.', subs: ['simple-syrup'] }),
  'honey-syrup': syrup('Honey syrup', 0, { sugar: 17, about: 'Equal parts honey and warm water.', subs: ['agave', 'simple-syrup'] }),
  agave: syrup('Agave nectar', 0, { sugar: 28, about: 'Sweeter than simple syrup, so use less.', subs: ['honey-syrup', 'simple-syrup'] }),
  grenadine: syrup('Grenadine', 0, { sugar: 20, acid: 0.2, about: 'Real grenadine is pomegranate syrup.', subs: ['raspberry-syrup'] }),
  orgeat: syrup('Orgeat', 0, { sugar: 18, about: 'Almond syrup with orange flower water. Contains nuts.' }),
  'maple-syrup': syrup('Maple syrup', 0, { sugar: 26, about: 'The real one, dark if possible.', subs: ['demerara-syrup', 'honey-syrup'] }),
  'ginger-syrup': syrup('Ginger syrup', 0, { sugar: 18, subs: ['honey-syrup'] }),
  'vanilla-syrup': syrup('Vanilla syrup', 0, { sugar: 18, subs: ['simple-syrup'] }),
  'cinnamon-syrup': syrup('Cinnamon syrup', 0, { sugar: 18, subs: ['demerara-syrup'] }),
  'raspberry-syrup': syrup('Raspberry syrup', 0, { sugar: 17, acid: 0.2, subs: ['grenadine'] }),
  'passionfruit-syrup': syrup('Passion fruit syrup', 0, { sugar: 17, acid: 0.4 }),
  'cream-of-coconut': syrup('Cream of coconut', 0, { sugar: 16, packOz: 15, pack: 'can', about: 'Sweetened. Not the same as coconut cream or coconut milk.' }),
  'chocolate-sauce': syrup('Chocolate sauce', 0, { sugar: 18 }),

  // --- Dairy ---------------------------------------------------------------
  cream: make('dairy', 'cream')('Heavy cream', 0, { packOz: 16, pack: 'carton' }),
  milk: make('dairy', 'cream')('Whole milk', 0, { sugar: 1.4, packOz: 32, pack: 'carton' }),
  butter: make('dairy', 'cream')('Unsalted butter', 0, { packOz: 8, pack: 'pack' }),
  'vanilla-ice-cream': make('dairy', 'cream')('Vanilla ice cream', 0, { packOz: 8, pack: 'tub' }),

  // --- Pantry --------------------------------------------------------------
  sugar: pantry('Sugar', 0, { role: 'sweet', staple: true }),
  'sugar-cube': pantry('Sugar cube', 0, { role: 'sweet', staple: true }),
  salt: pantry('Salt', 0, { staple: true }),
  pepper: pantry('Black pepper', 0, { staple: true }),
  'celery-salt': pantry('Celery salt', 0, { subs: ['salt'] }),
  'chili-lime-salt': pantry('Chili-lime salt', 0, { subs: ['salt'], about: 'Mix salt, mild chili powder and grated lime zest.' }),
  worcestershire: pantry('Worcestershire sauce', 0, { about: 'Contains anchovy. Vegan versions exist.' }),
  'hot-sauce': pantry('Hot pepper sauce', 0),
  horseradish: pantry('Prepared horseradish', 0),
  'cider-vinegar': pantry('Apple cider vinegar', 0, { role: 'sour', acid: 1.5, packOz: 16, pack: 'bottle', about: 'A small measure gives the bite that alcohol usually brings.' }),
  nutmeg: pantry('Nutmeg', 0, { about: 'Grate it whole, straight over the drink.' }),
  'cinnamon-stick': pantry('Cinnamon stick', 0),
  clove: pantry('Whole cloves', 0),
  'orange-flower-water': pantry('Orange flower water', 0),
} satisfies Record<string, Ingredient>;

// --- The person's own -------------------------------------------------------
/** What an own ingredient does in a drink if it is not like anything in the list. */
const TYPICAL: Record<Aisle, IngredientId> = {
  spirits: 'vodka', liqueurs: 'orange-liqueur', wine: 'dry-vermouth', bitters: 'aromatic-bitters', fresh: 'mint', mixers: 'tonic', syrups: 'simple-syrup', dairy: 'milk', pantry: 'nutmeg',
};
const OWN = new Map<string, { item: OwnItem; as: Ingredient }>();
/** Only for a moment after one was removed, for example in a recipe that is still being written. */
const GONE: Ingredient = { name: 'Removed ingredient', aisle: 'pantry', role: 'accent', abv: 0 };

/** The saved data calls this whenever the person's own ingredients change. */
export function setOwnItems(items: readonly OwnItem[]): void {
  OWN.clear();
  for (const item of items) {
    const { role, sugar, acid, packOz, pack } = ingredient(item.like ?? TYPICAL[item.aisle]);
    OWN.set(item.id, { item, as: { name: item.name, say: item.name, aisle: item.aisle, abv: item.abv, role, sugar, acid, packOz, pack } });
  }
}
export const isIngredient = (id: string): boolean => Object.hasOwn(INGREDIENTS, id) || OWN.has(id);
/** The built-in ingredient that the rules for this one come from: allergens, colors, spirit. */
export const kindOf = (id: string): IngredientId => (OWN.get(id)?.item.like ?? id) as IngredientId;
/** Own ingredients that can take the place of a built-in one. They never bring alcohol into a drink without it. */
export const standIns = (...ids: string[]): string[] =>
  [...OWN.values()].filter(({ item }) => item.like && ids.includes(item.like) && (item.abv === 0 || ids.every((id) => ingredient(id).abv > 0))).map(({ item }) => item.id);

/** Looks up any ingredient, built in or the person's own. */
export const ingredient = (id: string): Ingredient => {
  const found = (INGREDIENTS as Record<string, Ingredient>)[id] ?? OWN.get(id)?.as ?? (id.startsWith('x-') ? GONE : undefined);
  if (!found) throw new Error(`Unknown ingredient: ${id}`);
  return found;
};

export const AISLE_LABELS: Record<Aisle, string> = {
  spirits: 'Spirits',
  liqueurs: 'Liqueurs and amari',
  wine: 'Wine, vermouth and beer',
  bitters: 'Bitters',
  fresh: 'Fresh fruit, herbs and eggs',
  mixers: 'Mixers',
  syrups: 'Syrups',
  dairy: 'Dairy',
  pantry: 'Pantry',
};

/** Names that keep their capital in the middle of a sentence. */
const PROPER = /^(Irish|Scotch|London|Worcestershire|Creole|Cognac)/;

/** Ingredient name as it reads inside a sentence: "lime juice", "Irish whiskey". */
export const inSentence = (id: string): string => {
  const { name, say } = ingredient(id);
  if (say) return say;
  return PROPER.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1);
};

/** Sparkling drinks. Shaking one can burst the shaker, so they always go in last. */
const FIZZY: ReadonlySet<string> = new Set(['sparkling-wine', 'stout', 'lager', 'soda-water', 'tonic', 'cola', 'ginger-beer', 'ginger-ale', 'lemon-lime-soda', 'grapefruit-soda', 'root-beer']);
export const isFizzy = (id: string): boolean => FIZZY.has(kindOf(id)) || OWN.get(id)?.item.fizzy === true;
