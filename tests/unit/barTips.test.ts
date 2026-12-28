// ============================================================================
// BAR TIPS
// Every drink gets some, they fit how it is made, and they never contradict the recipe.
// ============================================================================
import { describe, expect, it } from 'vitest';
import { GUIDES } from '../../src/data/guides';
import { RECIPE_BY_ID, RECIPES } from '../../src/data/recipes';
import { DRINK_TIPS, TIPS_FOR_ALL } from '../../src/data/tips';
import type { Recipe } from '../../src/data/types';
import { barTips } from '../../src/lib/barTips';

const titles = (r: Recipe, most = 99) => barTips(r, most).map((t) => t.title);
const special = new Set(DRINK_TIPS.map((t) => t.title));
const drink = (id: string) => RECIPE_BY_ID.get(id)!;

describe('bar tips', () => {
  it.each(RECIPES.map((r) => [r.name, r] as const))('%s', (_, recipe) => {
    const tips = barTips(recipe, 5);
    expect(tips.length).toBeGreaterThan(0);
    expect(new Set(titles(recipe)).size).toBe(titles(recipe).length);
    const all = titles(recipe);
    // Ice tips only for the ice in the glass, and none about cold glasses for hot drinks.
    expect(all.includes('A clear cube')).toBe(recipe.ice === 'large');
    expect(all.includes('Heap the ice') || all.includes('Wait for the frost')).toBe(recipe.ice === 'crushed');
    if (recipe.method === 'hot') expect(all).not.toContain('A frozen glass');
    if (recipe.lines.every((l) => !/vermouth|sherry/.test(l.id))) expect(all).not.toContain('A fresh bottle');
  });
  it('only links to guides that exist', () => {
    const links = RECIPES.flatMap((r) => barTips(r, 99)).flatMap((t) => t.link ?? []);
    expect(links.length).toBeGreaterThan(0);
    for (const link of new Set(links)) expect(GUIDES.map((g) => `#/learn/${g.id}`)).toContain(link);
  });
  it('is short enough to read while mixing', () => {
    for (const { text } of RECIPES.flatMap((r) => barTips(r, 99))) expect(text.length).toBeLessThan(230);
  });
});

describe('tips for one drink', () => {
  it('name drinks that exist, and general tips that exist', () => {
    const general = new Set(RECIPES.flatMap((r) => titles(r)).filter((t) => !special.has(t)));
    for (const t of DRINK_TIPS) {
      for (const id of t.drinks ?? []) expect(drink(id), `${t.title}: ${id}`).toBeDefined();
      expect(t.drinks || t.fits, t.title).toBeTruthy();
      if (t.over && !special.has(t.over)) expect([...general, 'Wake up the mint', 'A frozen glass'], t.title).toContain(t.over);
    }
  });
  it('come first, and leave room for a general one', () => {
    for (const id of ['old-fashioned', 'manhattan', 'dry-martini', 'negroni', 'margarita', 'daiquiri', 'mojito', 'mint-julep', 'sazerac', 'caipirinha', 'bloody-mary', 'pina-colada', 'mai-tai', 'espresso-martini', 'irish-coffee', 'whiskey-sour', 'sidecar', 'paloma']) {
      const five = titles(drink(id), 5);
      expect(five.filter((t) => special.has(t)).length, id).toBeGreaterThan(1);
      expect(special.has(five[0]!), id).toBe(true);
    }
  });
  it('differ between drinks that look alike', () => {
    expect(titles(drink('manhattan'), 5)).not.toEqual(titles(drink('dry-martini'), 5));
    expect(titles(drink('negroni'), 5)).not.toEqual(titles(drink('old-fashioned'), 5));
  });
  it('replace the general tip that says the same', () => {
    expect(titles(drink('mint-julep'))).toContain('Wait for the frost');
    expect(titles(drink('mint-julep'))).not.toContain('Heap the ice');
  });
  it('reach an own version, and any own drink they fit', () => {
    expect(titles({ ...drink('sazerac'), id: 'my-sazerac', from: 'sazerac' })).toContain('Two glasses');
    expect(titles({ ...drink('mojito'), id: 'my-thing' })).toContain('Press the mint, do not crush it');
    expect(titles({ ...drink('mojito'), id: 'my-thing' })).not.toContain('Soda at the very end');
  });
  it('never speak of alcohol to someone who does not drink', () => {
    const alcohol = /\b(gin|vodka|rum|tequila|whisk(e)?y|bourbon|scotch|cognac|brandy|wine|vermouth|liqueur|bitters|absinthe|spirits?|alcohol|beer(?!.* that bites))\b/i;
    for (const t of TIPS_FOR_ALL) if (t.title !== 'Ginger beer that bites') expect(t.text, t.title).not.toMatch(alcohol);
    for (const r of RECIPES.filter((r) => r.base === 'none')) for (const t of titles(r)) if (special.has(t)) expect(TIPS_FOR_ALL.map((x) => x.title), r.id).toContain(t);
  });
});
