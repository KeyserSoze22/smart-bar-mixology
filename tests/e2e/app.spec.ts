// ============================================================================
// MAIN JOURNEYS: what people actually do, start to finish
// ============================================================================
import { PRODUCTS } from '../../src/data/menuWords';
import { readFileSync } from 'node:fs';
import { expect, HOME, open, tab, test } from './helpers';

test('asks about age once, and "no" opens zero-proof mode', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'No, show zero-proof drinks' }).click();
  await page.getByRole('link', { name: /^See all \d+ drinks, A to Z$/ }).click();
  // The list shows the taste, because "Alcohol-free" would be true of every one.
  await expect(page.locator('.index-rows a')).toHaveCount(40);
  await expect(page.locator('.index-rows small').filter({ hasText: /Alcohol-free|Light|Medium|Strong/ })).toHaveCount(0);
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Scan' })).toHaveCount(0);
  // A direct link to an alcoholic drink stays hidden too.
  await page.goto('./#/drink/negroni');
  await expect(page.getByRole('heading', { name: 'Drink not found' })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Are you old enough')).toHaveCount(0);
});

test('finds a drink by name, ingredient and filter', async ({ page }) => {
  await open(page, 'all');
  const search = page.getByRole('searchbox');
  await search.fill('negroni');
  await expect(page.locator('.index-rows b').first()).toHaveText('Negroni');
  await search.fill('mezcal');
  await expect(page.locator('.index-rows a').first()).toBeVisible();
  await search.fill('zzzz');
  await expect(page.getByText('Nothing matches')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByRole('button', { name: 'Gin', exact: true }).click();
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.getByRole('button', { name: 'Three ingredients or fewer' }).click();
  await page.getByRole('button', { name: /^Show \d+ drinks$/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Remove Three ingredients or fewer' })).toBeVisible();
  await page.locator('.index-rows a').first().click();
  await expect(page.getByRole('heading', { name: 'Ingredients' })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Gin', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('scales a recipe, makes a pitcher and switches units', async ({ page }) => {
  await open(page, 'drink/negroni');
  await expect(page.getByText('1 oz').first()).toBeVisible();
  for (let i = 0; i < 7; i++) await page.getByRole('button', { name: 'More: Servings' }).click();
  await expect(page.getByText('8 drinks')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Make it as a pitcher' })).toBeVisible();
  await page.goto('./#/settings');
  await page.getByRole('button', { name: 'ml', exact: true }).click();
  await page.goto('./#/drink/negroni');
  await expect(page.locator('.lines b').first()).toHaveText('30 ml');
});

test('ticks steps off and runs a timer', async ({ page }) => {
  await page.clock.install();
  await open(page, 'drink/daiquiri');
  const step = page.locator('.steps li').first();
  await step.getByRole('button').first().click();
  await expect(step).toHaveAttribute('data-done', 'true');
  await page.getByRole('button', { name: /^Start .+ timer$/ }).click();
  await expect(page.getByRole('button', { name: /Stop timer/ })).toBeVisible();
  await page.clock.runFor(20_000);
  await expect(page.locator('.steps li[data-done="true"]')).toHaveCount(2);
});

test('shows what the shelf can make, and what to buy next', async ({ page }) => {
  await open(page, 'bar');
  await page.getByRole('button', { name: 'Start with the basics' }).click();
  await page.getByRole('button', { name: /^Can make/ }).click();
  await expect(page.locator('.card').first()).toBeVisible();
  await page.getByRole('button', { name: /One away/ }).click();
  await expect(page.locator('.buys li').first()).toBeVisible();
  await page.reload();
  await expect(page.locator('.tabs-row')).toBeVisible(); // the shelf was saved
});

test('adds drinks up into one shopping list', async ({ page }) => {
  await open(page, 'drink/margarita', { have: ['lime'] });
  await page.getByRole('button', { name: 'Add to shopping list' }).click();
  await page.goto('./#/drink/daiquiri');
  await page.getByRole('button', { name: 'Add to shopping list' }).click();
  await page.goto('./#/list');
  await expect(page.locator('.menu li')).toHaveCount(2);
  await expect(page.locator('.shop').getByText('Blanco tequila')).toBeVisible();
  await expect(page.locator('.shop').getByText(/^Limes?$/)).toHaveCount(0); // already owned
  await page.getByPlaceholder('Ice, napkins, snacks').fill('Napkins');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByLabel('Napkins', { exact: true }).check();
  await page.reload();
  await expect(page.getByLabel('Napkins', { exact: true })).toBeChecked();
});

test('turns a ratio into a saved recipe, then edits and deletes it', async ({ page }) => {
  await open(page, 'lab');
  await page.getByRole('button', { name: 'Save as my recipe' }).click();
  await page.getByLabel('Name').fill('Porch Light');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.getByRole('heading', { name: 'Porch Light', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Edit' }).click();
  await page.getByLabel('Name').fill('Porch Lamp');
  await page.getByRole('button', { name: /^Save/ }).click();
  await expect(page.getByRole('heading', { name: 'Porch Lamp', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('heading', { name: HOME, level: 1 })).toBeVisible();
  await page.getByRole('searchbox').fill('Porch Lamp');
  await expect(page.getByRole('link', { name: 'Porch Lamp' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('link', { name: 'Porch Lamp' })).toBeVisible();
});

/** Product names stand in one file only. */
const PRODUCT = PRODUCTS['coffee-liqueur']!.split('|')[0]!;
test('finds an ingredient by the name on the bottle', async ({ page }) => {
  await open(page, 'edit', { have: ['gin'] });
  await page.getByRole('button', { name: 'Ingredient 1: London dry gin' }).click();
  await expect(page.locator('.pick').first()).toContainText('On your shelf');
  await page.getByLabel('Find an ingredient').fill(PRODUCT);
  await page.getByRole('button', { name: 'Coffee liqueur' }).click();
  await expect(page.getByRole('button', { name: 'Ingredient 1: Coffee liqueur' })).toBeVisible();
  // The phone's Back closes the sheet and stays in the recipe.
  await page.getByRole('button', { name: 'Add ingredient' }).click();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'New recipe' })).toBeVisible();
  await page.goto('./#/bar');
  await page.getByRole('button', { name: 'My shelf' }).click();
  await page.getByLabel('Find an ingredient').fill(PRODUCT);
  await page.getByRole('button', { name: 'Coffee liqueur' }).click();
  await expect(page.getByRole('button', { name: 'Coffee liqueur' })).toHaveAttribute('aria-pressed', 'true');
});

test('writes a recipe by hand in milliliters, with soda added last', async ({ page }) => {
  await open(page, 'edit', { settings: { units: 'ml' } });
  await page.getByLabel('Name').fill('Garden Fizz');
  const amount = page.getByLabel('Amount 1', { exact: true });
  await expect(amount).toHaveValue('60');
  await amount.fill('');
  await amount.pressSequentially('0.05');
  await expect(amount).toHaveValue('0.05');
  await amount.fill('45');
  await page.getByRole('button', { name: 'Add ingredient' }).click();
  await page.getByLabel('Find an ingredient').fill('soda w');
  await page.getByRole('button', { name: 'Soda water', exact: true }).click();
  await page.getByLabel('Measure 4').selectOption('oz');
  await page.getByLabel('Amount 4').fill('90');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.locator('.lines b').first()).toHaveText('45 ml');
  await expect(page.getByText('Add the gin, lemon juice and simple syrup to the shaker.')).toBeVisible();
  await expect(page.getByText(/^Top with the soda water/)).toBeVisible();
});

test('saves a backup and restores it', async ({ page }) => {
  await open(page, 'settings', { favourites: ['negroni'] });
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup' }).click()]);
  const backup = readFileSync(await download.path(), 'utf8');
  expect(JSON.parse(backup).favourites).toEqual(['negroni']);
  const chooser = page.locator('input[type=file]');
  await chooser.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('not a backup') });
  await expect(page.getByText('That file is not a Cosmic Mixology backup')).toBeVisible();
  await chooser.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(backup.replace('negroni', 'daiquiri')) });
  await expect(page.getByText('Backup restored')).toBeVisible();
  await page.goto('./#/all');
  await page.getByRole('button', { name: 'Favorites', exact: true }).click();
  await expect(page.locator('.index-rows b')).toHaveText(['Daiquiri']);
});

test('the back button closes the filter sheet, not the screen', async ({ page }) => {
  await open(page, 'learn');
  await tab(page, 'Home').click();
  await page.getByRole('link', { name: /^All \d+$/ }).click();
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'All drinks', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'All drinks', level: 1 })).toBeVisible();
});

test('forgives a misspelled drink', async ({ page }) => {
  await open(page);
  await page.getByRole('searchbox').fill('margharita');
  await expect(page.getByRole('heading', { name: 'Closest to “margharita”' })).toBeVisible();
  await expect(page.locator('.index-rows b').first()).toContainText('Margarita');
});

test('links the shelf, the list and the drinks together', async ({ page }) => {
  await open(page, '', { have: ['gin', 'lemon'] });
  await expect(page.getByRole('link', { name: 'What can I make? Tick what you have' })).toBeVisible();
  await page.goto('./#/drink/daiquiri');
  await page.getByRole('button', { name: 'Add to shopping list' }).click();
  await page.getByRole('button', { name: 'View list' }).click();
  await page.getByRole('checkbox', { name: /White rum/ }).check();
  await page.getByRole('checkbox', { name: /Lime/ }).check();
  await page.getByRole('button', { name: 'Put 2 ticked items in my bar' }).click();
  await expect(page.getByText('You already have everything.')).toBeVisible();
  await tab(page, 'Home').click();
  await page.getByRole('link', { name: /^What can I make\? \d+ drinks? right now$/ }).click();
  await expect(page.getByRole('button', { name: 'Can make' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('link', { name: /^Daiquiri.*Ready to make$/ })).toBeVisible();
});

test('undo brings things back', async ({ page }) => {
  await open(page, 'list', { menu: [{ id: 'mojito', servings: 1 }], have: ['gin'] });
  await page.getByRole('button', { name: 'Less: Mojito servings' }).click();
  await expect(page.getByText('Plan some drinks')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.menu li')).toHaveCount(1);
  await tab(page, 'My bar').click();
  await page.getByRole('button', { name: /^My shelf/ }).click();
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(page.getByText('What is on your shelf?')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'My shelf (1)' })).toBeVisible();
});

test('makes your own version, and keeps it if you leave halfway', async ({ page }) => {
  await open(page, 'drink/margarita');
  await page.getByRole('button', { name: 'My own version' }).click();
  await expect(page.getByLabel('Name')).toHaveValue('My Margarita');
  await page.getByLabel('Name').fill('Tuesday Margarita');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Margarita', level: 1 })).toBeVisible();
  await page.goForward();
  await expect(page.getByLabel('Name')).toHaveValue('Tuesday Margarita');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.getByRole('heading', { name: 'Tuesday Margarita', level: 1 })).toBeVisible();
});

test('keeps notes without leaving the box, and lists recent drinks', async ({ page }) => {
  await open(page, 'drink/negroni');
  await page.getByLabel('Your notes').fill('Half the gin');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('smart-bar-v5')!).notes.negroni)).toBe('Half the gin');
  await page.goto('./#/drink/mojito');
  await expect(page.getByRole('heading', { name: 'Mojito', level: 1 })).toBeVisible();
  await tab(page, 'Home').click();
  await expect(page.locator('.recent')).toHaveText(['Mojito', 'Negroni']);
});

test('is dark by default, even on a device set to light, and remembers a change', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await open(page, 'settings');
  const bar = page.locator('meta[name="theme-color"]');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(bar).toHaveAttribute('content', '#07071a');
  await page.getByRole('button', { name: 'Light', exact: true }).click();
  await expect(bar).toHaveAttribute('content', '#f5f3fb');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  // Auto follows the device, also while the app is open.
  await page.getByRole('button', { name: 'Auto', exact: true }).click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(bar).toHaveAttribute('content', '#07071a');
});

test('moves focus to the new screen', async ({ page }) => {
  await open(page);
  await page.locator('.today').click();
  await expect(page.locator('.hero')).toBeVisible();
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('main');
});

test('works with no connection after the first visit', async ({ page, context }) => {
  await open(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForFunction(() => caches.keys().then((k) => k.length > 0));
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('link', { name: /^See all \d+ drinks, A to Z$/ })).toBeVisible();
  await page.goto('./#/drink/mojito');
  await expect(page.getByRole('heading', { name: 'Mojito', level: 1 })).toBeVisible();
});

test('never contacts another site', async ({ page, baseURL }) => {
  const outside: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith(baseURL!) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  for (const hash of ['', 'bar', 'lab', 'list', 'learn', 'settings', 'drink/negroni']) await open(page, hash);
  expect(outside).toEqual([]);
});
