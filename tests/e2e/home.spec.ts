// ============================================================================
// HOME AND THE INDEX
// The front page is a place to start. The full list has its own address, remembers
// where you were when you come Back, and starts fresh when you open it again.
// ============================================================================
import type { Page } from '@playwright/test';
import { expect, HOME, KEY, open, tab, test } from './helpers';

test('home is short, and searching starts right there', async ({ page }) => {
  await open(page);
  await expect(page.getByText('Drink of the day')).toBeVisible();
  await expect(page.locator('.index-rows')).toHaveCount(0);
  const search = page.getByRole('searchbox');
  await search.pressSequentially('negr');
  await expect(search).toBeFocused();
  await expect(page.locator('.index-rows b').first()).toHaveText('Negroni');
  await page.locator('.index-rows a').first().click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(search).toHaveValue('negr');
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(page.getByText('Drink of the day')).toBeVisible();
});

test('a letter jumps down the list, Back returns there, and a new visit starts at the top', async ({ page }) => {
  await open(page);
  await page.getByRole('link', { name: /^All \d+$/ }).click();
  await expect(page.getByRole('heading', { name: 'All drinks', level: 1 })).toBeVisible();
  for (const letter of ['T', 'C', 'S']) {
    await page.getByRole('navigation', { name: 'Jump to a letter' }).getByRole('button', { name: letter, exact: true }).click();
    // The first drink of that letter is on screen, just below the letters.
    await expect.poll(() => page.evaluate((l) => {
      const row = document.querySelector(`#letter-${l} li`)!.getBoundingClientRect().top;
      const bar = document.querySelector('.letters')!.getBoundingClientRect().bottom;
      return row >= bar && row < bar + 60;
    }, letter), letter).toBe(true);
  }
  const place = await page.evaluate(() => scrollY);
  await page.locator('#letter-S a').first().click();
  await expect(page.getByRole('heading', { name: 'Ingredients' })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(place);
  await tab(page, 'Home').click();
  await expect(page.getByRole('heading', { name: HOME })).toBeVisible();
  await page.getByRole('link', { name: /^All \d+$/ }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('home opens the list already filtered, and Back keeps changes to it', async ({ page }) => {
  await open(page);
  await page.getByRole('link', { name: /^Gin \d+ drinks$/ }).click();
  await expect(page).toHaveURL(/#\/all\/gin$/);
  await expect(page.getByRole('button', { name: 'Gin', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Rum', exact: true }).click();
  await page.locator('.index-rows a').first().click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Rum', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await tab(page, 'Home').click();
  await page.getByRole('link', { name: /^Sours \d+ drinks$/ }).click();
  await expect(page.getByRole('button', { name: 'Remove Sours' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rum', exact: true })).toHaveAttribute('aria-pressed', 'false');
});

test('the list can show cards instead, and remembers that', async ({ page }) => {
  await open(page, 'all');
  await page.getByRole('button', { name: 'Show as cards' }).click();
  await expect(page.locator('.grid .card').first()).toBeVisible();
  await expect(page.locator('.index-rows')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('smart-bar-v5')!).settings.view)).toBe('cards');
  await page.reload();
  await expect(page.locator('.grid .card').first()).toBeVisible();
  await page.getByRole('button', { name: 'Show as a list' }).click();
  await expect(page.locator('.index-rows').first()).toBeVisible();
});

test('every word the home page links to finds drinks', async ({ page }) => {
  await open(page, '', { have: ['gin', 'lemon', 'simple-syrup', 'lime', 'white-rum', 'soda-water'], favourites: ['negroni'] });
  const links = [...new Set(await page.locator('a[href^="#/all/"]').evaluateAll((all) => all.map((a) => a.getAttribute('href')!)))];
  expect(links.length).toBeGreaterThan(18);
  for (const link of links) {
    await page.evaluate((to) => { location.hash = to; }, link);
    await expect(page.locator('.index-rows a').first(), link).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clear', exact: true }), link).toBeVisible();
  }
});

// --- One name, one drink ------------------------------------------------------------
const own = (id: string, name: string) => ({ id, name, base: 'gin', style: 'sour', method: 'shake', glass: 'coupe', colors: ['#ffffff'], garnish: '', blurb: '', taste: ['tart'], lines: [{ id: 'gin', amount: 2, unit: 'oz' }, { id: 'lemon-juice', amount: 1, unit: 'oz' }] });
const names = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).custom.map((r: { name: string }) => r.name), KEY);

test('the editor refuses a name another drink has, but keeps a drink its own', async ({ page }) => {
  await open(page, 'edit/new', { custom: [own('my-porch', 'Porch Light')] });
  for (const name of [' pina  COLADA', 'porch light']) {
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Save recipe' }).click();
    await expect(page.getByRole('alert')).toContainText('There is already a drink called');
  }
  await page.getByLabel('Name').fill('Porch Lamp');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.getByRole('heading', { name: 'Porch Lamp', level: 1 })).toBeVisible();
  await page.goto('./#/edit/my-porch');
  await page.getByLabel('Amount 1').fill('1.5');
  await page.getByRole('button', { name: /^Save/ }).click();
  await expect(page.getByRole('heading', { name: 'Porch Light', level: 1 })).toBeVisible();
  expect(await names(page)).toEqual(['Porch Lamp', 'Porch Light']);
});

test('older data with twins gets separate names, and nothing is lost', async ({ page }) => {
  await open(page, 'all/mine', { custom: [own('my-a', 'Porch Light'), own('my-b', 'porch light'), own('my-c', 'Negroni')] });
  await expect(page.locator('.index-rows b')).toHaveText(['My Negroni', 'My porch light', 'Porch Light']);
});

test('a menu drink with a name the app has gets its own', async ({ page }) => {
  await open(page, 'scan');
  await page.getByRole('button', { name: 'Type it in' }).click();
  await page.getByLabel('The menu, one drink after another').fill('Mojito\nmezcal, pineapple, lime, agave');
  const result = page.locator('.results > li');
  await result.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved as My Mojito')).toBeVisible();
  await expect(result).toContainText('Saved');
  expect(await names(page)).toEqual(['My Mojito']);
  // The same name with other ingredients is another drink, and can be saved as well.
  await page.getByLabel('The menu, one drink after another').fill('Mojito\nmezcal, grapefruit, lime, agave');
  await result.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved as My Mojito 2')).toBeVisible();
  expect(await names(page)).toEqual(['My Mojito', 'My Mojito 2']);
  // The first one is still recognized, also after the app was closed.
  await page.getByLabel('The menu, one drink after another').fill('Mojito\nmezcal, pineapple, lime, agave');
  await expect(result).toContainText('Saved');
});
