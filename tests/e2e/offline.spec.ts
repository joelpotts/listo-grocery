import { expect, test } from '@playwright/test';

const ROUTES = ['/', '/library', '/settings', '/lists/any-id'];

test('J9: every route loads offline with the same heading as online', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'Playwright WebKit has no service worker support');
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

  for (const route of ROUTES) {
    await page.goto(route);
    const onlineHeading = await page.locator('h1').first().innerText();
    expect(onlineHeading).not.toBe('');

    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('h1').first()).toHaveText(onlineHeading);
    await context.setOffline(false);
  }
});
