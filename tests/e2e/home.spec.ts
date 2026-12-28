// ============================================================================
// HOME AND THE INDEX
// The front page is a place to start. The full list has its own address, remembers
// where you were when you come Back, and starts fresh when you open it again.
// ============================================================================
import { expect, HOME, open, tab, test } from './helpers';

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
