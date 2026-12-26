// ============================================================================
// SKY AND SHORTCUTS
// The constellation drawings, the time of day, and the addresses other apps may send.
// ============================================================================
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONSTELLATIONS, pathUpTo, starsAlong } from '../../src/data/constellations';
import { RECIPES } from '../../src/data/recipes';
import type { Style } from '../../src/data/types';
import { SHORTCUTS, shortcutScreen } from '../../src/lib/shortcuts';
import { skyAt } from '../../src/lib/sky';
import { sanitize } from '../../src/state/saved';

describe.each(Object.entries(CONSTELLATIONS))('the %s constellation', (style, strokes) => {
  const count = RECIPES.filter((r) => r.style === (style as Style)).length;
  it('has a star for every recipe, all apart and inside the frame', () => {
    const stars = starsAlong(strokes, count);
    expect(stars).toHaveLength(count);
    for (const [x, y] of stars) {
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
      expect(Math.max(x, y)).toBeLessThanOrEqual(100);
    }
    const end = strokes.at(-1)!.at(-1)!;
    expect(Math.hypot(stars.at(-1)![0] - end[0], stars.at(-1)![1] - end[1])).toBeLessThan(0.001);
  });
  it('draws itself bit by bit', () => {
    expect(pathUpTo(strokes, 0)).toBe('');
    expect(pathUpTo(strokes, 1).match(/[ML]/g)).toHaveLength(strokes.flat().length);
    expect(pathUpTo(strokes, 0.5).length).toBeLessThan(pathUpTo(strokes, 1).length);
  });
});

it('copes with one star', () => expect(starsAlong(CONSTELLATIONS.hot, 1)).toEqual([[70, 28]]));

it.each([[0, 'night'], [4, 'night'], [5, 'dawn'], [9, 'day'], [16, 'day'], [17, 'dusk'], [21, 'night']] as const)('at %i:00 the sky is %s', (hour, sky) => expect(skyAt(hour)).toBe(sky));

describe('icon shortcuts', () => {
  it('open their own screens and nothing else', () => {
    for (const name of SHORTCUTS) expect(shortcutScreen(`smartbar://${name}`)).toBe(name);
    for (const bad of ['', 'smartbar://settings', 'smartbar://list?x=1', 'smartbar://list/../edit', 'https://example.com/list', 'javascript:alert(1)', 'xsmartbar://list']) expect(shortcutScreen(bad), bad).toBeNull();
  });
  it('are the same on Android, iPhone and here', () => {
    const inFile = (file: string) => [...readFileSync(file, 'utf8').matchAll(/smartbar:\/\/([a-z]+)/g)].map((m) => m[1]);
    expect(inFile('android/app/src/main/res/xml/shortcuts.xml')).toEqual([...SHORTCUTS]);
    expect(inFile('ios/App/App/Info.plist')).toEqual([...SHORTCUTS]);
  });
});

describe('recipes tried', () => {
  it('keeps the order they were tried in', () => expect(Object.keys(sanitize({ tried: { negroni: 'great', aviation: 'no' } }).tried)).toEqual(['negroni', 'aviation']));
  it('drops anything damaged', () => expect(sanitize(JSON.parse('{"tried":{"negroni":"superb","__proto__":"good","Bad Id":"good","mojito":"good"}}')).tried).toEqual({ mojito: 'good' }));
});
