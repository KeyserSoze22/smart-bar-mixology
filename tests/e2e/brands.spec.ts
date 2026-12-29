// ============================================================================
// EXAMPLE BRANDS
// The names come from src/data/brands.ts, so none has to be written here.
// ============================================================================
import { readFileSync } from 'node:fs';
import { expect, open, test } from './helpers';

/** The examples for an ingredient, as the file has them. */
const examples = (id: string) => new RegExp(`\\n  '?${id}'?: '([^']+)'`).exec(readFileSync('src/data/brands.ts', 'utf8'))![1]!;

test('a recipe explains its ingredients, with an example of each', async ({ page }) => {
  await open(page, 'drink/negroni');
  await page.getByRole('button', { name: 'About the ingredients' }).click();
  const sheet = page.getByRole('dialog');
  for (const id of ['gin', 'red-aperitivo', 'sweet-vermouth']) await expect(sheet.getByText(`For example: ${examples(id)}`)).toBeVisible();
  await expect(sheet.getByText('no company pays to be here')).toBeVisible();
});

test('the shopping list names examples, until they are turned off', async ({ page }) => {
  await open(page, 'list', { menu: [{ id: 'negroni', servings: 2 }] });
  const example = page.getByText(`For example: ${examples('red-aperitivo')}`);
  await expect(example).toBeVisible();
  await page.goto('./#/settings');
  await page.getByRole('switch', { name: 'Show example brands' }).click();
  await page.goto('./#/list');
  await expect(page.getByText('Drinks to make')).toBeVisible();
  await expect(example).toHaveCount(0);
});
