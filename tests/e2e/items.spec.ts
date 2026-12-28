// Own ingredients: adding, one name each, using them in a recipe, changing and removing.
import AxeBuilder from '@axe-core/playwright';
import { expect, KEY, open, test } from './helpers';
import type { Page } from '@playwright/test';

const sheet = (page: Page) => page.getByRole('dialog');
const chip = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const saved = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!) as { items: { id: string; name: string; abv: number }[]; have: string[]; custom: { base: string; lines: { id: string }[] }[] }, KEY);
const OWN = { items: [{ id: 'x-plum', name: 'Plum gin', aisle: 'spirits', abv: 30, like: 'gin' }] };

test('what is not on the shelf can be added from the search', async ({ page }) => {
  await open(page, 'bar', { have: ['red-aperitivo', 'sweet-vermouth'] });
  await page.getByRole('button', { name: /^My shelf/ }).click();
  await page.getByRole('searchbox').fill('Plum gin');
  await expect(page.getByRole('heading', { name: 'No match' })).toBeVisible();
  await chip(page, 'Add Plum gin').click();
  await expect(sheet(page).getByLabel('Name')).toHaveValue('Plum gin');
  await expect(sheet(page).getByLabel('Name')).toBeFocused();
  await expect(sheet(page).getByLabel(/^Alcohol/)).toHaveValue('40');
  await sheet(page).getByLabel(/^Closest to/).selectOption('London dry gin');
  await expect(sheet(page).getByLabel(/^Alcohol/)).toHaveValue('43');
  await sheet(page).getByLabel(/^Alcohol/).fill('30,5');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await sheet(page).getByRole('button', { name: 'Add it' }).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(chip(page, 'Plum gin')).toHaveAttribute('aria-pressed', 'true');
  expect((await saved(page)).items).toMatchObject([{ name: 'Plum gin', abv: 30.5, like: 'gin' }]);

  // It stands in for gin, and it is still there after a restart.
  await page.reload();
  await page.getByRole('button', { name: /^Can make/ }).click();
  await page.getByRole('button', { name: /With a swap/ }).click();
  await expect(page.locator('.card', { hasText: 'Negroni' }).first()).toContainText('Use Plum gin for gin');
});

test('a name that exists is not added twice', async ({ page }) => {
  await open(page, 'bar', { have: ['lime'], ...OWN });
  await page.getByRole('button', { name: /^My shelf/ }).click();
  await chip(page, 'Add an ingredient').click();
  const add = sheet(page).getByRole('button', { name: 'Add it' });
  await sheet(page).getByLabel('Name').fill(' plum  GIN');
  await expect(sheet(page).getByRole('status')).toContainText('Plum gin is already in the list.');
  await expect(add).toBeDisabled();
  await sheet(page).getByLabel('Name').fill('sugar');
  await expect(sheet(page).getByRole('status')).toContainText('always counts as there');
  await expect(sheet(page).getByRole('button', { name: 'Tick it' })).toHaveCount(0);
  await sheet(page).getByLabel('Name').fill('Bourbon');
  await sheet(page).getByRole('button', { name: 'Tick it' }).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(chip(page, 'Bourbon')).toHaveAttribute('aria-pressed', 'true');
  expect((await saved(page)).items).toHaveLength(1);
});

test('an own ingredient goes into an own recipe, and then stays', async ({ page }) => {
  await open(page, 'edit/new');
  await page.getByLabel('Name').fill('Fig thing');
  await page.getByRole('button', { name: 'Add ingredient' }).click();
  await page.getByRole('button', { name: /Add your own/ }).click();
  await sheet(page).getByLabel('Name').fill('Fig jam');
  await sheet(page).getByLabel('Kind').selectOption('Syrups');
  await expect(sheet(page).getByLabel(/^Alcohol/)).toHaveValue('0');
  await sheet(page).getByRole('button', { name: 'Add it' }).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ingredient 4: Fig jam' })).toBeVisible();
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Fig thing' })).toBeVisible();
  await expect(page.getByText('Fig jam').first()).toBeVisible();

  // Changing it changes the recipe. It cannot be removed while a recipe needs it.
  await page.goto('./#/bar');
  await chip(page, 'Change Fig jam').click();
  await expect(sheet(page).getByText('Used in Fig thing, so it cannot be removed.')).toBeVisible();
  await sheet(page).getByLabel('Name').fill('Fig preserve');
  await sheet(page).getByRole('button', { name: 'Save' }).click();
  await expect(chip(page, 'Fig preserve')).toBeVisible();
  await page.goto('./#/all');
  await page.getByRole('searchbox').fill('fig preserve');
  await expect(page.getByText('Fig thing').first()).toBeVisible();
});

test('one that no recipe uses can be removed, and put back', async ({ page }) => {
  await open(page, 'bar', { have: ['x-plum', 'lime'], low: ['x-plum'], ...OWN });
  await page.getByRole('button', { name: /^My shelf/ }).click();
  await chip(page, 'Change Plum gin').click();
  await sheet(page).getByRole('button', { name: 'Remove it' }).click();
  await expect(chip(page, 'Change Plum gin')).toHaveCount(0);
  expect((await saved(page)).have).toEqual(['lime']);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(chip(page, 'Change Plum gin')).toBeVisible();
  expect(await saved(page)).toMatchObject({ low: ['x-plum'], have: ['lime', 'x-plum'] });
});

test('without alcohol, nothing with alcohol can be added', async ({ page }) => {
  await open(page, 'bar', { have: ['lime'], settings: { show: 'zero' }, ...OWN });
  await page.getByRole('button', { name: /^My shelf/ }).click();
  await expect(chip(page, 'Change Plum gin')).toHaveCount(0);
  await chip(page, 'Add an ingredient').click();
  await expect(sheet(page).getByLabel(/^Alcohol/)).toHaveCount(0);
  await sheet(page).getByLabel('Name').fill('Vodka');
  await expect(sheet(page).getByRole('status')).toContainText('has alcohol, so it is not used here');
  await expect(sheet(page).getByRole('button', { name: 'Tick it' })).toHaveCount(0);
  await sheet(page).getByLabel('Name').fill('Pear pop');
  await sheet(page).getByRole('button', { name: 'Add it' }).click();
  await expect(sheet(page).getByRole('alert')).toHaveText('Choose what kind of thing it is.');
  await sheet(page).getByLabel('Kind').selectOption('Mixers');
  await sheet(page).getByLabel(/It is fizzy/).check();
  await sheet(page).getByRole('button', { name: 'Add it' }).click();
  await expect(chip(page, 'Pear pop')).toHaveAttribute('aria-pressed', 'true');
  expect((await saved(page)).items[1]).toMatchObject({ name: 'Pear pop', abv: 0, fizzy: true });
});
