// ============================================================================
// SECURITY RULES that need no browser. The rest is in tests/e2e/security.spec.ts.
// ============================================================================
import { describe, expect, it, vi } from 'vitest';
import { sanitize } from '../../src/state/saved';

describe('the page guard', () => {
  it('lets only scripts from the app\'s own folder start, not a neighbor\'s on the same address', async () => {
    const createPolicy = vi.fn();
    vi.stubGlobal('window', { location: { href: 'https://someone.github.io/app/#/drink/a/../../x' }, trustedTypes: { createPolicy } });
    const { ownScript } = await import('../../src/lib/guard');
    expect(createPolicy.mock.calls[0]![1]).not.toHaveProperty('createHTML');
    for (const good of ['./sw.js', 'reader/worker.js', 'https://someone.github.io/app/assets/a.js']) expect(ownScript(good)).toBe(good);
    for (const bad of ['../other/x.js', '/x.js', 'https://someone.github.io/app-2/x.js', 'https://elsewhere.example/app/x.js', '//elsewhere.example/x.js', 'data:text/javascript,1', 'javascript:1']) expect(() => ownScript(bad), bad).toThrow('Blocked');
    vi.unstubAllGlobals();
  });
});

describe('a backup from someone else', () => {
  it('cannot disguise names with characters that reverse or hide text', () => {
    const { custom, notes, extras, party } = sanitize({
      custom: [{ id: 'my-a', name: 'Free\u202Eknird\u0000', lines: [{ id: 'gin', amount: 1, unit: 'oz' }] }],
      notes: { negroni: 'First line\r\nSecond\u2066 line \u{1F468}\u200D\u{1F373}' }, extras: ['\u202E', 'Ice\u0007'], party: 'Fri\u202Dday',
    });
    expect(custom[0]!.name).toBe('Freeknird');
    expect(notes.negroni).toBe('First line\nSecond line \u{1F468}\u200D\u{1F373}'); // lines and joined emoji stay
    expect(extras).toEqual(['Ice']);
    expect(party).toBe('Friday');
  });

  it('keeps only ids that look like ids', () => {
    const { favourites, recent, rolled, menu } = sanitize({ favourites: ['negroni', '../x', 'a b'], recent: ['//elsewhere.example'], rolled: ['my-a', '<b>'], menu: [{ id: 'x?y', servings: 1 }, { id: 'negroni', servings: 2 }] });
    expect([favourites, recent, rolled, menu]).toEqual([['negroni'], [], ['my-a'], [{ id: 'negroni', servings: 2 }]]);
  });
});
