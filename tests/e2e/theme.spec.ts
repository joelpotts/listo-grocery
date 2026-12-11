import { expect, test } from '@playwright/test';

// Only theme-init.js runs: the app bundle is blocked.
test.describe('theme-init.js', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/assets/*.js', (route) => route.abort());
  });

  for (const [stored, expected] of [
    ['dark', 'dark'],
    ['light', 'light'],
    ['system', null],
    ['purple', null],
    [null, null],
  ] as const) {
    test(`stored theme ${String(stored)} sets data-theme to ${String(expected)}`, async ({
      page,
    }) => {
      if (stored !== null) {
        await page.addInitScript((value) => localStorage.setItem('listo.theme', value), stored);
      }

      await page.goto('/');

      await expect(page.locator('html')).toHaveJSProperty('dataset.theme', expected ?? undefined);
      expect(await page.locator('html').getAttribute('data-theme')).toBe(expected);
    });
  }
});
