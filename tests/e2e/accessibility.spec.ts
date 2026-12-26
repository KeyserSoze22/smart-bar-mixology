// ============================================================================
// ACCESSIBILITY AND LAYOUT
// Every screen, in light and dark, against the WCAG 2.2 AA rules axe can check,
// and with no sideways scrolling even on a very narrow phone.
// ============================================================================
import AxeBuilder from '@axe-core/playwright';
import { expect, open, test } from './helpers';

// Finished screens only; colours halfway through a fade are not what people read.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const SCREENS = ['', 'drink/bramble', 'drink/mint-lime-cooler', 'bar', 'lab', 'list', 'learn', 'learn/syrups', 'learn/fixes', 'learn/sensible', 'edit', 'settings'];
const DATA = { have: ['gin', 'lemon', 'lime', 'mint', 'soda-water', 'white-rum'], favourites: ['negroni'], menu: [{ id: 'mojito', servings: 4 }], ticked: ['+Ice'], extras: ['Ice'], notes: { bramble: 'More lemon' } };

for (const theme of ['light', 'dark'] as const) {
  for (const hash of SCREENS) {
    test(`${theme} /${hash}`, async ({ page }) => {
      await open(page, hash, { ...DATA, settings: { theme } });
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([]);
    });
  }
}

test('nothing scrolls sideways at 320 pixels', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const hash of SCREENS) {
    await open(page, hash, DATA);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), hash).toBeLessThanOrEqual(0);
  }
});

test('the filter sheet passes and keeps focus inside', async ({ page }) => {
  await open(page, '', DATA);
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include('dialog').analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  expect(await page.evaluate(() => document.activeElement?.closest('dialog') !== null)).toBe(true);
});

test('the age question passes too', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test('every drink opens', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  const links = await page.locator('.card a').evaluateAll((all) => all.map((a) => a.getAttribute('href')!));
  expect(links.length).toBeGreaterThan(150);
  for (const link of links) {
    await page.evaluate((to) => { location.hash = to; }, link);
    await expect(page.locator('.hero')).toBeVisible();
    await page.evaluate(() => { location.hash = '#/learn'; });
    await expect(page.locator('.guides')).toBeVisible();
  }
});
