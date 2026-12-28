// ============================================================================
// READING A MENU
// Uses the real text reader on real files in tests/fixtures, so nothing in between is
// pretended: a photo, the same photo with a lamp's glare on it, a PDF with text on two
// pages, and a scanned PDF. All names on them are made up.
// ============================================================================
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, HOME, KEY, open, test } from './helpers';

const MENU = [['Smoke Signal', 'mezcal, grapefruit, lime, agave', '15'], ['Garden Party', 'gin, elderflower, cucumber, lemon, soda', '13'], ['Negroni', 'gin, bitter aperitivo, sweet vermouth', '12']] as const;
const AS_TEXT = MENU.map(([name, list, price]) => `${name} ${price}\n${list}`).join('\n\n');

/** The same menu as a printed page, a little crooked, on a dark table. */
const fixture = (name: string) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));
const choose = (page: Page, ...names: string[]) => page.getByLabel('Choose photos or a PDF of a menu').setInputFiles((names.length ? names : ['menu.jpg']).map(fixture));
const results = (page: Page) => page.locator('.results > li');

test('reads a photo on the device, then works offline', async ({ page, context, baseURL }) => {
  test.slow(); // it starts a whole text reader, twice
  const outside: string[] = [];
  context.on('request', (r) => { if (!r.url().startsWith(baseURL!) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  await open(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.locator('nav').getByRole('link', { name: 'Scan' }).click();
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

test('asks for a second photo when the first is hard to read, and fills the gaps', async ({ page }) => {
  test.slow();
  await open(page, 'scan');
  await choose(page, 'menu-glare.jpg');
  const ask = page.locator('.ask');
  await expect(ask).toContainText('One drink was hard to read', { timeout: 30_000 });
  await expect(ask).toContainText('Not sure about Garden');
  await expect(page.locator('.results h3', { hasText: 'Garden Party' })).toHaveCount(0);
  await choose(page); // the same menu, without the glare
  await expect(page.locator('.results h3')).toHaveText(['Smoke Signal', 'Garden Party', 'Negroni'], { timeout: 30_000 });
  await expect(results(page).nth(1)).toContainText('elderflower');
  await expect(ask).toHaveCount(0);
  await expect(page.locator('.toast')).toContainText(/1 more drink found|The gaps are filled/);
});

test('gives bar tips that fit the drink, and how to match the original', async ({ page }) => {
  await open(page, 'scan');
  await page.getByRole('button', { name: 'Type it in' }).click();
  await page.getByLabel('The menu, one drink after another').fill('Velvet Hour\nbourbon, amaro, sweet vermouth, orange bitters');
  const tips = results(page).locator('.bar-tips');
  await expect(tips.getByText('A fresh bottle')).toBeHidden();
  await tips.getByText('Make it like a bar').click();
  await expect(tips.getByText('A fresh bottle')).toBeVisible();
  await expect(tips).toContainText('Match the original');
  // They stay with the drink after it is saved, but the app's own recipes have no original.
  await results(page).getByRole('button', { name: 'Save' }).click();
  await results(page).getByRole('link', { name: 'Open recipe' }).click();
  await expect(page.locator('.recipe .bar-tips')).toContainText('Match the original');
  await page.goto('./#/drink/negroni');
  await page.getByText('Make it like a bar').click();
  await expect(page.locator('.recipe .bar-tips li')).toHaveText([/^Do not build it in the glass/, /^Peel beats slice/, /^Equal means equal/, /^A clear cube/, /^A fresh bottle/]);
});

test('stops asking once a person says it is right', async ({ page }) => {
  test.slow();
  await open(page, 'scan');
  await choose(page, 'menu-glare.jpg');
  await page.getByRole('button', { name: 'It looks right' }).click({ timeout: 30_000 });
  await expect(page.locator('.ask, .doubt')).toHaveCount(0);
  await expect(page.locator('.results h3', { hasText: 'Smoke Signal' })).toBeVisible();
});

test('takes the text of a PDF, from every page, also offline', async ({ page, context, baseURL }) => {
  const asked: string[] = [];
  context.on('request', (r) => asked.push(r.url()));
  await open(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.locator('nav').getByRole('link', { name: 'Scan' }).click();
  await choose(page, 'menu.pdf');
  await expect(page.locator('.results h3')).toHaveText(['Smoke Signal', 'Garden Party', 'Negroni']);
  await expect(page.locator('.ask')).toHaveCount(0);
  // Text needs no text reader, and nothing leaves for another site.
  expect(asked.filter((url) => url.includes('traineddata'))).toEqual([]);
  expect(asked.filter((url) => !url.startsWith(baseURL!) && !/^(data|blob):/.test(url))).toEqual([]);
  await page.getByRole('button', { name: 'Start over' }).click();
  await context.setOffline(true);
  await choose(page, 'menu.pdf');
  await expect(results(page)).toHaveCount(3);
});

test('reads a scanned PDF like a photo', async ({ page }) => {
  test.slow();
  await open(page, 'scan');
  await choose(page, 'menu-scan.pdf');
  await expect(page.locator('.results h3')).toHaveText(['Smoke Signal', 'Garden Party', 'Negroni'], { timeout: 30_000 });
});

test('says so when a PDF is locked', async ({ page }) => {
  await open(page, 'scan');
  await choose(page, 'menu-locked.pdf');
  await expect(page.getByRole('alert')).toHaveText('This PDF is locked with a password. Take screenshots of it and choose those.');
});

test('takes a pasted text and a dropped file, and shows an example', async ({ page }) => {
  await open(page, 'scan');
  await page.getByRole('button', { name: 'Try an example' }).click();
  await expect(results(page)).toHaveCount(4);
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(results(page)).toHaveCount(0);
  await page.evaluate((text) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', text);
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  }, AS_TEXT);
  await expect(results(page)).toHaveCount(3);
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.evaluate((bytes) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File([Uint8Array.from(bytes)], 'menu.pdf', { type: 'application/pdf' }));
    for (const type of ['dragover', 'drop']) document.body.dispatchEvent(new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true }));
  }, [...readFileSync(fixture('menu.pdf'))]);
  await expect(results(page)).toHaveCount(3);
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
  await page.getByLabel('Choose photos or a PDF of a menu').setInputFiles({ name: 'menu.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') });
  await expect(page.getByRole('alert')).toHaveText('This device cannot open that file. Use a picture or a PDF, or take a screenshot of it.');
  await page.route('**/reader/**', () => {}); // a connection that never answers
  await choose(page);
  await expect(page.getByText('Getting the reader ready')).toBeVisible();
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
  await expect(page.getByRole('link', { name: /^Scan/ })).toHaveCount(0);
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

// --- Printed recipes ------------------------------------------------------------------
test('a photographed recipe keeps its own amounts', async ({ page }) => {
  test.slow();
  await open(page, 'scan');
  await choose(page, 'recipe.jpg');
  await expect(page.locator('.results h3')).toHaveText(['Garden Gate'], { timeout: 30_000 });
  const card = results(page).first();
  await expect(card.locator('.tag')).toHaveText('As printed');
  for (const amount of ['2 oz gin', '¾ oz lemon juice', '½ oz honey syrup', '6 leaves basil', '2 dashes orange bitters']) await expect(card).toContainText(amount, { ignoreCase: true });
  await card.getByRole('button', { name: 'Save' }).click();
  await card.getByRole('link', { name: 'Open recipe' }).click();
  await expect(page.getByRole('heading', { name: 'Garden Gate', level: 1 })).toBeVisible();
  await expect(page.locator('main')).toContainText('From a printed recipe.');
  await expect(page.locator('main')).toContainText('Garnish: basil leaf');
});

test('a recipe for many is shown for one', async ({ page }) => {
  await open(page, 'scan');
  await page.getByRole('button', { name: 'Type it in' }).click();
  await page.getByLabel('The menu, one drink after another').fill('Porch Pitcher\nServes 8\n16 oz gin\n6 oz lemon juice\n6 oz simple syrup\nStir and pour over ice.');
  await expect(results(page).first()).toContainText('2 oz gin');
  await expect(results(page).first()).toContainText('which makes 8. They are shown for one');
});
