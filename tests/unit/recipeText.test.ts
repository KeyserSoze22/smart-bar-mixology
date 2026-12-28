// ============================================================================
// PRINTED RECIPES: cards and book pages keep their own amounts
// ============================================================================
import { describe, expect, it } from 'vitest';
import { RECIPES } from '../../src/data/recipes';
import { readRecipes } from '../../src/lib/recipeText';

const read = (text: string) => readRecipes(text, RECIPES);
/** "2 oz gin" as "gin 2 oz", in the order of the page. */
const amounts = (text: string, n = 0) => read(text)[n]?.result.lines.map((l) => `${l.id} ${Number(l.amount.toFixed(3))} ${l.unit}`);

describe('printed recipes', () => {
  it('reads a recipe card', () => {
    const [found, ...more] = read('Garden Gate\nA bright, herbal sour.\nServes 1\nIngredients\n2 oz gin\n¾ oz fresh lemon juice\n1/2 oz honey syrup\n6 basil leaves\n1 egg white\n2 dashes orange bitters\nMethod\nShake hard with ice and strain into a chilled coupe.\nGarnish with a basil leaf.');
    expect(more).toEqual([]);
    expect(found!.drink.name).toBe('Garden Gate');
    expect(found!.result).toMatchObject({ how: 'printed', method: 'shake', glass: 'coupe', ice: 'none' });
    expect(found!.garnish).toBe('Basil leaf');
    expect(found!.result.lines).toEqual([{ id: 'gin', amount: 2, unit: 'oz' }, { id: 'lemon-juice', amount: 0.75, unit: 'oz' }, { id: 'honey-syrup', amount: 0.5, unit: 'oz' }, { id: 'basil', amount: 6, unit: 'leaf' }, { id: 'egg-white', amount: 1, unit: 'piece' }, { id: 'orange-bitters', amount: 2, unit: 'dash' }]);
  });

  it.each([
    ['1 1/2 oz bourbon', 'bourbon 1.5 oz'], ['1½ oz. bourbon', 'bourbon 1.5 oz'], ['1-1/2 ounces bourbon', 'bourbon 1.5 oz'], ['45 ml bourbon', 'bourbon 1.5 oz'], ['4.5 cl bourbon', 'bourbon 1.5 oz'], ['Bourbon, 45ml', 'bourbon 1.5 oz'], ['Bourbon ........ 1.5 oz', 'bourbon 1.5 oz'],
    ['• 2 oz bourbon', 'bourbon 2 oz'], ['20z bourbon', 'bourbon 2 oz'], ['loz bourbon', 'bourbon 1 oz'], ['1 tablespoon honey', 'honey-syrup 0.5 oz'], ['Juice of 1/2 lime', 'lime-juice 0.5 oz'], ['1 tsp sugar', 'sugar 1 tsp'], ['1 sugar cube', 'sugar-cube 1 cube'],
    ['2 to 3 dashes aromatic bitters', 'aromatic-bitters 2 dash'], ['a dash of bitters', 'aromatic-bitters 1 dash'], ['1/2 lime, cut into wedges', 'lime 0.5 piece'], ['8 mint leaves', 'mint 8 leaf'], ['1 whole egg', 'egg 1 piece'], ['1 barspoon absinthe', 'absinthe 1 barspoon'],
  ])('reads "%s"', (line, wanted) => {
    expect(amounts(`Test Drink\n2 oz vodka\n1 oz cola\n${line}`)).toContain(wanted);
  });

  it('turns parts into a drink of normal size', () => {
    expect(amounts('Equal Parts\n1 part gin\n1 part sweet vermouth\n1 part campari')).toEqual(['gin 1.25 oz', 'sweet-vermouth 1.25 oz', 'red-aperitivo 1.25 oz']);
  });

  it('shows a pitcher for one', () => {
    const [found] = read('Porch Pitcher\nServes 8\n16 oz gin\n6 oz lemon juice\n6 oz simple syrup\nStir together and pour over ice.');
    expect(found).toMatchObject({ makes: 8 });
    expect(found!.result.lines.map((l) => l.amount)).toEqual([2, 0.75, 0.75]);
  });

  it('keeps two recipes on one page apart', () => {
    const found = read('BEE STING\n2 oz gin\n3/4 oz lemon juice\n3/4 oz honey syrup\nShake and strain into a coupe. Garnish with a lemon twist.\n\nTALL ORDER\n2 oz gold rum\n1/2 oz lime juice\nGinger beer, to top\nBuild over ice in a highball glass.\nGarnish: lime wheel');
    expect(found.map((r) => r.drink.name)).toEqual(['Bee Sting', 'Tall Order']);
    expect(found[0]).toMatchObject({ garnish: 'Lemon twist', result: { method: 'shake', glass: 'coupe' } });
    expect(found[1]).toMatchObject({ garnish: 'Lime wheel', result: { method: 'build', glass: 'highball', ice: 'cubes' } });
    expect(found[1]!.result.lines.at(-1)).toEqual({ id: 'ginger-beer', amount: 3, unit: 'oz', when: 'top' });
  });

  it('reads a recipe written in one line', () => {
    expect(amounts('Quick One\n2 oz tequila, 1 oz lime juice, 1/2 oz agave')).toEqual(['tequila 2 oz', 'lime-juice 1 oz', 'agave 0.5 oz']);
  });

  it('says which amounts to check, and what it does not know', () => {
    const [found] = read('Blurry\n2 oz gin\n% oz lemon juice\n1 oz lavender cordial\n1 oz fig jam');
    expect(found!.check).toEqual(['lemon-juice']);
    expect(found!.drink.unknown.join()).toContain('fig jam');
  });

  it('takes nothing from a menu, where the numbers are prices', () => {
    expect(read('Garden Party 13\ngin, elderflower, cucumber, lemon, soda\n\nSmoke Signal 15\nmezcal, grapefruit, lime, agave\n12 oz draft beer 7')).toEqual([]);
    expect(read('14 Negroni\ngin, bitter aperitivo, sweet vermouth\n12 Mojito\nrum, lime, mint')).toEqual([]);
  });

  it('reads every recipe of the app the way a card would print it', () => {
    let right = 0;
    let all = 0;
    for (const recipe of RECIPES.filter((r) => r.lines.length > 1 && r.lines.every((l) => l.unit === 'oz' || l.unit === 'dash'))) {
      const [found] = read(`${recipe.name}\n${recipe.lines.map((l) => `${l.amount} ${l.unit} ${l.id.replaceAll('-', ' ')}`).join('\n')}`);
      for (const line of recipe.lines) {
        all++;
        if (found?.result.lines.some((l) => l.id === line.id && Math.abs(l.amount - line.amount) < 0.01)) right++;
      }
    }
    expect(all).toBeGreaterThan(200);
    expect(right / all).toBeGreaterThan(0.93);
  });
});
