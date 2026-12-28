// ============================================================================
// VERSIONS OF A DRINK
// Changing a drink adds a card to its stack. One card is the main one, and that is the
// one lists show, in the place of the original.
// ============================================================================
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, KEY, open, test } from './helpers';

const title = (page: Page) => page.getByRole('heading', { level: 1 });
const version = (id: string, name: string, gin: number) => ({ id, name, from: 'negroni', base: 'gin', style: 'stirred', method: 'stir', glass: 'rocks', ice: 'large', colors: ['#c0392b'], garnish: 'Orange slice', art: 'orange', blurb: 'With more gin.', taste: [], lines: [{ id: 'gin', amount: gin, unit: 'oz' }, { id: 'red-aperitivo', amount: 1, unit: 'oz' }, { id: 'sweet-vermouth', amount: 1, unit: 'oz' }] });
const TWO = { custom: [version('my-a', 'My Negroni', 1.5), version('my-b', 'Winter Negroni', 2)] };
const cards = (page: Page) => page.locator('.version');
const settled = (page: Page) => expect(page.locator('.under-card, .lifted')).toHaveCount(0);

async function swipe(page: Page, by: number): Promise<void> {
  await page.evaluate(async (by) => {
    const send = (type: string, x: number) => document.querySelector('main .hero')!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: 300 }));
    send('pointerdown', 200);
    for (let i = 1; i <= 8; i++) {
      send('pointermove', 200 + (by * i) / 8);
      await new Promise((next) => setTimeout(next, 12));
    }
    send('pointerup', 200 + by);
  }, by);
}

test('making your own version starts at its name, ready to type over', async ({ page }) => {
  await open(page, 'drink/negroni');
  await expect(cards(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Make my own version' }).click();
  await expect(page.getByRole('heading', { name: 'New version', level: 1 })).toBeVisible();
  const name = page.getByLabel('Name');
  await expect(name).toHaveValue('My Negroni');
  await expect(name).toBeFocused();
  await page.keyboard.type('Winter Negroni');
  await expect(name).toHaveValue('Winter Negroni');
  await page.getByLabel('Amount 1').fill('2');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(title(page)).toHaveText('Winter Negroni');
  await expect(cards(page)).toHaveText([/^Negroni\s*Original, main one$/, /^Winter Negroni\s*Yours$/]);

  // The next one gets the usual name, never "My My Negroni".
  await page.getByRole('button', { name: 'New version' }).click();
  await expect(name).toHaveValue('My Negroni');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(cards(page)).toHaveCount(3);
  await page.getByRole('button', { name: 'New version' }).click();
  await expect(name).toHaveValue('My Negroni 2');
});

test('the main one takes the place of the original in lists, with Undo', async ({ page }) => {
  await open(page, 'all', TWO);
  const n = page.locator('#letter-N b');
  await expect(n.filter({ hasText: 'Negroni' })).toHaveText(['Negroni']);
  await expect(page.getByRole('heading', { name: '204 drinks' })).toBeVisible();
  await page.goto('./#/drink/my-b');
  await page.getByRole('button', { name: 'Make this the main one' }).click();
  await expect(cards(page).nth(2)).toContainText('main one');
  await expect(page.getByRole('button', { name: 'Make this the main one' })).toHaveCount(0);
  await page.goto('./#/all');
  await expect(n.filter({ hasText: 'Negroni' })).toHaveText(['Winter Negroni']); // still under N
  await expect(page.getByRole('heading', { name: '204 drinks' })).toBeVisible();
  // Searching finds every version.
  await page.getByRole('searchbox').fill('negroni');
  await expect(page.locator('.index-rows b').filter({ hasText: /^(Negroni|My Negroni|Winter Negroni)$/ })).toHaveCount(3);
  // Deleting it brings the original back, and Undo restores the choice.
  await page.goto('./#/drink/my-b');
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).main, KEY)).toEqual({});
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).main, KEY)).toEqual({ negroni: 'my-b' });
});

for (const motion of ['no-preference', 'reduce'] as const) {
  test.describe(`comparing, with motion: ${motion}`, () => {
    test.use({ contextOptions: { reducedMotion: motion } });
    test('swipe, tap or use the arrow keys, and Back leaves the stack at once', async ({ page }) => {
      await open(page, 'learn', TWO);
      await page.evaluate(() => { location.hash = '#/drink/negroni'; });
      await expect(title(page)).toHaveText('Negroni');
      for (const name of ['My Negroni', 'Winter Negroni', 'Negroni']) { // around and back to the first
        await swipe(page, -220);
        await expect(title(page)).toHaveText(name);
        await settled(page);
      }
      await swipe(page, 220);
      await expect(title(page)).toHaveText('Winter Negroni');
      await settled(page);
      await cards(page).nth(1).click();
      await expect(title(page)).toHaveText('My Negroni');
      await expect(cards(page).nth(1)).toHaveAttribute('aria-pressed', 'true');
      await settled(page);
      await page.keyboard.press('ArrowLeft');
      await expect(title(page)).toHaveText('Negroni');
      await settled(page);
      await page.goBack();
      await expect(title(page)).toHaveText('Learn');
    });
  });
}

test('a menu drink with a known name becomes a version of that drink', async ({ page }) => {
  await open(page, 'scan');
  await page.getByRole('button', { name: 'Type it in' }).click();
  await page.getByLabel('The menu, one drink after another').fill('Mojito\nrum, mint, lime, ginger, soda\n\nGarden Party\ngin, elderflower, cucumber, lemon, soda');
  await page.getByRole('button', { name: /^Save all/ }).click();
  await page.getByRole('link', { name: 'Open recipe' }).first().click();
  await expect(title(page)).toHaveText('My Mojito');
  await expect(cards(page)).toHaveText([/^Mojito\s*Original, main one$/, /^My Mojito\s*Yours$/]);
  await page.goBack();
  await page.getByRole('link', { name: 'Open recipe' }).nth(1).click();
  await expect(title(page)).toHaveText('Garden Party');
  await expect(cards(page)).toHaveCount(0);
});

test('the dice shows a drink once, as its main version', async ({ page }) => {
  await open(page, 'random/negroni', { ...TWO, main: { negroni: 'my-a' }, have: ['gin', 'red-aperitivo', 'sweet-vermouth'], pick: 'ready' });
  await page.getByRole('button', { name: 'Surprise me' }).click();
  await expect(title(page)).toHaveText('My Negroni');
});

test.describe('accessibility and layout', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  for (const theme of ['light', 'dark'] as const) {
    test(theme, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await open(page, 'drink/my-a', { ...TWO, settings: { theme } });
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }
});
