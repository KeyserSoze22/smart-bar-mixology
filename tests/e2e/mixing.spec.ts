// ============================================================================
// MIXING MODE, and small things found in the audit of 5.5
// ============================================================================
import AxeBuilder from '@axe-core/playwright';
import { expect, KEY, open, test } from './helpers';

test('walks through a drink: set out, each step with its amounts, then a rating', async ({ page }) => {
  await open(page, 'drink/margarita', { menu: [{ id: 'margarita', servings: 2 }] });
  await page.getByRole('button', { name: 'Start mixing' }).click();
  const mix = page.getByRole('dialog', { name: 'Mixing Margarita' });
  await expect(mix.getByText('Set out for 2 drinks')).toBeVisible();
  await expect(mix.getByText('4 oz')).toBeVisible();
  await mix.getByRole('button', { name: 'Start' }).click();
  await mix.getByRole('button', { name: 'Next step' }).click();
  await expect(mix.getByText('Step 2 of 5')).toBeVisible();
  await expect(mix.getByRole('listitem').filter({ hasText: 'Blanco tequila' })).toContainText('4 oz');
  await page.keyboard.press('ArrowRight');
  await expect(mix.getByRole('button', { name: /^Start .* timer$/ })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(mix.getByText('Step 2 of 5')).toBeVisible();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await expect(mix.getByText('Enjoy your Margarita')).toBeVisible();
  await mix.getByRole('button', { name: 'Great' }).click();
  await mix.getByRole('button', { name: 'Done' }).click();
  await expect(mix).toHaveCount(0);
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).tried, KEY)).toEqual({ margarita: 'great' });
});

test('the timer goes on to the next step by itself, and Back closes mixing mode', async ({ page }) => {
  await page.clock.install();
  await open(page, 'drink/margarita');
  await page.getByRole('button', { name: 'Start mixing' }).click();
  const mix = page.getByRole('dialog', { name: 'Mixing Margarita' });
  for (const name of ['Start', 'Next step', 'Next step']) await mix.getByRole('button', { name, exact: true }).click();
  await mix.getByRole('button', { name: /^Start .* timer$/ }).click();
  await expect(mix.getByRole('button', { name: /^Stop timer/ })).toBeVisible();
  await page.clock.runFor(16_000);
  await expect(mix.getByText('Step 4 of 5')).toBeVisible();
  await page.goBack();
  await expect(mix).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Margarita', level: 1 })).toBeVisible();
});

test.describe('fit', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
test('every step fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, 'drink/zombie', { settings: { theme: 'light' } });
  await page.getByRole('button', { name: 'Start mixing' }).click();
  const mix = page.getByRole('dialog');
  for (;;) {
    const wide = await mix.evaluate((e) => [e.scrollWidth - e.clientWidth, e.querySelector('.mix-page')!.scrollWidth - e.querySelector('.mix-page')!.clientWidth]);
    expect(wide).toEqual([0, 0]);
    await expect(mix.locator('footer .primary')).toBeInViewport({ ratio: 1 });
    if (await mix.getByRole('button', { name: 'Done' }).isVisible()) break;
    await mix.locator('footer .primary').click();
  }
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
});

});

test('a filter chosen on the home page is in view on the list', async ({ page }) => {
  await open(page, 'all/brandy');
  const chip = page.locator('.chip[aria-pressed="true"]');
  await expect(chip).toHaveCount(1);
  await expect(chip).toBeInViewport({ ratio: 1 });
});

test('the whole list is there a moment later, and going back finds the old place', async ({ page }) => {
  await open(page, 'all');
  await expect(page.locator('.index-rows li')).toHaveCount(204);
  await page.getByRole('button', { name: 'S', exact: true }).click();
  await page.getByRole('link', { name: /^Sidecar/ }).click();
  await expect(page.getByRole('heading', { name: 'Sidecar', level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('link', { name: /^Sidecar/ })).toBeInViewport();
});
