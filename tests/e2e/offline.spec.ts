import { expect, test } from './fixtures';

import { createSection } from './helpers/library';
import { createList } from './helpers/lists';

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

test('J9: data survives offline', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright WebKit has no service worker support');
  await page.clock.setFixedTime(new Date('2026-12-09T12:00:00'));
  await createSection(page, 'Dinner');
  const listName = await createList(page);
  expect(listName).toBe('Shopping 9 Dec');

  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);

  await page.goto('/library');
  await expect(page.getByRole('list', { name: 'Sections' }).getByText('Dinner')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('link', { name: new RegExp(`^${listName}`) })).toBeVisible();
  await context.setOffline(false);
});
