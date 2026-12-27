// ============================================================================
// BROWSER TESTS
// Runs the finished build, not the dev server, so the offline worker and the
// content security policy are tested as people get them.
//
//   npm run build && npm run e2e
// ============================================================================
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // The build server scans the full drinks list for accessibility about ten times slower
  // than a normal computer does. Each expected result still has its own short limit.
  timeout: process.env.CI ? 60_000 : 20_000,
  reporter: process.env.CI ? [['github'], ['list']] : 'line',
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure' },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    // Safari's engine, which every iPhone browser and the iOS app use.
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
  ],
  webServer: { command: 'npm run preview', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI },
});
