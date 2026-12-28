// ============================================================================
// BOTTLES FROM A PHOTO
// Uses the real text reader on a drawn photo of three bottles, tests/fixtures/bottles.jpg.
// ============================================================================
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { expect, open, test } from './helpers';

const PHOTO = fileURLToPath(new URL('../fixtures/bottles.jpg', import.meta.url));
const BLANK = { name: 'dark.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64') };
const choose = (page: Page, file: string | typeof BLANK = PHOTO) => page.getByLabel('Choose photos of your bottles').setInputFiles(file);
const chip = (page: Page, name: string) => page.locator('.bottles').getByRole('button', { name });

test('finds bottles, lets a person correct them, and puts them on the shelf', async ({ page, context, baseURL }) => {
  test.slow(); // it starts a whole text reader
  const outside: string[] = [];
  context.on('request', (r) => { if (!r.url().startsWith(baseURL!) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  await open(page, 'bar');
  await page.getByRole('link', { name: 'Scan my bottles' }).click();
  await choose(page);
  await expect(page.getByRole('button', { name: 'Put 3 on my shelf' })).toBeVisible({ timeout: 40_000 });
  for (const name of ['London dry gin', 'Coffee liqueur', 'Sweet vermouth']) await expect(chip(page, name)).toHaveAttribute('aria-pressed', 'true');

  await chip(page, 'Coffee liqueur').click();
  await expect(chip(page, 'Coffee liqueur')).toHaveAttribute('aria-pressed', 'false');
  await page.getByLabel('Add one that is missing').fill('campfire');
  await expect(page.getByText('Nothing new with that name.')).toBeVisible();
  await page.getByLabel('Add one that is missing').fill('red bitter');
  await page.getByRole('button', { name: 'Red bitter aperitivo' }).click();
  await page.getByRole('button', { name: 'Put 3 on my shelf' }).click();

  await expect(page.getByRole('heading', { name: 'My bar', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'My shelf (3)' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.toast')).toContainText('3 bottles added');
  await expect(page.locator('.toast')).toContainText('ready'); // a Negroni, for one
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('What is on your shelf?')).toBeVisible();
  expect(outside).toEqual([]);
});

test('says how to do better when no label can be read', async ({ page }) => {
  test.slow();
  await open(page, 'scan/bottles');
  await choose(page, BLANK);
  await expect(page.getByRole('alert')).toContainText('No label could be read. Go closer', { timeout: 40_000 });
});

test('reading can be stopped, and the two halves switch', async ({ page }) => {
  await open(page, 'scan/bottles');
  await choose(page);
  await page.locator('.reading').getByRole('button').last().click();
  await expect(page.locator('.reading')).toHaveCount(0);
  await page.getByRole('button', { name: 'Menu or recipe' }).click();
  await expect(page.getByRole('button', { name: 'Type it in' })).toBeVisible();
  await page.getByRole('button', { name: 'My bottles' }).click();
  await expect(page.getByText('Go close: 3 to 5 bottles')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
