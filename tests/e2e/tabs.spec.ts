// ============================================================================
// TABS: five at the bottom, and the screens that share one
// ============================================================================
import { expect, open, tab, test } from './helpers';

test('five tabs, each lit on its own screens', async ({ page }) => {
  await open(page, '');
  const names = ['Home', 'Random', 'Scan', 'My bar', 'Learn'];
  await expect(page.locator('.tabs a:not(.wordmark, .only-wide) > span')).toHaveText(names);
  for (const [hash, name] of [['drink/negroni', 'Home'], ['scan', 'Scan'], ['bar', 'My bar'], ['list', 'My bar'], ['party', 'My bar'], ['learn', 'Learn'], ['learn/syrups', 'Learn'], ['lab', 'Learn']] as const) {
    await page.goto(`./#/${hash}`);
    await expect(tab(page, name), hash).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.tabs [aria-current]'), hash).toHaveCount(1);
  }
});

test('Scan opens the menu reader with one tap', async ({ page }) => {
  await open(page, '');
  await tab(page, 'Scan').click();
  await expect(page.getByRole('heading', { name: 'Scan', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Take a photo' })).toBeVisible();
});

test('My bar and the shopping list lead to each other, and Back returns', async ({ page }) => {
  await open(page, 'bar', { have: ['gin', 'lime', 'simple-syrup'], menu: [{ id: 'mojito', servings: 2 }] });
  await expect(tab(page, 'My bar')).toBeVisible();
  await page.getByRole('button', { name: 'To buy' }).click();
  await expect(page.getByRole('heading', { name: 'Shopping list', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'To buy' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /^My shelf/ }).click();
  await expect(page.getByRole('heading', { name: 'My bar', level: 1 })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Your shelf' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Shopping list', level: 1 })).toBeVisible();
});

test('with nothing on the shelf, the list is still one tap away', async ({ page }) => {
  await open(page, 'bar');
  await expect(page.getByRole('button', { name: /^Can make/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'To buy' }).click();
  await expect(page.getByRole('heading', { name: 'Shopping list', level: 1 })).toBeVisible();
});

test('the ratio lab is part of Learn', async ({ page }) => {
  await open(page, 'learn');
  await page.getByRole('button', { name: 'Ratio lab' }).click();
  await expect(page.getByRole('heading', { name: 'Ratio lab', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Guides' }).click();
  await expect(page.getByRole('heading', { name: 'Learn', level: 1 })).toBeVisible();
});

test('without alcohol there is no lab and no Scan tab', async ({ page }) => {
  await open(page, 'learn', { settings: { show: 'zero' } });
  await expect(page.getByRole('heading', { name: 'Learn', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ratio lab' })).toHaveCount(0);
  await expect(tab(page, 'Scan')).toHaveCount(0);
});

test('the shelf shows what most drinks need, and the rest on demand', async ({ page }) => {
  await open(page, 'bar', { have: ['gin', 'absinthe'] });
  await page.getByRole('button', { name: /^My shelf/ }).click();
  const spirits = page.getByRole('group', { name: /^Spirits/ });
  await expect(spirits).toContainText(/2 of \d+/);
  // What is owned always shows, however rare.
  await expect(spirits.getByRole('button', { name: 'Absinthe' })).toHaveAttribute('aria-pressed', 'true');
  const few = await spirits.getByRole('button').count();
  await spirits.getByRole('button', { name: 'Absinthe' }).click();
  await expect(spirits.getByRole('button', { name: 'Absinthe' })).toHaveAttribute('aria-pressed', 'false');
  await spirits.getByRole('button', { name: /^\d+ more$/ }).click();
  expect(await spirits.getByRole('button').count()).toBeGreaterThan(few);
  await spirits.getByRole('button', { name: 'Fewer' }).click();
  await expect(spirits.getByRole('button')).toHaveCount(few);
  // Enter ticks the first match, for people who type their whole shelf.
  await page.getByLabel('Find an ingredient').fill('campfire');
  await page.getByLabel('Find an ingredient').fill('mezc');
  await page.getByLabel('Find an ingredient').press('Enter');
  await expect(spirits.getByRole('button', { name: 'Mezcal' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Find an ingredient')).toHaveValue('');
});

test('settings lead to each of their parts', async ({ page }) => {
  await open(page, 'settings');
  await page.getByRole('navigation', { name: 'Jump to' }).getByRole('button', { name: 'Your data' }).click();
  await expect(page.getByRole('heading', { name: 'Your data' })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Your data' })).toBeInViewport();
});

test('coming back from a recipe shows the view you left', async ({ page }) => {
  await open(page, 'list', { have: ['gin', 'lime', 'simple-syrup'] });
  await page.getByRole('button', { name: /^My shelf/ }).click();
  await expect(page.getByRole('region', { name: 'Your shelf' })).toBeVisible();
  await page.getByRole('button', { name: /^Can make/ }).click();
  await page.getByRole('link', { name: /Gimlet/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Gimlet', level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('button', { name: /^Can make/ })).toHaveAttribute('aria-pressed', 'true');
});
