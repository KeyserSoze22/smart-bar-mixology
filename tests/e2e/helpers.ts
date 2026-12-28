// Shared setup: start past the age question, and fail on any page error.
import { test as base, expect, type Page } from '@playwright/test';

export const KEY = 'smart-bar-v5';

export const test = base.extend<{ problems: string[] }>({
  // Collects script errors and blocked content for every test, and fails on any.
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (e) => problems.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

/** Opens a screen with saved data already in place (first load only). */
export async function open(page: Page, hash = '', saved: Record<string, unknown> = {}): Promise<void> {
  const { settings, ...rest } = saved as { settings?: object };
  const data = JSON.stringify({ version: 1, ...rest, settings: { show: 'all', ...settings } });
  await page.addInitScript(([key, value]) => { if (!localStorage.getItem(key!)) localStorage.setItem(key!, value!); }, [KEY, data]);
  await page.goto(`./#/${hash}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

/** The bottom tabs and side rail, which stay put on every screen. */
/** A tab at the bottom. "My bar" may also say how many drinks are planned. */
export const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: new RegExp(`^${name}( ?\\d.*)?$`) });

/** The home page's title, whatever the time. */
export const HOME = /^Good (morning|afternoon|evening)$/;

export { expect };
