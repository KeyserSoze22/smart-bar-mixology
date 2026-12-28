// ============================================================================
// BAR TIPS
// Every drink gets some, they fit how it is made, and they never contradict the recipe.
// ============================================================================
import { describe, expect, it } from 'vitest';
import { GUIDES } from '../../src/data/guides';
import { RECIPES } from '../../src/data/recipes';
import type { Recipe } from '../../src/data/types';
import { barTips } from '../../src/lib/barTips';

const titles = (r: Recipe) => barTips(r, 99).map((t) => t.title);

describe('bar tips', () => {
  it.each(RECIPES.map((r) => [r.name, r] as const))('%s', (_, recipe) => {
    const tips = barTips(recipe, 4);
    expect(tips.length).toBeGreaterThan(0);
    expect(new Set(tips.map((t) => t.title)).size).toBe(tips.length);
    const all = titles(recipe);
    // Ice tips only for the ice in the glass, and none about cold glasses for hot drinks.
    expect(all.includes('A clear cube')).toBe(recipe.ice === 'large');
    expect(all.includes('Heap the ice')).toBe(recipe.ice === 'crushed');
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
