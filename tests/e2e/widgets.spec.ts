// ============================================================================
// HOME PAGE WIDGETS, SETTINGS AND LEARN
// Arranging the home page, the drink of the day, leaving drinks out, and the guides.
// ============================================================================
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, HOME, KEY, open, tab, test } from './helpers';

const saved = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), KEY);
const BAR = ['gin', 'lemon', 'lime', 'simple-syrup', 'soda-water', 'tonic', 'red-aperitivo', 'sweet-vermouth'];

test('makes a widget of its own, and it is still there after a reload', async ({ page }) => {
  await open(page);
  await page.getByRole('link', { name: 'Change this page' }).click();
  await expect(page.getByRole('heading', { name: 'Your home page', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Add a widget' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Drinks/ }).click();
  await page.getByLabel('Which drinks').selectOption({ label: 'Rum' });
  await page.getByLabel('Title').fill('Rum for Friday');
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await page.getByRole('button', { name: 'Less: Drinks at most' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('link', { name: 'See the page' }).click();
  await expect(page.getByRole('heading', { name: HOME })).toBeVisible();
  for (let i = 0; i < 2; i++) {
    const mine = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Rum for Friday' }) });
    await expect(mine.getByRole('listitem')).toHaveCount(9);
    await expect(mine.getByRole('link', { name: 'See all' })).toHaveAttribute('href', '#/all/rum');
    await page.reload();
  }
});

test('moves with the keyboard, removes with Undo, and goes back to the standard page', async ({ page }) => {
  await open(page, 'arrange');
  const names = () => page.locator('.arrange b').allTextContents();
  await expect(page.locator('.arrange li')).toHaveCount(9);
  const before = await names();
  const grip = page.getByRole('button', { name: 'Move Drink of the day' });
  await grip.focus();
  await page.keyboard.press('ArrowDown');
  await expect.poll(names).toEqual([before[1], before[0], ...before.slice(2)]);
  await expect(grip).toBeFocused();
  await expect(page.getByText('Drink of the day is now number 2 of 9')).toBeAttached();
  await page.locator('.arrange-open').nth(1).click();
  await page.getByRole('button', { name: 'Move up' }).click();
  await expect.poll(names).toEqual(before);
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect.poll(names).toEqual(before.slice(1));
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(names).toEqual(before);
  await page.getByRole('button', { name: 'Standard page' }).click();
  await expect.poll(async () => (await saved(page)).home).toBeNull();
  await expect(page.getByRole('button', { name: 'Standard page' })).toHaveCount(0);
});

test('shortcuts, one drink and the shopping list show what was chosen', async ({ page }) => {
  const home = [{ id: 'a', kind: 'tiles', tiles: ['bar', 'sky'] }, { id: 'b', kind: 'drink', drink: 'manhattan', title: 'House drink' }, { id: 'c', kind: 'shopping' }, { id: 'd', kind: 'drink', drink: 'my-gone' }];
  await open(page, '', { home, menu: [{ id: 'gimlet', servings: 2 }], extras: ['Napkins'] });
  await expect(page.locator('.tile')).toHaveCount(2);
  await expect(page.getByRole('link', { name: /House drink.*Manhattan/ })).toBeVisible();
  await expect(page.locator('.today')).toHaveCount(1);
  await expect(page.getByRole('link', { name: /^Shopping list/ })).toContainText('Napkins');
  await expect(page.getByText('Drink of the day')).toHaveCount(0);
});

test('the drink of the day comes from the bar once it can make a few, unless changed in Settings', async ({ page }) => {
  await open(page, '', { have: BAR });
  await expect(page.getByText('Drink of the day, from your bar')).toBeVisible();
  const name = await page.locator('.today h2').textContent();
  await page.locator('.today').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name!);
  await expect(page.locator('.lines')).not.toContainText('Not in your bar');
  await page.goto('./#/settings');
  await page.getByLabel('Drink of the day').selectOption({ label: 'Any drink' });
  await tab(page, 'Home').click();
  await expect(page.getByText('Drink of the day', { exact: true })).toBeVisible();
});

test('opens with the chosen screen, but not over an address', async ({ page }) => {
  await open(page, 'settings');
  await page.getByLabel('Open the app with').selectOption({ label: 'My bar' });
  await page.goto('./privacy.html');
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'My bar', level: 1 })).toBeVisible();
  await tab(page, 'Home').click();
  await expect(page.getByRole('heading', { name: HOME })).toBeVisible();
  await page.goto('./privacy.html');
  await page.goto('./#/drink/negroni');
  await expect(page.getByRole('heading', { name: 'Negroni', level: 1 })).toBeVisible();
});

test('leaves out drinks with egg, says so, and still finds them by name', async ({ page }) => {
  await open(page, 'settings');
  await page.getByRole('button', { name: 'Egg', exact: true }).click();
  await expect(page.getByText(/\d+ drinks are left out/)).toBeVisible();
  await page.goto('./#/all');
  await expect(page.getByText('Without egg.')).toBeVisible();
  await expect.poll(() => page.locator('.index-rows a').count()).toBeGreaterThan(150);
  await expect(page.locator('.index-rows b').filter({ hasText: /^Pisco Sour$/ })).toHaveCount(0);
  await page.getByRole('searchbox').fill('pisco sour');
  await expect(page.locator('.index-rows b').first()).toHaveText('Pisco Sour');
});

test('calories count up on a drink, and can be switched off', async ({ page }) => {
  await open(page, 'drink/old-fashioned');
  const counter = page.getByRole('img', { name: /^About \d+ calories$/ });
  await expect(counter).toBeVisible();
  await expect(page.locator('.hero')).toHaveAttribute('data-since', /\d{4}/);
  await page.goto('./#/settings');
  await page.getByRole('switch', { name: 'Show calories' }).click();
  await page.goto('./#/drink/old-fashioned');
  await expect(page.locator('.stats')).toBeVisible();
  await expect(counter).toHaveCount(0);
});

test('each drink has its own bar tips', async ({ page }) => {
  await open(page, 'drink/caipirinha');
  await page.getByText('Make it like a bar').click();
  await expect(page.locator('.bar-tips')).toContainText('Cut out the white core');
  await page.goto('./#/drink/sazerac');
  await page.getByText('Make it like a bar').click();
  await expect(page.locator('.bar-tips')).toContainText('Two glasses');
});

test('Learn: a search through all guides, a syrup on the shelf, and the way to a drink', async ({ page }) => {
  await open(page, 'learn', { settings: { units: 'ml' } });
  await page.getByRole('searchbox').fill('honey syrup');
  const found = page.locator('.entries section').first();
  await expect(found.getByRole('heading')).toContainText('Honey syrup');
  await found.getByRole('button', { name: 'On my shelf' }).click();
  expect((await saved(page)).have).toEqual(['honey-syrup']);
  await page.getByRole('searchbox').fill('jigger');
  await expect(page.locator('.entries')).toContainText('30 ml on one side and 60 ml on the other');
  await page.getByRole('searchbox').fill('zzz');
  await expect(page.getByRole('heading', { name: 'Nothing found' })).toBeVisible();
  await page.getByRole('button', { name: 'See all guides' }).click();
  await page.getByRole('link', { name: /^Techniques/ }).click();
  await page.getByRole('navigation', { name: 'In this guide' }).getByRole('button', { name: 'Layer' }).click();
  await expect(page.getByRole('heading', { name: 'Layer' })).toBeInViewport();
  await page.getByRole('link', { name: 'Tequila Sunrise' }).click();
  await expect(page.getByRole('heading', { name: 'Tequila Sunrise', level: 1 })).toBeVisible();
});

test('Learn hides alcohol from someone who does not drink', async ({ page }) => {
  await open(page, 'learn', { settings: { show: 'zero' } });
  await expect(page.getByRole('link', { name: /^Your first bottles/ })).toHaveCount(0);
  await page.goto('./#/learn/keeping');
  await expect(page.getByRole('heading', { name: /^Lime juice/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: /^Vermouth/ })).toHaveCount(0);
});

for (const theme of ['light', 'dark'] as const) {
  test(`the widget sheet and a search in Learn are accessible, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'arrange', { settings: { theme } });
    await page.locator('.arrange-open').nth(2).click();
    const sheet = await new AxeBuilder({ page }).include('dialog').analyze();
    expect(sheet.violations.map((v) => v.id)).toEqual([]);
    await page.goto('./#/learn');
    await page.getByRole('searchbox').fill('syrup');
    await expect(page.locator('.entries section').first()).toBeVisible();
    const learn = await new AxeBuilder({ page }).analyze();
    expect(learn.violations.map((v) => v.id)).toEqual([]);
  });
}
