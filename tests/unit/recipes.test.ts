// ============================================================================
// RECIPE QUALITY CHECKS
// Data mistakes are the most likely bug in a recipe app, so every drink is
// checked for sane volumes, strength, balance, glass size and method text.
// ============================================================================
import { describe, expect, it } from 'vitest';
import { GLASSES } from '../../src/data/glassware';
import { needsAny, type Allergen } from '../../src/data/allergens';
import { GUIDES, guidesFor } from '../../src/data/guides';
import { inUnits } from '../../src/lib/guideText';
import { isLeftOut } from '../../src/lib/leaveOut';
import { GRAMS, sanitize } from '../../src/state/saved';
import { isFizzy, INGREDIENTS, ingredient, inSentence } from '../../src/data/ingredients';
import { RECIPES } from '../../src/data/recipes';
import { analyse, analyseRecipe, balance } from '../../src/lib/strength';
import { stepsFor } from '../../src/lib/steps';
import { volumeOz } from '../../src/lib/units';

/** Share of a glass left for liquid once the ice is in. */
const ROOM = { none: 1, blended: 1, large: 0.8, cubes: 0.72, crushed: 0.72 };

describe('ingredients', () => {
  it('only offers substitutes and fruit that exist', () => {
    for (const [id, item] of Object.entries(INGREDIENTS)) {
      for (const ref of [...((item as { subs?: string[] }).subs ?? []), (item as { from?: { id: string } }).from?.id].filter(Boolean)) {
        expect(INGREDIENTS, `${id} refers to ${ref}`).toHaveProperty(ref as string);
      }
    }
  });

  it('has no ingredient that no recipe uses, other than whole fruit and what menus often name', () => {
    const used = new Set(RECIPES.flatMap((r) => r.lines.map((l) => l.id as string)));
    const spare = Object.keys(INGREDIENTS).filter((id) => !used.has(id) && !['lemon', 'grapefruit', 'chili-lime-salt', 'chocolate-sauce', 'lemon-lime-soda', 'vanilla-syrup', 'guava-nectar', 'port', 'walnut-liqueur'].includes(id));
    expect(spare).toEqual([]);
  });
});

describe('recipe collection', () => {
  it('has unique ids and names', () => {
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
    expect(new Set(RECIPES.map((r) => r.name)).size).toBe(RECIPES.length);
  });

  it('keeps zero-proof drinks completely alcohol-free', () => {
    for (const recipe of RECIPES.filter((r) => r.base === 'none')) {
      for (const line of recipe.lines) expect(ingredient(line.id).abv, `${recipe.name}: ${line.id}`).toBe(0);
    }
  });
});

describe.each(RECIPES.map((r) => [r.name, r] as const))('%s', (_name, recipe) => {
  const result = analyseRecipe(recipe);

  it('is a sensible size and fits its glass', () => {
    expect(result.finalOz).toBeGreaterThan(2);
    expect(result.finalOz).toBeLessThanOrEqual(GLASSES[recipe.glass].oz * ROOM[recipe.ice]);
  });

  it('is a responsible single serving', () => {
    // 2.2 US standard drinks is the ceiling for any one recipe.
    expect(result.alcoholGrams / 14).toBeLessThanOrEqual(2.2);
    if (recipe.base !== 'none') expect(result.alcoholGrams).toBeGreaterThan(4);
  });

  it('is balanced when it contains citrus', () => {
    const score = balance(result);
    // Dry classics such as the Sidecar sit near 4; a Piña Colada sits near 19.
    if (score && recipe.style !== 'savory' && !['gin-rickey', 'ranch-water', 'michelada'].includes(recipe.id)) {
      expect(score.ratio).toBeGreaterThan(3.8);
      expect(score.ratio).toBeLessThan(20);
    }
  });

  it('has a method that mentions every ingredient', () => {
    const steps = stepsFor(recipe);
    expect(steps.length).toBeGreaterThanOrEqual(2);
    const text = steps.map((s) => s.text).join(' ').toLowerCase();
    expect(text).not.toMatch(/undefined|\s{2,}|\.\./);
    if (recipe.steps) return; // hand-written steps may say "add everything"
    for (const line of recipe.lines) expect(text, line.id).toContain(inSentence(line.id).toLowerCase());
  });

  it('has complete text and colours', () => {
    expect(recipe.blurb.length).toBeGreaterThan(15);
    expect(recipe.why.length).toBeGreaterThan(20);
    expect(recipe.taste.length).toBeGreaterThan(0);
    for (const colour of recipe.colors) expect(colour).toMatch(/^#[0-9a-f]{6}$/);
    expect(recipe.lines.some((l) => volumeOz(l) > 0)).toBe(true);
  });
});

describe('dilution model', () => {
  const lines = (id: string) => RECIPES.find((r) => r.id === id)!.lines;

  it('puts stirred classics in the published 21 to 29% range', () => {
    for (const id of ['manhattan', 'negroni', 'rob-roy']) {
      const { abv } = analyse(lines(id), 'stir');
      expect(abv, id).toBeGreaterThan(18.5);
      expect(abv, id).toBeLessThan(30);
    }
  });

  it('puts shaken sours in the published 15 to 20% range', () => {
    for (const id of ['daiquiri', 'gimlet', 'whiskey-sour', 'margarita', 'sidecar']) {
      const { abv } = analyse(lines(id), 'shake');
      expect(abv, id).toBeGreaterThanOrEqual(14.5);
      expect(abv, id).toBeLessThanOrEqual(20.5);
    }
  });
});

it('guides lead to drinks and ingredients that exist, and suit what is on show', () => {
  for (const zero of [false, true]) {
    const guides = guidesFor(zero);
    expect(guides.length).toBe(zero ? GUIDES.filter((g) => !g.adults).length : GUIDES.length);
    for (const g of guides) {
      expect(new Set(g.entries.map((e) => e.title)).size, g.id).toBe(g.entries.length);
      for (const e of g.entries) {
        for (const id of e.drinks ?? []) expect(RECIPES.some((r) => r.id === id), `${e.title}: ${id}`).toBe(true);
        if (e.makes) expect(RECIPES.some((r) => r.lines.some((l) => l.id === e.makes)), e.title).toBe(true);
        if (zero) expect(e.adults, e.title).toBeUndefined();
      }
    }
  }
});

it('shows amounts in the guides in the chosen units', () => {
  expect(inUnits('1½ oz, ¼ oz and 12 oz of ice', 'ml')).toBe('45 ml, 7.5 ml and 360 ml of ice');
  expect(inUnits('The ounce, or oz', 'cl')).toBe('The ounce, or oz');
  expect(inUnits('2 oz', 'oz')).toBe('2 oz');
});

it('leaves out drinks that need something, but not those that can do without it', () => {
  const out = (avoid: Allergen[]) => RECIPES.filter((r) => needsAny(r, avoid)).map((r) => r.id);
  expect(out([])).toEqual([]);
  expect(out(['egg'])).toContain('pisco-sour');
  expect(out(['egg'])).not.toContain('whiskey-sour'); // the egg white is optional there
  expect(out(['nuts'])).toContain('mai-tai');
  expect(out(['fish'])).toContain('bloody-mary');
  expect(sanitize({ version: 1, settings: { avoid: ['egg', 'egg', 'sand', 7, 'toString'], start: 'settings' } }).settings).toMatchObject({ avoid: ['egg'], start: '' });
  expect(sanitize({ version: 1, settings: { textSize: 'huge', lessMotion: 'yes', servings: 99 } }).settings).toMatchObject({ textSize: 'normal', lessMotion: false, servings: 12 });
  expect(['pixel', 'constructor', 4].map((look) => sanitize({ version: 1, settings: { look } }).settings.look)).toEqual(['pixel', 'cosmic', 'cosmic']);
  expect(sanitize({ version: 1, settings: { servings: 1.5 } }).settings.servings).toBe(1);
  for (const [given, kept] of [[14, 14], [31, null], [3, null], ['14', null], [Number.NaN, null]] as const) expect(sanitize({ version: 1, settings: { strongest: given } }).settings.strongest).toBe(kept);
});

it('leaves out drinks over the chosen strength, but never a person\'s own', () => {
  const zombie = RECIPES.find((r) => r.id === 'zombie')!;
  expect(isLeftOut(zombie, { avoid: [], strongest: 20 })).toBe(true);
  expect(isLeftOut({ ...zombie, custom: true }, { avoid: [], strongest: 20 })).toBe(false);
  expect(isLeftOut(zombie, { avoid: [], strongest: null })).toBe(false);
  for (const r of RECIPES.filter((x) => x.base === 'none')) expect(isLeftOut(r, { avoid: [], strongest: GRAMS.least }), r.name).toBe(false);
  // The end of the slider means any strength, so nothing may lie beyond it.
  for (const r of RECIPES) expect(analyseRecipe(r).alcoholGrams, r.name).toBeLessThanOrEqual(GRAMS.any);
});

it('uses US spelling in everything people read', () => {
  const text = JSON.stringify([RECIPES, INGREDIENTS, GUIDES]);
  expect(text.match(/\w*(colour|flavour|savoury|favourite|litre|\bgrey\b|centre)\w*/gi) ?? []).toEqual([]);
});

it('never shakes, stirs or blends anything fizzy', () => {
  const risky = RECIPES.filter((r) => ['shake', 'stir', 'blend'].includes(r.method) && !r.steps).flatMap((r) => r.lines.filter((l) => isFizzy(l.id) && (!l.when || l.when === 'muddle')).map((l) => `${r.id}: ${l.id}`));
  expect(risky).toEqual([]);
});
