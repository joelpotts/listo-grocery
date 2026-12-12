import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';

import { seedDatabase } from './helpers/seed';

const PHONE_PROJECTS = ['Pixel 7', 'iPhone 14'];

function isPhone(projectName: string): boolean {
  return PHONE_PROJECTS.includes(projectName);
}

async function expectNoNavigation(page: Page): Promise<void> {
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Menu' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Listo' })).toHaveCount(0);
}

test.describe('navigation', () => {
  test('nav: the phone menu opens, marks the area, navigates and closes', async ({
    page,
  }, testInfo) => {
    test.skip(!isPhone(testInfo.project.name), 'App bar and menu are below 768 px');
    await page.goto('/');
    const header = page.getByRole('banner');
    const menuButton = header.getByRole('button', { name: 'Menu' });

    await expect(header.getByRole('link', { name: 'Listo' })).toBeVisible();
    await expect(header.getByRole('heading', { name: 'Lists' })).toBeVisible();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');

    await menuButton.click();
    const closeButton = header.getByRole('button', { name: 'Close menu' });
    await expect(closeButton).toHaveAttribute('aria-expanded', 'true');
    const listsLink = page.getByRole('navigation').getByRole('link', { name: 'Lists' });
    await expect(listsLink).toBeFocused();
    await expect(listsLink).toHaveAttribute('aria-current', 'page');

    await page.getByRole('navigation').getByRole('link', { name: 'Library' }).click();
    await expect(page).toHaveURL(/\/library$/);
    await expect(page.getByRole('navigation')).toHaveCount(0);

    await header.getByRole('button', { name: 'Menu' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('navigation')).toHaveCount(0);
    await expect(header.getByRole('button', { name: 'Menu' })).toBeFocused();

    await header.getByRole('button', { name: 'Menu' }).click();
    await page.mouse.click(200, 500);
    await expect(page.getByRole('navigation')).toHaveCount(0);
  });

  test('nav: a sub-page has Back instead of the logo, an unknown page has no title', async ({
    page,
  }, testInfo) => {
    test.skip(!isPhone(testInfo.project.name), 'App bar is below 768 px');
    await seedDatabase(page, {
      lists: [
        {
          id: 'list-old',
          name: 'Old trip',
          status: 'archived',
          order: 0,
          createdAt: 1,
          updatedAt: 1,
          archivedAt: 2,
        },
      ],
    });
    await page.goto('/lists/list-old');
    const header = page.getByRole('banner');

    await expect(header.getByRole('link', { name: 'Listo' })).toHaveCount(0);
    await header.getByRole('button', { name: 'Back' }).click();
    await expect(page).toHaveURL(/\/archive$/);

    await page.goto('/nope');
    await expect(header.getByRole('link', { name: 'Listo' })).toBeVisible();
    await expect(header.getByRole('heading')).toHaveCount(0);
  });

  test('nav: the desktop navbar has the four areas and marks the current one', async ({
    page,
  }, testInfo) => {
    test.skip(isPhone(testInfo.project.name), 'The navbar is from 768 px');
    await page.goto('/library/x');
    const navigation = page.getByRole('navigation');

    await expect(page.getByRole('button', { name: 'Menu' })).toHaveCount(0);
    for (const name of ['Listo', 'Lists', 'Library', 'Import', 'Settings']) {
      await expect(navigation.getByRole('link', { name, exact: true })).toBeVisible();
    }
    await expect(navigation.getByRole('link', { name: 'Library' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    // /library/x is no section: the detail column shows MissingState (LST-11).
    await expect(page.getByRole('heading', { level: 1 })).toHaveText([
      'Library',
      'This section no longer exists.',
    ]);
  });

  test('nav: shopping mode has no app bar, menu or navbar', async ({ page }) => {
    await page.goto('/lists/x/shop');

    await expectNoNavigation(page);
    // An unknown list shows MissingState (LST-15); the shopping screen itself is covered by J5.
    await expect(
      page.getByRole('main').getByRole('heading', { name: 'This list no longer exists.' }),
    ).toBeVisible();
  });

  test('nav: an unknown path says so and leads to the lists', async ({ page }) => {
    await page.goto('/nope');

    await expect(
      page.getByRole('heading', { level: 1, name: "This page doesn't exist." }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Go to lists' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Lists' })).toBeVisible();
  });

  for (const path of ['/', '/lists/x', '/lists/x/shop', '/library/x', '/nope']) {
    test(`nav: ${path} has no serious accessibility issues`, async ({ page }) => {
      await page.goto(path);

      const results = await new AxeBuilder({ page }).analyze();
      const serious = results.violations.filter(
        (violation) => violation.impact === 'serious' || violation.impact === 'critical',
      );

      expect(serious).toEqual([]);
    });
  }
});
