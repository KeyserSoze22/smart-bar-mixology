// ============================================================================
// EXAMPLE BRANDS
// One or two well-known, easy to find products for each kind of bottle, so a beginner knows
// what to look for in the shop. Examples only: recipes always name the style, any bottle of
// that style will do, and no company pays for a place here.
//
// Rules: plain names, no logos, no praise, never in the name of a drink. Leave an ingredient
// out when a brand would not help. tests/unit/brands.test.ts checks that the bottle reader
// takes each name for the same ingredient, so an example cannot sit under the wrong one.
//
// Fetched after the first screen (src/components/brands.ts). Cosmic Zero gets the second list only.
// ============================================================================
import type { IngredientId } from './types';

type Examples = Partial<Record<IngredientId, string>>;

const WITH_ALCOHOL: Examples = __ZERO_EDITION__ ? {} : {
  // --- Spirits
  vodka: 'Tito’s, Absolut',
  'citrus-vodka': 'Absolut Citron, Ketel One Citroen',
  'vanilla-vodka': 'Absolut Vanilia, Smirnoff Vanilla',
  gin: 'Tanqueray, Beefeater',
  'white-rum': 'Bacardí Superior, Flor de Caña',
  'gold-rum': 'Appleton Estate, Mount Gay',
  'dark-rum': 'Goslings Black Seal, Myers’s',
  'overproof-rum': 'Wray & Nephew, Planteray OFTD',
  'agricole-rum': 'Rhum Clément, Neisson',
  cachaca: 'Leblon, Avuá',
  tequila: 'Espolòn Blanco, Casamigos Blanco',
  reposado: 'Espolòn Reposado, Don Julio Reposado',
  mezcal: 'Del Maguey Vida, Montelobos',
  bourbon: 'Buffalo Trace, Maker’s Mark',
  rye: 'Rittenhouse, Bulleit Rye',
  'irish-whiskey': 'Jameson, Bushmills',
  'blended-scotch': 'Johnnie Walker, Famous Grouse',
  'smoky-scotch': 'Laphroaig, Ardbeg',
  cognac: 'Hennessy, Pierre Ferrand',
  pisco: 'Capurro, Macchu Pisco',
  'apple-brandy': 'Laird’s, Boulard',
  absinthe: 'St. George Absinthe, Kübler',
  // --- Liqueurs and aperitifs
  'orange-liqueur': 'Cointreau, Combier',
  'cognac-orange-liqueur': 'Grand Marnier',
  'blue-curacao': 'Bols Blue',
  'coffee-liqueur': 'Kahlúa, Mr Black',
  'irish-cream': 'Baileys, Carolans',
  'creme-de-cacao': 'Tempus Fugit Cacao, Giffard Cacao',
  'creme-de-menthe': 'Tempus Fugit Menthe, Giffard Menthe',
  'peach-liqueur': 'Mathilde Pêche',
  'banana-liqueur': 'Giffard Banane du Brésil',
  'raspberry-liqueur': 'Chambord',
  cassis: 'Lejay, Gabriel Boudier',
  'elderflower-liqueur': 'St-Germain, Giffard Elderflower',
  'maraschino-liqueur': 'Luxardo Maraschino, Maraska',
  'walnut-liqueur': 'Nux Alpina, Nocello',
  'cherry-liqueur': 'Heering',
  'violet-liqueur': 'Rothman Violette, Giffard Violette',
  'passionfruit-liqueur': 'Passoã, Chinola',
  'coconut-rum': 'Malibu',
  amaretto: 'Disaronno, Lazzaroni',
  'green-herbal': 'Green Chartreuse',
  'yellow-herbal': 'Yellow Chartreuse, Strega',
  'honey-herbal': 'Bénédictine',
  'scotch-honey-liqueur': 'Drambuie',
  'allspice-liqueur': 'St. Elizabeth Allspice Dram',
  falernum: 'John D. Taylor’s Velvet Falernum',
  'fruit-cup': 'Pimm’s No. 1',
  'red-aperitivo': 'Campari, Cappelletti',
  'orange-aperitivo': 'Aperol, Luxardo Aperitivo',
  'gentian-aperitif': 'Suze, Salers',
  amaro: 'Amaro Montenegro, Amaro Nonino',
  'dark-amaro': 'Averna, Cynar',
  fernet: 'Fernet-Branca',
  // --- Wine, beer and bitters. Red and white wine have no example: any dry one is fine
  'dry-vermouth': 'Dolin Dry, Noilly Prat',
  'sweet-vermouth': 'Carpano Antica Formula, Cocchi Torino',
  'blanc-vermouth': 'Dolin Blanc, Martini Bianco',
  'blanc-aperitif': 'Lillet Blanc, Cocchi Americano',
  'fino-sherry': 'Tio Pepe',
  port: 'Taylor Fladgate, Fonseca',
  'sparkling-wine': 'La Marca, Freixenet',
  stout: 'Guinness',
  lager: 'Modelo, Peroni',
  'aromatic-bitters': 'Angostura, Fee Brothers',
  'orange-bitters': 'Regans’ Orange Bitters, Angostura Orange',
  'creole-bitters': 'Peychaud’s',
};

const WITHOUT: Examples = {
  'soda-water': 'Topo Chico, Perrier',
  tonic: 'Fever-Tree Tonic, Q Tonic',
  cola: 'Coca-Cola, Pepsi',
  'ginger-beer': 'Bundaberg, Fever-Tree Ginger Beer',
  'ginger-ale': 'Canada Dry, Vernors',
  'lemon-lime-soda': 'Sprite, 7UP',
  'grapefruit-soda': 'Squirt, Jarritos Grapefruit',
  'root-beer': 'Barq’s',
  'cranberry-juice': 'Ocean Spray',
  grenadine: 'Jack Rudy Grenadine, Stirrings Grenadine',
  orgeat: 'Small Hand Orgeat, Liber Orgeat',
  'cream-of-coconut': 'Coco López, Coco Reàl',
  'chili-lime-salt': 'Tajín',
  'hot-sauce': 'Tabasco, Cholula',
};

export const EXAMPLES: Examples = { ...WITH_ALCOHOL, ...WITHOUT };
