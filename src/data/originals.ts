// ============================================================================
// THE ORIGINALS
// Drinks that were around before Prohibition closed the American bars in 1920, with the
// earliest date that their story in stories.ts gives. A unit test compares the two, so a
// date here can never say something else than the story. "c." marks one nobody can prove.
// ============================================================================
const SINCE: Record<string, string> = __ZERO_EDITION__ ? {} : {
  'mint-julep': '1770', eggnog: '1775', 'brandy-crusta': '1850s', 'champagne-cocktail': '1862', 'whiskey-sour': '1870', 'tom-collins': '1874', 'planters-punch': '1878',
  'old-fashioned': '1880', 'dry-martini': '1880s', 'gin-rickey': '1880s', manhattan: '1884', martinez: '1884', adonis: '1884', bamboo: '1886', 'ramos-gin-fizz': '1888', sazerac: '1889', stinger: 'c. 1890', 'rob-roy': '1894', daiquiri: 'c. 1898',
  'pisco-sour': '1903', 'jack-rose': '1905', gibson: '1908', 'clover-club': 'c. 1909', brooklyn: 'c. 1910', 'singapore-sling': '1915', aviation: '1916', 'last-word': '1916', negroni: 'c. 1919',
};
/** "1884", "1880s" or "c. 1919", or undefined for everything younger. */
export const since = (id: string): string | undefined => (Object.hasOwn(SINCE, id) ? SINCE[id] : undefined);
