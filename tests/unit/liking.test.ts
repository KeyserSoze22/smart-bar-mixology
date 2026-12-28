// ============================================================================
// YOUR TASTE
// Made-up people with a hidden taste rate a few drinks. What the app then points out has to
// be right far more often than chance, and never something they said they dislike.
// ============================================================================
import { describe, expect, it } from 'vitest';
import { RECIPES } from '../../src/data/recipes';
import type { Recipe } from '../../src/data/types';
import { ENOUGH, learn } from '../../src/lib/liking';
import type { Verdict } from '../../src/state/saved';

const DRINKS = RECIPES.filter((r) => r.base !== 'none');
const by = (id: string): Recipe => RECIPES.find((r) => r.id === id)!;

/** The same "random" numbers on every run. */
function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}

/** Likes two tastes and a base, dislikes a taste and an ingredient. */
function person(random: () => number): (r: Recipe) => Verdict {
  const some = <T,>(list: T[]): T => list[Math.floor(random() * list.length)]!;
  const tastes = [...new Set(DRINKS.flatMap((r) => r.taste))].sort(() => random() - 0.5);
  const base = some(DRINKS).base;
  const never = some(some(DRINKS).lines).id;
  const worth = (r: Recipe): number =>
    (r.taste.includes(tastes[0]!) ? 1 : 0) + (r.taste.includes(tastes[1]!) ? 0.7 : 0) + (r.base === base ? 0.8 : 0) - (r.taste.includes(tastes[2]!) ? 1.2 : 0) - (r.lines.some((l) => l.id === never) ? 0.8 : 0);
  const order = DRINKS.map(worth).sort((a, b) => a - b);
  const [low, high] = [order[Math.floor(order.length * 0.3)]!, order[Math.floor(order.length * 0.7)]!];
  return (r) => (worth(r) >= high && worth(r) > low ? 'great' : worth(r) <= low ? 'no' : 'good');
}

describe('your taste', () => {
  it('says nothing until there are enough ratings', () => {
    expect(learn(RECIPES, {}, [])).toBeNull();
    expect(learn(RECIPES, { negroni: 'great', margarita: 'no' }, [])).toBeNull();
    expect(learn(RECIPES, { negroni: 'great', margarita: 'no' }, ['daiquiri'])?.ratings).toBe(ENOUGH);
    expect(learn(RECIPES, { gone: 'great', deleted: 'no', missing: 'good' }, ['old'])).toBeNull();
  });

  it('points out relatives of what someone likes, and names the closest one', () => {
    const taste = learn(RECIPES, { negroni: 'great', 'old-fashioned': 'great', manhattan: 'good', 'pina-colada': 'no', cosmopolitan: 'no' }, [])!;
    const picks = taste.picks(DRINKS, 8);
    expect(picks.map((p) => p.recipe.id)).toContain('boulevardier');
    expect(picks.find((p) => p.recipe.id === 'boulevardier')!.because!.name).toBe('Negroni');
    expect(taste.judge(by('boulevardier')).score).toBeGreaterThan(taste.judge(by('mojito')).score);
    // Rated drinks are known already, and every pick comes with a reason.
    expect(picks.some((p) => ['negroni', 'old-fashioned', 'manhattan'].includes(p.recipe.id))).toBe(false);
    expect(picks.every((p) => p.because)).toBe(true);
  });

  it('points out nothing to someone who disliked everything', () => {
    expect(learn(RECIPES, { negroni: 'no', margarita: 'no', mojito: 'no', daiquiri: 'no' }, [])!.picks(DRINKS, 10)).toEqual([]);
  });

  it('lets "Not for me" win over an old favorite', () => {
    const [liked, went] = [learn(RECIPES, { mojito: 'good', daiquiri: 'good' }, ['negroni'])!, learn(RECIPES, { mojito: 'good', daiquiri: 'good', negroni: 'no' }, ['negroni'])!];
    expect(went.judge(by('boulevardier')).score).toBeLessThan(liked.judge(by('boulevardier')).score);
  });

  it('works out the tastes of a drink from a menu, which has none written down', () => {
    const taste = learn(RECIPES, { negroni: 'great', americano: 'great', 'pina-colada': 'no', daiquiri: 'no' }, [])!;
    const guessed = (id: string): Recipe => ({ ...by(id), id: `menu-${id}`, taste: [] });
    expect(taste.judge(guessed('boulevardier')).score).toBeGreaterThan(taste.judge(guessed('mai-tai')).score);
  });

  it.each([[5, 0.55, 0.2], [12, 0.65, 0.12], [30, 0.75, 0.08]])('after %i ratings most picks are ones the person finds great', (ratings, great, wrong) => {
    const random = dice(ratings * 7 + 1);
    const verdicts: Verdict[] = [];
    let chance = 0;
    const people = 40;
    for (let i = 0; i < people; i++) {
      const likes = person(random);
      const pool = [...DRINKS].sort(() => random() - 0.5);
      const tried = Object.fromEntries(pool.slice(0, ratings).map((r) => [r.id, likes(r)]));
      verdicts.push(...learn(RECIPES, tried, [])!.picks(DRINKS, 8).map((p) => likes(p.recipe)));
      chance += DRINKS.filter((r) => likes(r) === 'great').length / DRINKS.length / people;
    }
    const share = (v: Verdict) => verdicts.filter((x) => x === v).length / verdicts.length;
    expect(verdicts.length).toBeGreaterThan(people * 3);
    expect(share('great')).toBeGreaterThan(Math.max(great, chance * 1.4));
    expect(share('no')).toBeLessThan(wrong);
  });

  it('is quick enough to redo on every rating', () => {
    const tried = Object.fromEntries(DRINKS.slice(0, 150).map((r, i) => [r.id, (['great', 'good', 'no'] as const)[i % 3]!]));
    learn(RECIPES, tried, [])!.picks(RECIPES, 10);
    const start = performance.now();
    learn(RECIPES, tried, [])!.picks(RECIPES, 10);
    expect(performance.now() - start).toBeLessThan(250);
  });
});
