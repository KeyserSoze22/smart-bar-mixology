// ============================================================================
// LOW OR USED UP: from the shelf or after mixing, onto the shopping list, and back
// ============================================================================
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, open, tab, test } from './helpers';

const SHELF = { have: ['gin', 'red-bitter', 'sweet-vermouth', 'lime'] };
const row = (page: Page, name: string) => page.locator('.shop li', { hasText: name });

test('a bottle marked used up is bought again and goes back on the shelf', async ({ page }) => {
  await open(page, 'bar', SHELF);
  await page.getByRole('button', { name: /My shelf/ }).click();
  await page.getByRole('button', { name: /Anything running low/ }).click();
  const level = (name: string, word: string) => page.getByRole('group', { name: `How much ${name} is left` }).getByRole('button', { name: word });
  await level('London dry gin', 'Used up').click();
  await level('Lime', 'Low').click();
  await expect(level('London dry gin', 'Used up')).toHaveAttribute('aria-pressed', 'true'); // the row stays put
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: /1 low, 1 used up, on your shopping list/ })).toBeVisible();
  // Used up is gone from the shelf; low is still there.
  await expect(page.getByRole('button', { name: /^London dry gin used up/ })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('button', { name: /^Lime low/ })).toHaveAttribute('aria-pressed', 'true');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.getByRole('button', { name: 'To buy' }).click();
  await expect(page.getByRole('heading', { name: 'To restock' })).toBeVisible();
  await expect(row(page, 'London dry gin')).toContainText('Used up');
  await row(page, 'London dry gin').getByRole('checkbox').check();
  await row(page, 'Lime').getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Put 2 ticked items in my bar' }).click();
  await expect(page.getByRole('heading', { name: 'To restock' })).toHaveCount(0);
  await tab(page, 'My bar').click();
  await expect(page.getByRole('button', { name: 'London dry gin', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('taking something off the list, or clearing it, can be undone', async ({ page }) => {
  await open(page, 'list', { ...SHELF, low: ['gin'], out: ['bourbon'] });
  await page.getByRole('button', { name: 'Remove Bourbon' }).click();
  await expect(row(page, 'Bourbon')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(row(page, 'Bourbon')).toBeVisible();
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'To restock' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(row(page, 'London dry gin')).toContainText('Low');
});

test('something low that a planned drink needs is listed once', async ({ page }) => {
  await open(page, 'list', { ...SHELF, low: ['gin'], menu: [{ id: 'negroni', servings: 4 }] });
  await expect(row(page, 'London dry gin')).toHaveCount(1);
  await expect(row(page, 'Sweet vermouth')).toHaveCount(0); // plenty left
  await expect(page.getByRole('heading', { name: 'To restock' })).toHaveCount(0);
});

test('after mixing, one tap says low and two say used up', async ({ page }) => {
  await open(page, 'drink/negroni', SHELF);
  await page.getByRole('button', { name: 'Start mixing' }).click();
  const mixing = page.getByRole('dialog', { name: 'Mixing Negroni' });
  await page.keyboard.press('ArrowRight');
  while (await mixing.getByRole('button', { name: /Next step|Finish/ }).count()) await mixing.getByRole('button', { name: /Next step|Finish/ }).click();
  await mixing.getByRole('button', { name: 'London dry gin' }).click();
  await expect(mixing.getByRole('button', { name: 'London dry gin: low' })).toBeVisible();
  await mixing.getByRole('button', { name: 'London dry gin: low' }).click();
  await expect(mixing.getByRole('button', { name: 'London dry gin: used up' })).toBeVisible();
  await mixing.getByRole('button', { name: 'Sweet vermouth' }).click();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await mixing.getByRole('button', { name: 'Done' }).click();
  await tab(page, 'My bar').click();
  await page.getByRole('button', { name: 'To buy' }).click();
  await expect(row(page, 'London dry gin')).toContainText('Used up');
  await expect(row(page, 'Sweet vermouth')).toContainText('Low');
});
