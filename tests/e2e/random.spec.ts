// ============================================================================
// RANDOM DRINKS
// The Random tab and its dice, going back, and the history that outlives a visit.
// ============================================================================
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { vodka as VODKA } from '../../src/data/recipes/vodka';
import { expect, HOME, KEY, open, tab, test } from './helpers';

const dice = (page: Page) => page.getByRole('button', { name: 'Surprise me' });
const title = (page: Page) => page.getByRole('heading', { level: 1 });
/** Taps the Random tab, or its dice when it is open, and returns the name of the drink that opened. */
async function roll(page: Page): Promise<string> {
  const before = page.url();
  await (before.includes('#/random/') ? dice(page) : tab(page, 'Random')).click();
  await expect(page).not.toHaveURL(before);
  await expect(page).toHaveURL(/#\/random\/./);
  await expect(page.getByText('Random pick')).toBeVisible();
  return (await title(page).textContent())!;
}

test.describe('random drinks', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('the dice is on the Random tab and nowhere else', async ({ page }) => {
    for (const hash of ['drink/negroni', 'all', 'all/gin', 'bar', 'lab', 'list', 'learn', 'learn/syrups', 'sky', 'settings']) {
      await page.goto('./privacy.html');
      await open(page, hash);
      await expect(page.locator('.dice'), hash).toHaveCount(0);
      await expect(dice(page), hash).toHaveCount(0);
    }
    await roll(page);
    await expect(dice(page)).toBeVisible();
  });

  test('Back goes through the drinks in order, and then to where you started', async ({ page }) => {
    await open(page);
    await tab(page, 'Learn').click();
    const names = [await roll(page), await roll(page), await roll(page), await roll(page)];
    expect(new Set(names).size).toBe(4);
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(title(page)).toHaveText(names[2]!);
    await page.goBack();
    await expect(title(page)).toHaveText(names[1]!);
    await page.goBack();
    await expect(title(page)).toHaveText(names[0]!);
    await page.goBack();
    await expect(title(page)).toHaveText('Learn');
  });

  test('the history is still there after closing the app, and opens any earlier drink', async ({ page: before, context }) => {
    await open(before);
    const names = [await roll(before), await roll(before), await roll(before)];
    await before.close();
    const page = await context.newPage();
    await page.goto('./#/');
    await page.getByRole('button', { name: 'Random history' }).click();
    const sheet = page.getByRole('dialog', { name: 'Random drinks' });
    const links = sheet.getByRole('listitem');
    await expect(links).toHaveCount(3);
    for (const [i, name] of [...names].reverse().entries()) await expect(links.nth(i)).toContainText(name);
    await links.nth(2).getByRole('link').click();
    await expect(title(page)).toHaveText(names[0]!);
    await page.goBack(); // once, and not to an empty sheet
    await expect(title(page)).toHaveText(HOME);
  });

  test('can be cleared, with Undo', async ({ page }) => {
    await open(page);
    await roll(page);
    await page.getByRole('button', { name: 'History' }).click();
    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo' }).click();
    await page.getByRole('button', { name: 'History' }).click();
    await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(1);
  });

  test('keeps to the filters it started from, and says so', async ({ page }) => {
    await open(page, 'all');
    await page.getByRole('group', { name: 'Base' }).getByRole('button', { name: 'Vodka' }).click();
    const vodka = new Set(VODKA.map((r) => r.name));
    await page.getByRole('button', { name: 'Pick one for me' }).click();
    await expect(page.getByText('Random pick: Vodka')).toBeVisible();
    for (let i = 0; i < 6; i++) {
      expect(vodka).toContain(await roll(page));
      await expect(page.getByText('Random pick: Vodka')).toBeVisible();
    }
    // From another screen it starts afresh.
    await tab(page, 'Learn').click();
    await roll(page);
    await expect(page.getByText('Random pick', { exact: true })).toBeVisible();
  });

  test('can pick only from what you can make, and remembers that', async ({ page }) => {
    await open(page, 'random/negroni', { have: ['gin', 'sweet-vermouth', 'red-aperitivo', 'lime-juice', 'white-rum', 'tonic'] });
    await page.getByRole('button', { name: 'History' }).click();
    await page.getByRole('button', { name: 'Can make now' }).click();
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await roll(page);
    await expect(page.getByText('Random pick: can make now')).toBeVisible();
    await expect(page.locator('.lines')).not.toContainText('Not in your bar');
    expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).pick, KEY)).toBe('ready');
  });

  test('the dice never moves, however long the name', async ({ page }) => {
    await open(page, 'random/negroni');
    const spot = () => dice(page).evaluate((button) => { const { x, y } = button.getBoundingClientRect(); return [Math.round(x), Math.round(y)]; });
    const first = await spot();
    for (const id of ['strawberry-lemon-drop', 'gimlet', 'corpse-reviver-2', 'coconut-pineapple-freeze']) {
      await page.goto(`./#/random/${id}`);
      await expect(page.getByText('Random pick')).toBeVisible();
      expect(await spot(), id).toEqual(first);
    }
  });

  test('survives impatient tapping', async ({ page }) => {
    await open(page);
    for (let i = 0; i < 15; i++) await dice(page).click();
    await expect(page.getByText('Random pick')).toBeVisible();
    const rolled = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).rolled as string[], KEY);
    expect(rolled).toHaveLength(15);
    await expect(page).toHaveURL(new RegExp(`#/random/${rolled[0]}$`));
  });

  test('shows only alcohol-free drinks in the zero-proof mode', async ({ page }) => {
    await open(page, '', { settings: { show: 'zero' }, rolled: ['negroni'] });
    for (let i = 0; i < 4; i++) {
      await roll(page);
      await expect(page.locator('.stats')).toContainText('None');
    }
    await page.getByRole('button', { name: 'History' }).click();
    await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(4); // not the Negroni from before
  });
});

// --- Swiping ------------------------------------------------------------------------
/** A finger on the screen. Works in every engine, unlike real touches in this test tool. */
async function swipe(page: Page, by: number, { steps = 8, down = 0, end = 'pointerup', pause = 12 } = {}): Promise<void> {
  await page.evaluate(async ([by, steps, down, end, pause]) => {
    const target = document.querySelector('.hero')!;
    const send = (type: string, x: number, y: number) => target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y }));
    const [x, y] = [200, 300];
    send('pointerdown', x, y);
    for (let i = 1; i <= steps; i++) {
      send('pointermove', x + (by * i) / steps, y + (down * i) / steps);
      await new Promise((next) => setTimeout(next, pause));
    }
    if (end) send(end, x + by, y + down);
  }, [by, steps, down, end, pause] as const);
}
/** Lifts the finger that a swipe without an end left on the screen. */
const release = (page: Page) => page.evaluate(() => { document.querySelector('.hero')!.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: 200, clientY: 450 })); });
const idIn = (page: Page) => page.evaluate(() => location.hash.split('/').pop()!);
const START = { rolled: ['negroni', 'mai-tai', 'mojito'] };

for (const motion of ['no-preference', 'reduce'] as const) {
  test.describe(`swiping, with motion: ${motion}`, () => {
    test.use({ contextOptions: { reducedMotion: motion } });

    test('left is a new drink, right goes back through the whole history, and left comes forward again', async ({ page }) => {
      await open(page);
      await roll(page);
      const first = await idIn(page);
      await swipe(page, -220);
      await expect.poll(() => idIn(page)).not.toBe(first);
      const second = await idIn(page);
      await expect(page.locator('.under-card')).toHaveCount(0);
      await swipe(page, 220);
      await expect.poll(() => idIn(page)).toBe(first);
      await expect(page.locator('.under-card')).toHaveCount(0);
      await swipe(page, -220);
      await expect.poll(() => idIn(page)).toBe(second); // not a third drink
      await expect(page.locator('.under-card')).toHaveCount(0);
      await page.goBack();
      await expect.poll(() => idIn(page)).toBe(first);
      await page.goBack();
      await expect(title(page)).toHaveText(HOME);
    });

    test('reaches drinks from earlier visits, then the screen before them', async ({ page }) => {
      await open(page, '', START);
      await page.evaluate(() => { location.hash = '#/random/negroni'; });
      await expect(title(page)).toHaveText('Negroni');
      for (const name of ['Mai Tai', 'Mojito']) {
        await swipe(page, 220);
        await expect(title(page)).toHaveText(name);
        await expect(page.locator('.under-card')).toHaveCount(0);
      }
      await swipe(page, 220); // nothing older: back to where the first drink was opened
      await expect(title(page)).toHaveText(HOME);
    });
  });
}

test('a short drag springs back, a quick flick is enough, and scrolling is left alone', async ({ page }) => {
  await open(page, 'random/negroni', START);
  await swipe(page, -60, { pause: 40 });
  await expect(page.locator('.lifted, .under-card')).toHaveCount(0);
  await expect(title(page)).toHaveText('Negroni');
  await swipe(page, -40, { down: 200 });
  await expect(page.locator('.lifted, .under-card')).toHaveCount(0);
  await swipe(page, -220, { end: 'pointercancel' });
  await expect(page.locator('.lifted, .under-card')).toHaveCount(0);
  await expect(title(page)).toHaveText('Negroni');
  await swipe(page, -90, { steps: 3, pause: 4 });
  await expect(title(page)).not.toHaveText('Negroni');
});

test('a swipe that is let go never shows the other drink through the page', async ({ page }) => {
  await open(page, 'random/negroni');
  await expect(page.locator('.hero')).toBeVisible();
  await page.evaluate(() => {
    const main = document.getElementById('main')!;
    const seen = ((window as unknown as { seen: string[] }).seen = []) as string[];
    new MutationObserver(() => seen.push(`${main.classList.contains('lifted') ? 'lifted' : 'flat'}, ${document.querySelector('.under-card') ? 'other drink' : 'alone'}`)).observe(main, { attributes: true, attributeFilter: ['class'] });
  });
  for (const by of [-60, -60]) {
    await swipe(page, by, { end: 'pointercancel' });
    await expect(page.locator('#main')).not.toHaveClass(/lifted/);
    await expect(page.locator('.under-card')).toHaveCount(0);
  }
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  expect(seen).toContain('flat, alone');
  expect(seen).not.toContain('flat, other drink');
});

test('the edge the other drink comes from glows, and goes dark again', async ({ page }) => {
  await open(page, 'random/negroni', START);
  const glow = page.locator('.edge-glow');
  const light = () => glow.evaluate((e) => Number(getComputedStyle(e).opacity));
  await expect.poll(light).toBe(0);
  await swipe(page, -60, { end: '' });
  await expect(glow).toHaveAttribute('data-side', 'next');
  await expect.poll(light).toBeGreaterThan(0.3);
  expect(await glow.evaluate((e) => innerWidth - e.getBoundingClientRect().right)).toBeLessThan(18); // on the right, next to a computer's scroll bar
  await swipe(page, 60, { end: '' });
  await expect(glow).toHaveAttribute('data-side', 'back');
  await expect.poll(light).toBeGreaterThan(0.3);
  expect(await glow.evaluate((e) => Math.abs(e.getBoundingClientRect().left))).toBeLessThan(1);
  await swipe(page, 40, { pause: 60 }); // let go: it springs back
  await expect.poll(light).toBe(0);
});

for (const motion of ['no-preference', 'reduce'] as const) {
  test(`pulled down and held, the card changes the favorite, with motion: ${motion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await open(page, 'random/negroni', START);
    const star = page.getByRole('button', { name: 'Favorite', exact: true });
    const pull = (end: string) => swipe(page, 0, { down: 150, end });
    await expect(star).toHaveAttribute('aria-pressed', 'false');
    await pull('');
    await expect(page.locator('.hold-star')).toContainText('Hold to favorite');
    await expect(page.locator('.hold-star')).toContainText('Added to favorites');
    await expect(star).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(700); // held on, it does not change back
    await expect(star).toHaveAttribute('aria-pressed', 'true');
    await release(page);
    await expect(page.locator('.hold-star, .lifted')).toHaveCount(0);

    // The same again takes it out. Letting go early changes nothing.
    await pull('');
    await expect(page.locator('.hold-star')).toContainText('Removed from favorites');
    await release(page);
    await expect(page.locator('.hold-star, .lifted')).toHaveCount(0);
    await expect(star).toHaveAttribute('aria-pressed', 'false');
    await pull('pointerup');
    await page.waitForTimeout(700);
    await expect(star).toHaveAttribute('aria-pressed', 'false');
    await expect(title(page)).toHaveText('Negroni');

    // Further down the page, a pull is for scrolling.
    await page.evaluate(() => window.scrollTo(0, 300));
    await pull('');
    await page.waitForTimeout(700);
    await expect(page.locator('.hold-star, .lifted')).toHaveCount(0);
    await expect(star).toHaveAttribute('aria-pressed', 'false');
  });
}

test('the drink that shows under the card is the one that opens', async ({ page }) => {
  await open(page, 'random/negroni', START);
  await swipe(page, -100, { end: '', pause: 20 });
  const promised = await page.locator('.under-card h1').textContent();
  await swipe(page, -220);
  await expect(title(page)).toHaveText(promised!);
});

test('a phone too busy to draw still swaps the card', async ({ page }) => {
  // Frames come after 20 seconds and animations never end, which is how a very slow device looks to the app.
  await page.addInitScript(() => {
    window.requestAnimationFrame = (next) => window.setTimeout(() => next(performance.now()), 20_000);
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (this: Element, frames, options) {
      const animation = animate.call(this, frames, options);
      animation.pause();
      return animation;
    };
  });
  await open(page, 'random/negroni', START);
  await page.keyboard.press('ArrowLeft');
  await expect(title(page)).toHaveText('Mai Tai');
  await expect(page.locator('.under-card, .lifted')).toHaveCount(0);
  await swipe(page, 40, { pause: 60 }); // too short: it springs back
  await expect(page.locator('.under-card, .lifted')).toHaveCount(0);
  await expect(title(page)).toHaveText('Mai Tai');
  await dice(page).click();
  await expect(title(page)).not.toHaveText('Mai Tai');
});

test('the arrow keys deal cards too, but not while typing', async ({ page }) => {
  await open(page, 'random/negroni', START);
  await page.keyboard.press('ArrowLeft');
  await expect(title(page)).toHaveText('Mai Tai');
  await page.keyboard.press('ArrowRight');
  await expect(title(page)).toHaveText('Negroni');
  await page.getByPlaceholder('What you changed, or who liked it').fill('abc');
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(400);
  await expect(title(page)).toHaveText('Negroni');
});

test('real touches: sideways swaps the card, up and down scrolls, rows still slide', async ({ page, browserName, isMobile }) => {
  test.skip(browserName !== 'chromium' || !isMobile, 'only this engine lets a test touch the screen');
  await open(page, 'random/negroni', START);
  const session = await page.context().newCDPSession(page);
  const touch = async (x: number, y: number, dx: number, dy: number) => {
    const point = (part: number) => [{ x: x + dx * part, y: y + dy * part }];
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(0) });
    for (let i = 1; i <= 10; i++) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(i / 10) });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  // At the top of the page the browser leaves a downward pull to the app.
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 300 }] });
  for (let i = 1; i <= 10; i++) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: 300 + i * 15 }] });
  await expect(page.locator('.hold-star')).toContainText('Added to favorites');
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.locator('.hold-star, .lifted')).toHaveCount(0);
  await touch(200, 500, 0, -300);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
  await expect(title(page)).toHaveText('Negroni');
  await touch(300, 400, -240, 6);
  await expect(title(page)).not.toHaveText('Negroni');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('the Random tab opens the deck, and deals the next card when tapped again', async ({ page }) => {
  await open(page, 'bar', START);
  await tab(page, 'Random').click();
  await expect(page.getByText('Random pick')).toBeVisible();
  await expect(tab(page, 'Random')).toHaveAttribute('aria-current', 'page');
  const first = await title(page).textContent();
  await tab(page, 'Random').click();
  await expect(title(page)).not.toHaveText(first!);
  await expect(page.locator('.under-card')).toHaveCount(0);
  await swipe(page, 220);
  await expect(title(page)).toHaveText(first!);
  await expect(page.locator('.under-card')).toHaveCount(0);
  await swipe(page, 220);
  await expect(title(page)).toHaveText('Negroni'); // from the visit before
  await page.goBack();
  await expect(title(page)).toHaveText('My bar');
});

test('the tap on Random shows the drink at once, and the page around it holds still', async ({ page }) => {
  await open(page, 'bar', START);
  // Looks at every frame from here on.
  await page.evaluate(() => {
    const seen = { empty: 0, sizes: [] as string[], covered: 0 };
    (window as unknown as { seen: typeof seen }).seen = seen;
    const look = () => {
      if (document.getElementById('main')?.ariaBusy === 'true') seen.empty++;
      const { top, bottom } = document.querySelector('nav.tabs')!.getBoundingClientRect();
      const size = `${innerWidth} ${Math.round(top)} ${Math.round(bottom)}`;
      if (!seen.sizes.includes(size)) seen.sizes.push(size);
      requestAnimationFrame(look);
    };
    look();
  });
  const seen = () => page.evaluate(() => (window as unknown as { seen: { empty: number; sizes: string[] } }).seen);
  await tab(page, 'Random').click();
  await expect(page.locator('.hero')).toBeVisible();
  await page.waitForTimeout(500);
  expect(await seen()).toMatchObject({ empty: 0, sizes: [expect.any(String)] });

  // A card that leaves to the right must not widen the page either.
  await swipe(page, 60, { end: '' });
  await page.waitForTimeout(100);
  await swipe(page, 170);
  await page.waitForTimeout(500);
  expect((await seen()).sizes).toHaveLength(1);
});

test('quick taps leave nothing behind', async ({ page }) => {
  await open(page);
  for (let i = 0; i < 6; i++) {
    await dice(page).click();
    await page.waitForTimeout(90);
  }
  await expect(page.locator('.warp, .lifted, .under-card')).toHaveCount(0);
  await expect(page.getByText('Random pick')).toBeVisible();
  expect(await page.evaluate(() => [document.documentElement.dataset.warp, document.documentElement.dataset.deck])).toEqual([undefined, undefined]);
});

test.describe('fit', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  for (const theme of ['light', 'dark'] as const) {
    test(`on the narrowest phone: ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await open(page, 'random/negroni', { settings: { theme }, rolled: ['negroni', 'mai-tai', 'mojito'], have: ['gin'] });
      const check = async (state: string) => {
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`), state).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), state).toBeLessThanOrEqual(0);
      };
      await check('drink');
      await page.getByRole('button', { name: 'History' }).click();
      await check('history');
      await page.getByRole('button', { name: 'Done' }).click();
      await page.goto('./#/bar');
      await page.getByRole('button', { name: /My shelf/ }).click();
      await check('my bar');
    });
  }
});

// --- Depth --------------------------------------------------------------------------
test('a card leans toward the mouse, settles again, and holds still for people who prefer that', async ({ page, isMobile }) => {
  test.skip(isMobile, 'needs a mouse');
  await open(page);
  const card = page.locator('.shelf .card').first();
  await card.scrollIntoViewIfNeeded();
  const lean = () => card.evaluate((el) => [getComputedStyle(el).transform.startsWith('matrix3d'), el.style.getPropertyValue('--x')]);
  await card.hover({ position: { x: 12, y: 40 } });
  await expect.poll(lean).toEqual([true, expect.stringMatching(/^-0\.[89]/)]);
  await page.mouse.move(2, 2);
  await expect.poll(lean).toEqual([false, '']);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await card.hover({ position: { x: 12, y: 40 } });
  await page.waitForTimeout(300);
  expect(await lean()).toEqual([false, '']);
});
