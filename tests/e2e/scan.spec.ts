// ============================================================================
// READING A MENU
// Uses the real text reader on a real picture, tests/fixtures/menu.jpg, so nothing in
// between is pretended. All names on it are made up.
// ============================================================================
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { expect, HOME, KEY, open, test } from './helpers';

const MENU = [['Smoke Signal', 'mezcal, grapefruit, lime, agave', '15'], ['Garden Party', 'gin, elderflower, cucumber, lemon, soda', '13'], ['Negroni', 'gin, bitter aperitivo, sweet vermouth', '12']] as const;
const AS_TEXT = MENU.map(([name, list, price]) => `${name} ${price}\n${list}`).join('\n\n');

/** The same menu as a printed page, a little crooked, on a dark table. */
const PHOTO = fileURLToPath(new URL('../fixtures/menu.jpg', import.meta.url));
const choose = (page: Page) => page.getByLabel('Choose a photo of a menu').setInputFiles(PHOTO);
const results = (page: Page) => page.locator('.results li');

test('reads a photo on the device, then works offline', async ({ page, context, baseURL }) => {
  test.slow(); // it starts a whole text reader, twice
  const outside: string[] = [];
  context.on('request', (r) => { if (!r.url().startsWith(baseURL!) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  await open(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.getByRole('link', { name: 'Read a menu' }).click();
  await choose(page);
  await expect(results(page)).toHaveCount(3, { timeout: 30_000 });
  await expect(page.locator('.results h3')).toHaveText(['Smoke Signal', 'Garden Party', 'Negroni']);
  await expect(results(page).nth(0)).toContainText('2 oz mezcal');
  await expect(results(page).nth(1)).toContainText('We added simple syrup, which menus often leave out.');
  await expect(results(page).nth(2)).toContainText('The same parts as the Negroni');
  expect(outside).toEqual([]);

  await page.getByRole('button', { name: 'Start over' }).click();
  await context.setOffline(true);
  await choose(page);
  await expect(results(page)).toHaveCount(3, { timeout: 30_000 });
});

test('saves a guess as an own recipe, and comes back to the list', async ({ page }) => {
  await open(page, 'scan');
  await page.getByRole('button', { name: 'Type it in' }).click();
  await page.getByLabel('The menu, one drink after another').fill(AS_TEXT);
  await expect(results(page)).toHaveCount(3);
  await results(page).nth(0).getByRole('button', { name: 'Save' }).click();
  await results(page).nth(0).getByRole('link', { name: 'Open recipe' }).click();
  await expect(page.getByRole('heading', { name: 'Smoke Signal', level: 1 })).toBeVisible();
  await expect(page.getByText('A best guess from a menu. The bar’s own recipe may differ.')).toBeVisible();
  const [recipe] = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).custom, KEY);
  expect(recipe).toMatchObject({ name: 'Smoke Signal', base: 'agave', custom: true });
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(results(page)).toHaveCount(3);
  // It is still marked as saved, so it cannot be saved twice by accident.
  await expect(results(page).nth(0)).toContainText('Saved');
  await expect(results(page).nth(0).getByRole('button', { name: 'Save' })).toHaveCount(0);
  // A drink the app already has is opened, not saved a second time.
  await expect(results(page).nth(2).getByRole('link', { name: 'Open recipe' })).toHaveAttribute('href', '#/drink/negroni');
  await expect(results(page).nth(2).getByRole('button', { name: 'Save' })).toHaveCount(0);
});

test('hands a guess to the editor to adjust', async ({ page }) => {
  await open(page, 'scan');
  await page.getByRole('button', { name: 'Type it in' }).click();
  await page.getByLabel('The menu, one drink after another').fill('Garden Party\ngin, elderflower, lemon, lavender syrup');
  await expect(results(page)).toContainText('Not counted: lavender.');
  await results(page).getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByLabel('Name')).toHaveValue('Garden Party');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.getByRole('heading', { name: 'Garden Party', level: 1 })).toBeVisible();
});

test('saves them all at once with Undo, and edits the saved copy', async ({ page }) => {
  await open(page, 'scan');
  await page.getByRole('button', { name: 'Type it in' }).click();
  await page.getByLabel('The menu, one drink after another').fill(AS_TEXT);
  const custom = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).custom.map((r: { name: string }) => r.name), KEY);
  const all = page.getByRole('button', { name: 'Save all 2 new' }); // the app already has a Negroni
  await all.click();
  await expect.poll(custom).toEqual(['Smoke Signal', 'Garden Party']);
  await expect(all).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(custom).toEqual([]);
  await all.click();

  // Edit changes that copy, under a new name too, and the menu still knows it.
  await results(page).nth(1).getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByRole('heading', { name: 'Edit recipe', level: 1 })).toBeVisible();
  await page.getByLabel('Name').fill('Patio Party');
  await page.getByLabel('Amount 1').fill('1.75');
  await page.getByRole('button', { name: /^Save/ }).click();
  await expect(page.getByRole('heading', { name: 'Patio Party', level: 1 })).toBeVisible();
  await expect.poll(custom).toEqual(['Smoke Signal', 'Patio Party']);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(results(page).nth(1)).toContainText('Saved');
  await results(page).nth(1).getByRole('link', { name: 'Open recipe' }).click();
  await expect(page.locator('.lines')).toContainText('1¾ oz');

  // Both are easy to find again.
  await page.goto('./#/');
  await expect(page.getByRole('heading', { name: 'Your recipes' })).toBeVisible();
  await page.goto('./#/all/mine');
  await expect(page.locator('.index-rows b')).toHaveText(['Patio Party', 'Smoke Signal']);
});

test('a guess edited before it was saved also counts as saved', async ({ page }) => {
  await open(page, 'scan');
  await page.getByRole('button', { name: 'Type it in' }).click();
  await page.getByLabel('The menu, one drink after another').fill(AS_TEXT);
  await results(page).nth(0).getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Name').fill('Campfire');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.getByRole('heading', { name: 'Campfire', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(results(page).nth(0)).toContainText('Saved');
  await results(page).nth(0).getByRole('link', { name: 'Open recipe' }).click();
  await expect(page.getByRole('heading', { name: 'Campfire', level: 1 })).toBeVisible();
});

test('says so when a file is not a picture, and can be cancelled', async ({ page, problems }) => {
  await open(page, 'scan');
  await page.getByLabel('Choose a photo of a menu').setInputFiles({ name: 'menu.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') });
  await expect(page.getByRole('alert')).toHaveText('This file is not a picture this device can open.');
  await page.route('**/reader/**', () => {}); // a connection that never answers
  await choose(page);
  await expect(page.getByText('Getting the text reader ready')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Your photo of the menu' }).locator('canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: 'Take a photo' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  // Late news from the reader must not bring the waiting screen back.
  await page.waitForTimeout(400);
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  // Playwright's recorder tries to copy the photo that is being opened, and our security
  // policy refuses. Without the recorder (--trace=off) there is no message.
  problems.splice(0, problems.length, ...problems.filter((p) => !p.startsWith("Connecting to 'blob:")));
});

test('is not offered where alcohol is hidden', async ({ page }) => {
  await open(page, 'scan', { settings: { show: 'zero' } });
  await expect(page.getByRole('heading', { name: HOME, level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Read a menu' })).toHaveCount(0);
  await page.goto('./zero/#/scan');
  await expect(page.getByRole('heading', { name: HOME, level: 1 })).toBeVisible();
});

test.describe('accessibility and layout', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  for (const theme of ['light', 'dark'] as const) {
    test(`${theme}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await open(page, 'scan', { settings: { theme } });
      const check = async (state: string) => {
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`), state).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), state).toBeLessThanOrEqual(0);
      };
      await check('start');
      await page.getByRole('button', { name: 'Type it in' }).click();
      await page.getByLabel('The menu, one drink after another').fill(AS_TEXT);
      await expect(results(page)).toHaveCount(3);
      await check('results');
    });
  }
});
