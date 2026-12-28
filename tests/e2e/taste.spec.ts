// ============================================================================
// YOUR TASTE
// ============================================================================
import AxeBuilder from '@axe-core/playwright';
import { expect, open, test } from './helpers';

const RATED = { tried: { negroni: 'great', 'old-fashioned': 'great', manhattan: 'good', 'pina-colada': 'no', cosmopolitan: 'no' } };

test('three answers are enough to point out drinks, and it can be changed back', async ({ page }) => {
  await open(page);
  await page.getByRole('link', { name: /What do you like/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Your taste' })).toBeVisible();
  await expect(page.getByText('3 more to start.')).toBeVisible();
  const answer = (drink: string, word: string) => page.getByRole('group', { name: `Your answer for ${drink}` }).getByRole('button', { name: word });
  await answer('Negroni', 'Great').click();
  await answer('Old Fashioned', 'Great').click();
  await expect(page.getByText('1 more to start.')).toBeVisible();
  await answer('Margarita', 'Not for me').click();
  await expect(page.getByRole('heading', { name: 'You would probably like' })).toBeVisible();
  await expect(page.locator('.card').first()).toContainText(/Like the (Negroni|Old Fashioned)/);

  // The same answer again takes it back.
  await answer('Margarita', 'Not for me').click();
  await expect(page.getByText('1 more to start.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'You would probably like' })).toHaveCount(0);
});

test('the home page, a drink and the whole list use it', async ({ page }) => {
  await open(page, '', RATED);
  await expect(page.getByRole('heading', { name: 'You would probably like' })).toBeVisible();
  await expect(page.getByRole('link', { name: /What do you like/ })).toHaveCount(0);
  await open(page, 'drink/boulevardier', RATED);
  await expect(page.getByText('Probably your taste, like the Negroni')).toBeVisible();
  await open(page, 'drink/mudslide', RATED);
  await expect(page.locator('.for-you')).toHaveCount(0);
  await open(page, 'all/for-you', RATED);
  await expect(page.getByRole('button', { name: /Your taste first/ })).toBeVisible();
});

test('a menu says which drinks suit you', async ({ page }) => {
  await open(page, 'scan', RATED);
  await page.getByRole('button', { name: 'Type it in' }).click();
  await page.getByRole('textbox').fill('Night Train 14\nrye, red bitter aperitivo, sweet vermouth\n\nBeach Day 13\nwhite rum, coconut cream, pineapple\n\nPink Skirt 13\nvodka, cranberry, orange liqueur, lime\n\nLong Porch 12\nvodka, lemonade, mint');
  await expect(page.locator('.results > li')).toHaveCount(4);
  await expect(page.getByText('You would probably like Night Train')).toBeVisible();
  await expect(page.locator('.results > li').first()).toContainText('Probably your taste');
  await expect(page.locator('.results .for-you')).toHaveCount(1);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('a menu offers to learn your taste first', async ({ page }) => {
  await open(page, 'scan');
  await page.getByRole('button', { name: 'Try an example' }).click();
  await page.getByRole('link', { name: 'Rate a few drinks you know' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Your taste' })).toBeVisible();
});

test('without alcohol it works with zero-proof drinks', async ({ page }) => {
  await open(page, 'taste', { settings: { show: 'zero' } });
  const groups = page.getByRole('group', { name: /Your answer for/ });
  await expect(groups.nth(2)).toBeVisible();
  for (const i of [0, 1, 2]) await groups.nth(i).getByRole('button', { name: 'Great' }).click();
  await expect(page.getByText(/more to start/)).toHaveCount(0);
});
