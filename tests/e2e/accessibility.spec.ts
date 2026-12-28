// ============================================================================
// ACCESSIBILITY AND LAYOUT
// Every screen, in light and dark, against the WCAG 2.2 AA rules axe can check,
// and with no sideways scrolling even on a very narrow phone.
// ============================================================================
import AxeBuilder from '@axe-core/playwright';
import { expect, open, test } from './helpers';

// Finished screens only; colours halfway through a fade are not what people read.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const SCREENS = ['', 'taste', 'all', 'all/gin', 'drink/bramble', 'drink/mint-lime-cooler', 'bar', 'lab', 'list', 'learn', 'learn/syrups', 'learn/fixes', 'learn/history', 'learn/sensible', 'learn/zero-proof', 'learn/bottles', 'learn/keeping', 'arrange', 'drink/old-fashioned', 'all/original', 'party', 'menu/negroni.maple-nog.=Punch_tiki_e39a3c_orange_orgeat~Friday', 'edit', 'settings', 'sky'];
const DATA = { have: ['gin', 'lemon', 'lime', 'mint', 'soda-water', 'white-rum'], favourites: ['negroni'], menu: [{ id: 'mojito', servings: 4 }], ticked: ['+Ice'], extras: ['Ice'], notes: { bramble: 'More lemon' }, tried: { negroni: 'great', bramble: 'good', mojito: 'no' } };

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
  await open(page, 'all', DATA);
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include('dialog').analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  expect(await page.evaluate(() => document.activeElement?.closest('dialog') !== null)).toBe(true);
});

test('the running timer and the share sheet pass', async ({ page }) => {
  await open(page, 'drink/negroni');
  for (const theme of ['light', 'dark']) {
    await page.goto('./#/drink/negroni');
    await page.reload();
    await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
    await page.getByRole('button', { name: /^Start .+ timer$/ }).click();
    const timer = await new AxeBuilder({ page }).include('.steps').analyze();
    expect(timer.violations.map((v) => v.id), theme).toEqual([]);
    await page.getByRole('button', { name: 'Share recipe' }).click();
    await expect(page.getByRole('img', { name: 'Picture of the Negroni recipe' })).toBeVisible();
    const sheet = await new AxeBuilder({ page }).include('dialog').analyze();
    expect(sheet.violations.map((v) => v.id), theme).toEqual([]);
  }
});

test('the age question passes too', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

// In quarters because Safari refuses more than 200 address changes in 10 seconds and each
// drink needs two, and because half of them took GitHub's slowest machine a whole minute.
for (const quarter of [0, 1, 2, 3]) {
  test(`every drink opens, quarter ${quarter + 1}`, async ({ page }) => {
    test.setTimeout(60_000);
    await open(page, 'all');
    await expect.poll(() => page.locator('.index-rows a').count()).toBeGreaterThan(150); // the first screenful is drawn before the rest
    const all = await page.locator('.index-rows a').evaluateAll((links) => links.map((a) => a.getAttribute('href')!));
    const size = Math.ceil(all.length / 4);
    for (const link of all.slice(quarter * size, (quarter + 1) * size)) {
      await page.evaluate((to) => { location.hash = to; }, link);
      await expect(page.locator('.hero')).toBeVisible();
      await page.evaluate(() => { location.hash = '#/learn'; });
      await expect(page.locator('.guides')).toBeVisible();
    }
  });
}
