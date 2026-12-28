// ============================================================================
// LANGUAGES
// The dictionary is complete, its places match, and the lookup keeps whole sentences,
// lists, icons and names apart.
// ============================================================================
import { afterEach, describe, expect, it } from 'vitest';
import { missing } from '../../scripts/collect-text.mjs';
import { RECIPES } from '../../src/data/recipes';
import es from '../../src/languages/es.json';
import { LANGUAGES, setWords, t, translated } from '../../src/lib/language';
import { filterRecipes, NO_FILTERS } from '../../src/lib/search';
import { stepsFor } from '../../src/lib/steps';
import { EMPTY, sanitize } from '../../src/state/saved';

const words: Record<string, string> = es;
const names = RECIPES.flatMap((r) => [r.name, ...(r.aka ?? [])]);
afterEach(() => setWords('en', null));
const spanish = () => setWords('es', words);

describe('the Spanish dictionary', () => {
  it('has every text of the app', () => {
    expect(missing(words, names).map(([text, from]) => `${from}: ${text}`)).toEqual([]);
  });

  it('keeps every place, and loses no number', () => {
    const places = (text: string) => (text.match(/\{\d\}/g) ?? []).sort().join();
    const phone = (text: string) => (text.match(/\d[\d -]{6,}\d/g) ?? []).join();
    for (const [english, made] of Object.entries(words)) {
      expect(places(made), english).toBe(places(english));
      expect(phone(made), english).toBe(phone(english));
      expect(made.trim(), english).toBe(made);
      expect(made, english).not.toBe('');
    }
  });

  it('keeps the amounts in every recipe tip', () => {
    const amounts = (text: string) => (text.match(/[¼½¾⅛]|\d+/g) ?? []).sort().join();
    for (const { tip, blurb } of RECIPES as unknown as { tip?: string; blurb?: string }[]) for (const text of [tip, blurb]) if (text && words[text]) expect(amounts(words[text]), text).toBe(amounts(text));
  });
});

describe('looking up', () => {
  it('leaves English alone', () => {
    expect(t('Settings')).toBe('Settings');
    const props = { children: 'Settings' };
    expect(translated('p', props)).toBe(props);
  });

  it('fills the places, and starts words small in a sentence', () => {
    spanish();
    expect(t('Settings')).toBe('Ajustes');
    expect(t('3 drinks saved')).toBe('3 bebidas guardadas');
    expect(t('Not in your bar; try Irish whiskey')).toBe('No está en tu bar; prueba con whiskey irlandés');
    expect(t('Add the London dry gin, lime juice and simple syrup to the shaker.')).toBe('Añade ginebra London dry, jugo de lima y sirope simple a la coctelera.');
  });

  it('never puts single words into an English sentence', () => {
    spanish();
    const unknown = 'A sentence nobody knows, for all of the gin and the sugar.';
    expect(t(unknown)).toBe(unknown);
    for (const { name } of RECIPES) expect(t(name), name).toBe(name);
  });

  it('keeps icons and links in their sentence', () => {
    spanish();
    const icon = { icon: true };
    expect(translated('button', { children: [icon, 'Save'] }).children).toEqual([icon, 'Guardar']);
    expect(translated('p', { children: 'Typed by a person: Settings', translate: 'no' }).children).toBe('Typed by a person: Settings');
  });

  it('writes the method of every drink without English left over', () => {
    spanish();
    const left = RECIPES.flatMap((r) => stepsFor(r).map((s) => t(s.text))).filter((text) => /\b(the|and|with|into|over|then|until|pour|add|fill)\b/i.test(text));
    expect(left).toEqual([]);
  });

  it('finds drinks by their Spanish words, and still by the English ones', () => {
    spanish();
    const find = (text: string) => filterRecipes(RECIPES, { ...NO_FILTERS, text }, new Set()).map((r) => r.id);
    expect(find('ginebra')).toContain('negroni');
    expect(find('ron con menta')).toContain('mojito');
    expect(find('gin')).toContain('negroni');
    setWords('en', null);
    expect(find('ginebra')).toEqual([]);
  });
});

describe('the setting', () => {
  it('is English unless somebody chose another', () => {
    expect(EMPTY.settings.language).toBe('en');
    expect(sanitize({ version: 1, settings: { language: 'xx' } })!.settings.language).toBe('en');
    expect(sanitize({ version: 1, settings: { language: 'es' } })!.settings.language).toBe('es');
    expect(Object.keys(LANGUAGES)[0]).toBe('en');
  });
});
