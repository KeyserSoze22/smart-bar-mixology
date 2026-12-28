// ============================================================================
// PARTY MENU, PRICES AND COSMIC ZERO
// The code is photographed and read the way a guest's phone does it, and the address
// inside is then opened by a visitor who has never used the app.
// ============================================================================
import AxeBuilder from '@axe-core/playwright';
import jsQR from 'jsqr';
import sharp from 'sharp';
import type { Locator, Page } from '@playwright/test';
import { expect, HOME, KEY, open, test } from './helpers';

const ZERO_KEY = 'smart-bar-zero-v1';
const saved = (page: Page, key = KEY) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), key);

/** Reads a QR code from a picture. */
async function scan(picture: Buffer): Promise<string | undefined> {
  const { data, info } = await sharp(picture).flatten({ background: '#fff' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data;
}

/**
 * Photographs part of the page. In Safari's engine, Playwright adds a style of its own
 * for that, which our security policy rightly refuses. Only that message, and only
 * while the photo is taken, is not a problem with the app.
 */
async function photograph(what: Locator, problems: string[]): Promise<Buffer> {
  const before = problems.length;
  const picture = await what.screenshot();
  const during = problems.splice(before);
  problems.push(...during.filter((p) => !p.startsWith('Refused to apply a stylesheet')));
  return picture;
}

// --- Party menu -------------------------------------------------------------
test('a guest scans the code and sees the menu', async ({ page, browser, baseURL, problems }) => {
  await open(page, 'list', { menu: [{ id: 'negroni', servings: 4 }, { id: 'hibiscus-sour', servings: 2 }], notes: { negroni: 'Secret note' }, prices: { gin: { paid: 31 } } });
  await page.getByRole('link', { name: 'Plan a party' }).click();
  await page.getByLabel('Title').fill('Zoë & Sam’s 40th');
  const code = page.getByRole('img', { name: 'Code that opens the menu “Zoë & Sam’s 40th”' });
  await expect(code).toBeVisible();
  const address = (await scan(await photograph(code, problems)))!;
  expect(address).toContain(`${baseURL}/#/menu/negroni.hibiscus-sour~`);
  expect((await saved(page)).party).toBe('Zoë & Sam’s 40th');

  // A phone that has never seen the app.
  const guest = await (await browser.newContext()).newPage();
  await guest.goto(address);
  await expect(guest.getByText('Someone shared a drinks menu with you.')).toBeVisible();
  await guest.getByRole('button', { name: /^Yes/ }).click();
  await expect(guest.getByRole('heading', { name: 'Zoë & Sam’s 40th' })).toBeVisible();
  await expect(guest.locator('.guest-menu li')).toHaveCount(2);
  await expect(guest.getByText('Alcohol-free. Allergens: egg')).toBeVisible();
  await expect(guest.locator('body')).not.toContainText(/Secret note|31/);
  await guest.getByRole('link', { name: /Negroni/ }).click();
  await expect(guest.getByRole('heading', { name: 'Negroni', level: 1 })).toBeVisible();
  await guest.context().close();
});

test('the picture to send has a code that works', async ({ page, baseURL }) => {
  const menu = ['negroni', 'mojito', 'margarita', 'daiquiri', 'mai-tai', 'paloma', 'gimlet', 'aviation', 'sidecar', 'hibiscus-sour'].map((id) => ({ id, servings: 2 }));
  await open(page, 'party', { menu, party: 'Ten drinks' });
  await page.getByRole('button', { name: 'As a picture' }).click();
  const picture = page.getByRole('img', { name: 'Picture of the menu “Ten drinks” with its code' });
  await expect(picture).toBeVisible();
  const bytes = await picture.evaluate(async (img: HTMLImageElement) => [...new Uint8Array(await (await new Promise<Blob>((done) => { const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; c.getContext('2d')!.drawImage(img, 0, 0); c.toBlob((b) => done(b!)); })).arrayBuffer())]);
  expect(await scan(Buffer.from(bytes))).toBe(`${baseURL}/#/menu/${menu.map((m) => m.id).join('.')}~Ten%20drinks`);
});

test('a menu without alcohol opens the app that asks nothing', async ({ page, browser, baseURL, problems }) => {
  await open(page, 'party', { menu: [{ id: 'garden-tonic', servings: 2 }] });
  const address = (await scan(await photograph(page.locator('.qr'), problems)))!;
  expect(address).toBe(`${baseURL}/zero/#/menu/garden-tonic`);
  const guest = await (await browser.newContext()).newPage();
  await guest.goto(address);
  await expect(guest.getByRole('link', { name: /Garden Tonic/ })).toBeVisible();
  await guest.context().close();
});

test('guests who chose zero-proof are told what is hidden', async ({ page }) => {
  await open(page, 'menu/negroni.garden-tonic~Friday', { settings: { show: 'zero' } });
  await expect(page.locator('.guest-menu li')).toHaveCount(1);
  await expect(page.getByText('1 drink with alcohol is not shown.')).toBeVisible();
});

test('a damaged code explains itself', async ({ page }) => {
  await open(page, 'menu/%E0%A4%A.nonsense');
  await expect(page.getByText('This menu is empty')).toBeVisible();
});

test('refuses a code that is too full', async ({ page }) => {
  await open(page, 'party');
  await page.goto('./#/all');
  await expect(page.locator('.index-rows a').nth(79)).toBeAttached(); // reading the links does not wait for them
  const ids = await page.locator('.index-rows a').evaluateAll((links) => links.slice(0, 80).map((a) => a.getAttribute('href')!.slice(8)));
  await page.evaluate(([key, list]) => { const data = JSON.parse(localStorage.getItem(key as string)!); data.menu = (list as string[]).map((id) => ({ id, servings: 1 })); localStorage.setItem(key as string, JSON.stringify(data)); }, [KEY, ids] as const);
  await page.goto('./#/party');
  await page.reload();
  await expect(page.getByText('Too many drinks for one code')).toBeVisible();
});

// --- Planning -----------------------------------------------------------------
test('plans a party from what is on the shelf', async ({ page }) => {
  await open(page, 'party', { have: ['gin', 'white-rum', 'lime', 'lemon', 'soda-water'] });
  await page.getByRole('button', { name: 'Suggest drinks' }).click();
  const rows = page.locator('.plan li');
  await expect(rows).toHaveCount(3);
  for (const part of ['With bubbles', 'Fresh and sour', 'Without alcohol']) await expect(rows.filter({ hasText: part })).toHaveCount(1);
  await expect(rows.first()).toContainText('You have everything');
  await expect(page.getByText('18 to make')).toBeVisible();

  // One more guest is three more drinks, and more ice.
  await page.getByRole('button', { name: 'More: Guests' }).click();
  await expect(page.getByText('21 to make')).toBeVisible();
  await expect(page.getByText('Ice, about 11 lb')).toBeVisible();
  await page.getByRole('button', { name: 'Add to the list' }).click();
  await expect(page.getByText('On your list', { exact: true })).toBeVisible();

  // Another drink takes the same place, and the plan is the shopping list.
  const first = await rows.first().locator('b').textContent();
  await rows.first().getByRole('button', { name: /^Another drink/ }).click();
  await expect(rows.first().locator('b')).not.toHaveText(first!);
  await expect(rows.first()).toContainText('With bubbles');
  await expect(page.getByText('21 to make')).toBeVisible();
  const { menu, extras, guests } = await saved(page);
  expect(menu.map((m: { servings: number }) => m.servings)).toEqual([7, 7, 7]);
  expect([extras, guests]).toEqual([['Ice, about 11 lb'], 7]);
  await page.getByRole('link', { name: /things? to buy/ }).click();
  await expect(page.locator('.menu li')).toHaveCount(3);
});

test('says when nobody thought of a drink without alcohol', async ({ page }) => {
  await open(page, 'party', { menu: [{ id: 'negroni', servings: 18 }] });
  await page.getByRole('button', { name: 'Add one' }).click();
  await expect(page.locator('.plan li').filter({ hasText: 'Without alcohol' })).toHaveCount(1);
  await expect(page.getByText('18 to make')).toBeVisible();
  await expect(page.getByText('Pitchers that keep:')).toContainText('Negroni');
  await expect(page.getByRole('button', { name: 'Add one' })).toHaveCount(0);
});

// --- Prices -----------------------------------------------------------------
test('works out what a drink costs from typed prices', async ({ page }) => {
  await open(page, 'drink/negroni');
  await page.getByRole('button', { name: 'Add prices' }).click();
  await page.getByLabel('London dry gin price').fill('25,40');
  await page.getByLabel('Sweet vermouth price').fill('10');
  await page.getByLabel('Sweet vermouth bottle size in milliliters').fill('375');
  await page.getByLabel('Red bitter aperitivo price').fill('abc');
  await page.getByRole('button', { name: 'Done' }).click();
  // $1.00 of gin and $0.79 of vermouth; the aperitivo still needs a price.
  await expect(page.locator('.cost')).toContainText('So far $1.79 a drink');
  await expect(page.locator('.cost')).toContainText('Without red bitter aperitivo, which has no price yet');
  await page.reload();
  await expect(page.locator('.cost')).toContainText('$1.79');
  // The same price counts for the whole party.
  await page.getByRole('button', { name: 'More: Servings' }).click();
  await expect(page.locator('.cost')).toContainText('$3.58 for 2');
  await page.getByRole('button', { name: 'Prices' }).click();
  await expect(page.getByLabel('Sweet vermouth bottle size in milliliters')).toHaveValue('375');
  await page.getByLabel('London dry gin price').fill('');
  await page.getByRole('combobox', { name: 'Currency' }).selectOption('EUR');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.cost')).toContainText('€0.79');
});

test.describe('someone in Germany who used the app before it had prices', () => {
  test.use({ locale: 'de-DE' });
  test('gets euros', async ({ page }) => {
    await open(page, 'settings');
    await expect(page.getByRole('combobox', { name: 'Currency' })).toHaveValue('EUR');
  });
});

test('prices bottles from the shelf', async ({ page }) => {
  await open(page, 'bar', { have: ['gin', 'mint', 'simple-syrup'] });
  await page.getByRole('button', { name: 'My shelf' }).click();
  await page.getByRole('button', { name: 'Prices' }).click();
  await expect(page.locator('.prices li')).toHaveCount(2); // simple syrup costs pennies
});

// --- Cosmic Zero ---------------------------------------------------------
test('Cosmic Zero has no age question and no alcohol', async ({ page }) => {
  await page.goto('./zero/');
  await expect(page).toHaveTitle('Cosmic Zero');
  await expect(page.getByRole('link', { name: 'See all 40 drinks, A to Z' })).toBeVisible();
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Scan' })).toHaveCount(0);
  // Only filters that lead somewhere.
  await page.getByRole('link', { name: 'See all 40 drinks, A to Z' }).click();
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sours', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Stirred and strong|Smoky/ })).toHaveCount(0);
  await page.goto('./zero/#/drink/negroni');
  await expect(page.getByRole('heading', { name: 'Drink not found' })).toBeVisible();
  await page.goto('./zero/#/learn');
  await expect(page.getByRole('link', { name: /Without alcohol/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Drink sensibly|History|Ratios/ })).toHaveCount(0);
  await page.goto('./zero/#/settings');
  await expect(page.getByRole('switch', { name: /Zero-proof/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', '../privacy.html');
});

test('neither saved data nor a backup can switch alcohol on in Cosmic Zero', async ({ page }) => {
  await page.addInitScript(([key]) => localStorage.setItem(key!, JSON.stringify({ version: 1, settings: { show: 'all' } })), [ZERO_KEY]);
  await page.goto('./zero/');
  await expect(page.getByRole('link', { name: 'See all 40 drinks, A to Z' })).toBeVisible();
  await page.goto('./zero/#/lab');
  await expect(page.getByRole('heading', { name: HOME, level: 1 })).toBeVisible();

  // A backup from the other app, edited to claim that a gin drink has no alcohol.
  const recipe = (id: string, name: string, ingredient: string) => ({ id, name, base: 'none', lines: [{ id: ingredient, amount: 2, unit: 'oz' }] });
  const backup = { version: 1, have: ['gin', 'mint'], custom: [recipe('my-gin', 'Sneaky Gin', 'gin'), recipe('my-tea', 'House Tea', 'black-tea')], menu: [{ id: 'negroni', servings: 2 }], settings: { show: 'all' } };
  await page.goto('./zero/#/settings');
  await page.locator('input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await page.goto('./zero/#/');
  await expect(page.getByRole('link', { name: 'See all 41 drinks, A to Z' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'House Tea', level: 3 })).toBeVisible();
  await page.goto('./zero/#/bar');
  await page.getByRole('button', { name: /^My shelf/ }).click();
  await page.getByRole('button', { name: 'Prices' }).click();
  await expect(page.locator('.prices li')).toHaveCount(1);
});

test('the two apps keep separate data and both work offline', async ({ page, context }) => {
  const ready = () => page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await open(page, 'drink/negroni');
  await page.getByRole('button', { name: 'Favorite', exact: true }).click();
  await ready();
  await page.goto('./zero/#/drink/garden-tonic');
  await page.getByRole('button', { name: 'Favorite', exact: true }).click();
  await ready();
  await page.waitForFunction(() => caches.keys().then((names) => ['smart-bar-', 'zero-bar-'].every((start) => names.some((n) => n.startsWith(start)))));
  expect((await saved(page)).favourites).toEqual(['negroni']);
  expect((await saved(page, ZERO_KEY)).favourites).toEqual(['garden-tonic']);

  await context.setOffline(true);
  await page.goto('./zero/');
  await expect(page.getByRole('link', { name: 'See all 40 drinks, A to Z' })).toBeVisible();
  await page.goto('./');
  await expect(page.getByRole('link', { name: /^See all 20\d drinks/ })).toBeVisible();
});

// --- Accessibility ----------------------------------------------------------
test.describe('accessibility', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

  for (const theme of ['light', 'dark'] as const) {
    test(`${theme} price sheet`, async ({ page }) => {
      await open(page, 'drink/margarita', { settings: { theme }, prices: { tequila: { paid: 30 } } });
      await page.getByRole('button', { name: 'Prices' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).include('dialog').withTags(TAGS).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    });
  }

  for (const hash of ['', 'settings', 'learn/zero-proof', 'drink/hot-ginger-lemon']) {
    test(`Cosmic Zero /${hash}`, async ({ page }) => {
      await page.goto(`./zero/#/${hash}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    });
  }
});
