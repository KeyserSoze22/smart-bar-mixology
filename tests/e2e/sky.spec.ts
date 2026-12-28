// ============================================================================
// SKY, SHARING AND SAFETY NETS
// Recipes tried, the random drink, the share picture, and what happens when a new
// version arrives or a screen crashes.
// ============================================================================
import { readFile } from 'node:fs/promises';
import { expect, KEY, open, test } from './helpers';

test('a recipe you try lights a star, and stays after a reload', async ({ page }) => {
  await open(page, 'drink/negroni');
  await page.getByRole('button', { name: 'Great', exact: true }).click();
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await expect(page.getByText('1 recipe tried.')).toBeVisible();
  await page.reload();
  const stirred = page.getByRole('button', { name: /Stirred and strong/ });
  await expect(stirred).toContainText('1 of ');
  await expect(stirred.locator('.sky-lit')).toHaveCount(1);

  // The sheet lists it first. Opening it and going back returns to the sky in one step.
  await stirred.click();
  await expect(page.getByRole('dialog').getByRole('link').first()).toContainText('NegroniGreat');
  await page.getByRole('dialog').getByRole('link', { name: /Negroni/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Negroni', level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Your sky' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Changing your mind puts the star out.
  await page.goto('./#/drink/negroni');
  await page.getByRole('button', { name: 'Not yet' }).click();
  await page.goto('./#/sky');
  await expect(page.getByRole('heading', { name: 'An empty sky' })).toBeVisible();
});

test('a random drink respects the filters, and Back returns to the list', async ({ page }) => {
  await open(page);
  await page.getByRole('group', { name: 'Base' }).getByRole('button', { name: 'Zero-proof' }).click();
  await page.getByRole('button', { name: 'Surprise me' }).click();
  await expect(page.locator('.stats')).toContainText('None');
  await expect(page.locator('.warp')).toHaveCount(0); // the animation cleans up after itself
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Drinks', level: 1 })).toBeVisible();
});

test('the icon shortcut opens a random drink without trapping Back', async ({ page }) => {
  await open(page, 'list');
  await page.evaluate(() => { location.hash = '/random'; });
  await expect(page).toHaveURL(/#\/random\/./);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'List', level: 1 })).toBeVisible();
});

test('no warp for people who prefer less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.getByRole('button', { name: 'Surprise me' }).click();
  expect(await page.locator('.warp').count()).toBe(0);
  await expect(page).toHaveURL(/#\/random\/./);
});

test('draws a recipe as a picture and saves it', async ({ page }) => {
  // A browser without a share menu, so the picture is saved instead.
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined }));
  await open(page, 'drink/zombie');
  await page.getByRole('button', { name: 'Share recipe' }).click();
  const picture = page.getByRole('img', { name: 'Picture of the Zombie recipe' });
  await expect(picture).toBeVisible();
  // The drink itself must be in it: the middle of the glass is not the dark sky.
  const middle = await picture.evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight });
    const pen = canvas.getContext('2d')!;
    pen.drawImage(img, 0, 0);
    return { size: [img.naturalWidth, img.naturalHeight], color: [...pen.getImageData(540, 400, 1, 1).data] };
  });
  expect(middle.size).toEqual([1080, 1350]);
  expect(Math.max(...middle.color.slice(0, 3))).toBeGreaterThan(110);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save picture' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('zombie.png');
  expect((await readFile(await file.path())).subarray(1, 4).toString()).toBe('PNG');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('sends the picture through the share menu where there is one', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', { value: async (data: ShareData) => { (window as never as { sent: unknown }).sent = [data.title, data.files?.[0]?.name, data.files?.[0]?.type]; } });
  });
  await open(page, 'drink/negroni');
  await page.getByRole('button', { name: 'Share recipe' }).click();
  await page.getByRole('button', { name: 'Send picture' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(() => (window as never as { sent: unknown }).sent)).toEqual(['Negroni', 'negroni.png', 'image/png']);
});

test('the sky follows the clock', async ({ page }) => {
  await open(page);
  for (const [hour, sky] of [[6, 'dawn'], [12, 'day'], [18, 'dusk'], [23, 'night']] as const) {
    await page.clock.setFixedTime(new Date(2026, 5, 1, hour));
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-sky', sky);
  }
});

test('says when a new version is ready, but not on the first visit', async ({ page }) => {
  await open(page);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await expect(page.locator('.toast')).not.toContainText('new version');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.dispatchEvent(new Event('controllerchange')));
  await expect(page.getByRole('status')).toContainText('A new version is ready');
  await page.getByRole('button', { name: 'Reload' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('a crash offers a backup and a way back in', async ({ page, problems }) => {
  // Sorting personal recipes is broken on purpose, after the settings screen has loaded.
  const mine = { id: 'my-test', name: 'Test', lines: [{ id: 'gin', amount: 2, unit: 'oz' }] };
  await open(page, 'settings', { custom: [mine] });
  await page.evaluate(() => { String.prototype.localeCompare = () => { throw new Error('broken on purpose'); }; location.hash = '/'; });
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a backup' }).click();
  expect(await readFile(await (await download).path(), 'utf8')).toContain('my-test');
  await page.getByRole('button', { name: 'Open the app again' }).click();
  await expect(page.getByRole('heading', { name: 'Drinks', level: 1 })).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toContain('my-test');
  expect(problems.every((p) => p.includes('broken on purpose')), problems.join('\n')).toBe(true);
  problems.length = 0; // these errors were the point of the test
});

test('tells the story and leads to a drink one swap away', async ({ page }) => {
  await open(page, 'drink/negroni');
  await expect(page.getByRole('heading', { name: 'The story' })).toBeVisible();
  await page.getByRole('link', { name: /Boulevardier.*Bourbon for gin/s }).click();
  await expect(page.getByRole('heading', { name: 'Boulevardier', level: 1 })).toBeVisible();
  await page.goto('./#/drink/spicy-margarita'); // no story and no empty box
  await expect(page.getByRole('heading', { name: 'Spicy Margarita', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'The story' })).toHaveCount(0);
  await page.goto('./#/learn/history');
  await expect(page.getByRole('heading', { name: /Prohibition/ })).toBeVisible();
});
