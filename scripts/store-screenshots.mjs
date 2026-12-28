// ============================================================================
// STORE AND README SCREENSHOTS
// Photographs the finished build at the sizes the stores ask for.
//
//   npm run build && npm run store:screenshots
//
// The pages are shown under the public address, served from dist/, so that the party
// menu's code in the picture opens the real website.
//
// Workflow: serve dist/, fill the app with example data, open each screen at
// each size, and save to store/screenshots/ (ignored by Git) and docs/images/.
// ============================================================================
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

// --- What to photograph -----------------------------------------------------
const SIZES = {
  'iphone-6.9': { width: 440, height: 956, scale: 3 }, // 1320 x 2868
  'ipad-13': { width: 1032, height: 1376, scale: 2 }, // 2064 x 2752
  'android-phone': { width: 360, height: 640, scale: 3 }, // 1080 x 1920
};
const SCREENS = [
  ['1-drinks', ''],
  ['2-recipe', 'drink/bramble'],
  ['3-my-bar', 'bar'],
  ['4-lab', 'lab'],
  ['5-list', 'list'],
  ['6-sky', 'sky'],
  ['7-party', 'party'],
  ['8-light', 'drink/jungle-bird', 'light'],
];
const README = { '1-drinks': 'drinks', '2-recipe': 'recipe', '4-lab': 'lab', '6-sky': 'sky', '7-party': 'party' };
const EXAMPLE = {
  version: 1,
  have: ['gin', 'white-rum', 'dark-rum', 'bourbon', 'orange-liqueur', 'red-aperitivo', 'sweet-vermouth', 'blackberry-liqueur', 'aromatic-bitters', 'lime', 'lemon', 'mint', 'pineapple-juice', 'soda-water', 'honey-syrup', 'demerara-syrup'],
  favourites: ['bramble', 'negroni'],
  menu: [{ id: 'paloma', servings: 4 }, { id: 'mojito', servings: 6 }, { id: 'mint-lime-cooler', servings: 4 }],
  party: 'Friday at ours',
  guests: 7,
  each: 2,
  extras: ['Ice'],
  tried: Object.fromEntries(['negroni', 'dry-martini', 'manhattan', 'old-fashioned', 'boulevardier', 'rob-roy', 'daiquiri', 'gimlet', 'bramble', 'whiskey-sour', 'sidecar', 'margarita', 'paloma', 'tom-collins', 'mojito', 'mint-julep', 'mai-tai', 'jungle-bird', 'pina-colada', 'bellini', 'french-75', 'espresso-martini', 'irish-coffee'].map((id) => [id, 'good'])),
};

// --- Take them --------------------------------------------------------------
const server = await preview({ preview: { port: 0 }, logLevel: 'error' });
const local = server.resolvedUrls.local[0];
const base = 'https://keysersoze22.github.io/smart-bar-mixology/';
const browser = await chromium.launch();

async function photograph({ width, height, scale }, hash, theme, paths) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, isMobile: true, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce' }); // finished drinks, not half-poured ones
  await context.route(`${base}**`, async (route) => route.fulfill({ response: await route.fetch({ url: route.request().url().replace(base, local) }) }));
  const page = await context.newPage();
  await page.addInitScript((data) => localStorage.setItem('smart-bar-v5', data), JSON.stringify({ ...EXAMPLE, settings: { show: 'all', theme } }));
  await page.addInitScript(() => { Date.prototype.getHours = () => 23; }); // always the night sky
  await page.goto(`${base}#/${hash}`);
  // A screen that is fetched when it opens is busy at first, so wait for the real one.
  await page.locator('.page:not([aria-busy]) > :not(header)').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const path of paths) await page.screenshot({ path });
  await context.close();
}

for (const [size, view] of Object.entries(SIZES)) {
  await mkdir(`store/screenshots/${size}`, { recursive: true });
  await Promise.all(SCREENS.map(([name, hash, theme = 'dark']) => photograph(view, hash, theme, [`store/screenshots/${size}/${name}.png`])));
}
await mkdir('docs/images', { recursive: true });
await Promise.all(SCREENS.filter(([name]) => README[name]).map(([name, hash]) => photograph({ width: 390, height: 760, scale: 1.5 }, hash, 'dark', [`docs/images/${README[name]}.png`])));

await browser.close();
await server.close();
console.log('Screenshots written');
process.exit(0);
