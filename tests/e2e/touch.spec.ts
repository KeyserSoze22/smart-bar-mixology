// ============================================================================
// REAL TOUCH
// The browser itself decides whether a finger scrolls, swipes or does nothing. Made-up
// pointer events skip that decision, so these tests send touches through Chrome's own
// input. Safari's engine offers no such way in; it is tested with events elsewhere.
// ============================================================================
import type { Page } from '@playwright/test';
import { expect, HOME, KEY, open, test } from './helpers';

test.skip(({ isMobile, browserName }) => !isMobile || browserName !== 'chromium', 'needs a touch screen');

const title = (page: Page) => page.getByRole('heading', { level: 1 });

/** Moves one finger from a point by a distance. The touches carry their own times, so it takes `ms` for the app on a busy computer too. */
async function finger(page: Page, [x, y]: [number, number], [dx, dy]: [number, number], ms = 160): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const at = (part: number) => [{ x: x + dx * part, y: y + dy * part, id: 1 }];
  const steps = Math.max(4, Math.round(ms / 16));
  const start = Date.now();
  const when = (part: number) => (start + ms * part) / 1000;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0), timestamp: when(0) });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / steps), timestamp: when(i / steps) });
    await page.waitForTimeout(ms / steps);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: when(1) });
  await cdp.detach();
}
const settled = (page: Page) => expect(page.locator('.under-card, .lifted')).toHaveCount(0);

test('any drink: left for another, right to go back to the list it came from', async ({ page }) => {
  await open(page, 'all');
  await page.getByRole('link', { name: /^Amaretto Sour/ }).first().click();
  await expect(title(page)).toHaveText('Amaretto Sour');
  await settled(page);
  await finger(page, [330, 500], [-240, 8]);
  await expect(title(page)).not.toHaveText('Amaretto Sour');
  await expect(page).toHaveURL(/#\/random\//);
  await settled(page);
  await finger(page, [80, 500], [240, 8]);
  await expect(title(page)).toHaveText('Amaretto Sour');
  await settled(page);
  await finger(page, [80, 500], [240, 8]);
  await expect(title(page)).toHaveText('All drinks');
  await expect(page.locator('html[data-deck]')).toHaveCount(0);
});

test('a flick is enough, a scroll is not a swipe, and a change of mind counts', async ({ page }) => {
  await open(page, 'drink/negroni');
  await finger(page, [200, 650], [12, -380]);
  await expect(title(page)).toHaveText('Negroni');
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(150);
  await finger(page, [300, 500], [-85, 3], 50);
  await expect(title(page)).not.toHaveText('Negroni');
  await settled(page);
  // Out and back again, without letting go.
  const before = await title(page).textContent();
  const cdp = await page.context().newCDPSession(page);
  for (const [type, x] of [['touchStart', 340], ['touchMove', 260], ['touchMove', 140], ['touchMove', 220], ['touchMove', 320]] as const) {
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x, y: 500, id: 1 }] });
    await page.waitForTimeout(30);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await settled(page);
  await expect(title(page)).toHaveText(before!);
});

test('mixing: left for the next step, right for the one before, and up still scrolls', async ({ page }) => {
  await open(page, 'drink/bramble');
  await page.getByRole('button', { name: 'Start mixing' }).click();
  const mix = page.getByRole('dialog', { name: 'Mixing Bramble' });
  await expect(mix.getByText('Swipe left for each next step')).toBeVisible();
  await finger(page, [330, 420], [-240, 8]);
  await expect(mix.getByText(/^Step 1 of/)).toBeVisible();
  await finger(page, [330, 420], [-240, 8]);
  await expect(mix.getByText(/^Step 2 of/)).toBeVisible();
  await finger(page, [80, 420], [240, 8]);
  await expect(mix.getByText(/^Step 1 of/)).toBeVisible();
  await finger(page, [200, 520], [10, -200]);
  await expect(mix.getByText(/^Step 1 of/)).toBeVisible();
});

test('a widget is dragged by its handle, and the page still scrolls beside it', async ({ page }) => {
  await open(page, 'arrange');
  const names = () => page.locator('.arrange b').allTextContents();
  await expect(page.locator('.arrange li')).toHaveCount(9);
  const before = await names();
  const grip = (await page.getByRole('button', { name: 'Move Drink of the day' }).boundingBox())!;
  const line = (await page.locator('.arrange li').first().boundingBox())!;
  await finger(page, [grip.x + 25, grip.y + 30], [0, (line.height + 10) * 2], 400);
  await expect.poll(names).toEqual([before[1], before[2], before[0], ...before.slice(3)]);
  await finger(page, [230, 600], [0, -260]);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(20);
  expect((await names())[2]).toBe(before[0]);
});

test('a short, gentle swipe counts too', async ({ page }) => {
  await open(page, 'drink/negroni');
  await finger(page, [300, 500], [-114, 3], 400);
  await expect(title(page)).not.toHaveText('Negroni');
});

test('opened from a link, there is nothing to go back to', async ({ page }) => {
  await open(page, 'drink/negroni');
  await finger(page, [80, 500], [260, 4]);
  await settled(page);
  await expect(title(page)).toHaveText('Negroni');
});

test('a sheet closes with a pull on its top edge', async ({ page }) => {
  await open(page, 'random/negroni', { rolled: ['negroni', 'mojito'] });
  await page.getByRole('button', { name: 'History' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  await page.waitForTimeout(400); // it slides in
  const { x, y } = (await sheet.boundingBox())!;
  await finger(page, [x + 120, y + 20], [0, 25], 300);
  await expect(sheet).toBeVisible(); // a small nudge springs back
  await finger(page, [x + 120, y + 20], [4, 200]);
  await expect(sheet).toHaveCount(0);
  await expect(title(page)).toHaveText('Negroni');
});

test('offers to install the app until told not to', async ({ page }) => {
  await open(page);
  await expect(title(page)).toHaveText(HOME);
  const android = await page.evaluate(() => /Android/.test(navigator.userAgent));
  await expect(page.getByText('Use it like an app')).toHaveCount(android ? 1 : 0); // there, the file from GitHub always works
  await page.evaluate(() => {
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: () => { document.title = 'asked'; return Promise.resolve(); } });
    window.dispatchEvent(event);
  });
  await page.getByRole('button', { name: 'Install' }).click();
  await expect(page).toHaveTitle('asked');
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(page.getByText('Use it like an app')).toHaveCount(0);
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).settings.offer, KEY)).toBe(false);
});

test('only an Android phone gets a link to the Android file', async ({ page }) => {
  await open(page);
  const android = await page.evaluate(() => /Android/.test(navigator.userAgent));
  const link = page.getByRole('link', { name: 'Get the Android app' });
  await expect(title(page)).toHaveText(HOME);
  await expect(link).toHaveCount(android ? 1 : 0);
  await open(page, 'settings');
  await expect(title(page)).toHaveText('Settings');
  await expect(link).toHaveCount(android ? 1 : 0);
  if (android) await expect(link).toHaveAttribute('href', /^https:\/\/github\.com\/.+\/releases\/latest\/download\/cosmic-mixology\.apk$/);
});
