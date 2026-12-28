// ============================================================================
// THEMES: Classic Cosmic, Pixel and Neon Noir
// ============================================================================
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, open, test } from './helpers';

const html = (page: Page) => page.locator('html');
const choose = (page: Page, name: string) => page.getByRole('group', { name: 'Theme' }).getByRole('button', { name }).click();

test('starts as Classic Cosmic, switches at once, and keeps the choice', async ({ page }) => {
  await open(page, 'settings');
  await expect(html(page)).toHaveAttribute('data-look', 'cosmic');
  await choose(page, 'Neon Noir');
  await expect(html(page)).toHaveAttribute('data-look', 'noir');
  await expect(page.getByText('Neon Noir is always dark.')).toBeVisible();
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#06060c');
  await choose(page, 'Pixel');
  await expect(html(page)).toHaveAttribute('data-look', 'pixel');
  await page.getByRole('group', { name: 'Light or dark' }).getByRole('button', { name: 'Light' }).click();
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f5f3fb');
  await page.goto('./#/drink/negroni');
  await page.reload();
  await expect(html(page)).toHaveAttribute('data-look', 'pixel');
  await expect(page.locator('.hero canvas.art')).toBeVisible();
  await page.goto('./#/settings');
  await choose(page, 'Classic Cosmic');
  await page.goto('./#/drink/negroni');
  await expect(page.locator('.hero svg.art')).toBeVisible();
  await expect(page.locator('canvas.art')).toHaveCount(0);
});

test('Neon Noir stays dark for someone who chose the light one', async ({ page }) => {
  await open(page, '', { settings: { look: 'noir', theme: 'light' } });
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
});

test('Pixel paints every drink, each in its own way', async ({ page }) => {
  await open(page, 'all', { settings: { look: 'pixel' } });
  await expect.poll(() => page.locator('.index-rows canvas.art').count()).toBeGreaterThan(200);
  const pictures = await page.evaluate(() => [...document.querySelectorAll<HTMLCanvasElement>('.index-rows canvas.art')].map((c) => {
    const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    return { painted: data.filter((v, i) => i % 4 === 3 && v > 200).length, print: c.toDataURL() };
  }));
  expect(Math.min(...pictures.map((p) => p.painted))).toBeGreaterThan(80);
  expect(new Set(pictures.map((p) => p.print)).size).toBeGreaterThan(150);
});

test('the share picture works with a pixel drink too', async ({ page }) => {
  await open(page, 'drink/zombie', { settings: { look: 'pixel' } });
  await page.getByRole('button', { name: 'Share recipe' }).click();
  const picture = page.getByRole('img', { name: 'Picture of the Zombie recipe' });
  await expect(picture).toBeVisible();
  expect(await picture.evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBeGreaterThan(500);
});

test('without its files, a theme falls back to Classic Cosmic instead of an empty page', async ({ page }) => {
  await page.route(/assets\/pixel-.*\.js/, (route) => route.fulfill({ contentType: 'text/javascript', body: 'throw new Error("gone")' }));
  await open(page, 'drink/negroni', { settings: { look: 'pixel' } });
  await expect(page.getByRole('heading', { name: 'Negroni', level: 1 })).toBeVisible();
  await expect(html(page)).toHaveAttribute('data-look', 'cosmic');
});

for (const look of ['pixel', 'noir']) {
  test(`${look} is accessible, and fits a small phone with the largest text`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const data = { have: ['gin', 'lemon', 'lime', 'simple-syrup'], favourites: ['negroni'], menu: [{ id: 'mojito', servings: 4 }], tried: { negroni: 'great' } };
    for (const hash of ['', 'all', 'drink/old-fashioned', 'random/bramble', 'bar', 'lab', 'list', 'learn', 'settings', 'party', 'sky', 'arrange']) {
      await page.setViewportSize({ width: 390, height: 800 });
      await open(page, hash, { ...data, settings: { look } });
      await expect(html(page)).toHaveAttribute('data-look', look);
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(violations.map((v) => `${hash} ${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([]);
      await page.setViewportSize({ width: 360, height: 700 });
      await page.evaluate(() => { document.documentElement.dataset.text = 'largest'; });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), hash).toBeLessThanOrEqual(0);
    }
  });
}
