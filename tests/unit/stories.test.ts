// ============================================================================
// STORIES AND SWAPS
// ============================================================================
import { describe, expect, it } from 'vitest';
import { RECIPES } from '../../src/data/recipes';
import { STORIES } from '../../src/data/stories';
import { oneSwapAway } from '../../src/lib/swaps';

const get = (id: string) => RECIPES.find((r) => r.id === id)!;

describe('stories', () => {
  it('all belong to a drink in the app, and stay short', () => {
    expect(Object.keys(STORIES).filter((id) => !get(id))).toEqual([]);
    expect(Object.entries(STORIES).filter(([, text]) => text.length < 60 || text.length > 300).map(([id, text]) => `${id} ${text.length}`)).toEqual([]);
  });
  it('mention no year that has not happened, and none before cocktails had names', () => {
    for (const [id, text] of Object.entries(STORIES)) for (const year of text.match(/\b\d{4}\b/g) ?? []) expect(Number(year) >= 1500 && Number(year) <= 2026, `${id}: ${year}`).toBe(true);
  });
});

describe('one swap away', () => {
  it.each([
    ['negroni', 'boulevardier', 'gin', 'bourbon'],
    ['negroni', 'dark-amaro-negroni', 'red-aperitivo', 'dark-amaro'],
    ['daiquiri', 'gimlet', 'white-rum', 'gin'],
    ['gimlet', 'bees-knees', '', ''],
    ['daiquiri', 'rosemary-gimlet', '', ''],
    ['gimlet', 'rosemary-gimlet', '', ''],
    ['manhattan', 'rob-roy', 'rye', 'blended-scotch'],
    ['tom-collins', 'john-collins', 'gin', 'bourbon'],
  ])('%s and %s', (from, to, out, into) => {
    const swap = oneSwapAway(get(from), RECIPES, 99).find((s) => s.makes.id === to);
    if (!out) return expect(swap).toBeUndefined(); // two changes, so not a single swap
    expect(swap).toMatchObject({ out, in: into });
  });
  it('works both ways', () => {
    for (const a of RECIPES) for (const { makes } of oneSwapAway(a, RECIPES, 99)) expect(oneSwapAway(makes, RECIPES, 99).some((s) => s.makes.id === a.id), `${makes.id} back to ${a.id}`).toBe(true);
  });
  it('never offers alcohol to someone in zero-proof mode', () => {
    const zero = RECIPES.filter((r) => r.base === 'none');
    for (const r of zero) for (const s of oneSwapAway(r, zero, 99)) expect(s.makes.base).toBe('none');
  });
});
