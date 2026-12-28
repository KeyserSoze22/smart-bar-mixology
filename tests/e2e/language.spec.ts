// ============================================================================
// LANGUAGES: chosen in Settings, kept, and complete on the screens people use most
// ============================================================================
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, open, test } from './helpers';

const html = (page: Page) => page.locator('html');
const ES = { settings: { language: 'es' } };

test('starts in English, switches at once, keeps the choice, and goes back', async ({ page }) => {
  await open(page, 'settings');
  await expect(html(page)).toHaveAttribute('lang', 'en');
  await page.getByLabel('Language').selectOption('Español');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ajustes');
  await expect(html(page)).toHaveAttribute('lang', 'es');
  await page.goto('./#/drink/negroni');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Ingredientes' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Negroni');
  await page.goto('./#/settings');
  await page.getByLabel('Idioma').selectOption('English');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings');
});

test('a device in Spanish still starts in English', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ locale: 'es-MX', ...(baseURL ? { baseURL } : {}) });
  const page = await context.newPage();
  await open(page, 'settings');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings');
  await context.close();
});

test('search understands Spanish and English words', async ({ page }) => {
  await open(page, 'all', ES);
  const box = page.getByRole('searchbox');
  for (const words of ['ron con menta', 'rum mint']) {
    await box.fill(words);
    await expect(page.getByRole('link', { name: /^Mojito/ }).first()).toBeVisible();
  }
});

test('a field keeps what is typed in it', async ({ page }) => {
  await open(page, 'edit', ES);
  const name = page.getByLabel('Nombre', { exact: true });
  await name.click();
  await page.keyboard.type('Mi noche');
  await expect(name).toHaveValue('Mi noche');
  await expect(name).toBeFocused();
  await page.getByRole('button', { name: 'Guardar receta' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mi noche');
});

for (const screen of ['', 'all', 'drink/mojito', 'bar', 'list', 'scan', 'scan/bottles', 'learn', 'settings', 'random', 'lab']) {
  test(`fits and stays accessible in Spanish: ${screen || 'home'}`, async ({ page }) => {
    await open(page, screen, { ...ES, have: ['gin', 'lemon-juice', 'simple-syrup'] });
    await expect(html(page)).toHaveAttribute('lang', 'es');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  });
}
