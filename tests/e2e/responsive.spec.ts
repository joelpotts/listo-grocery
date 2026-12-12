import { readFileSync } from 'node:fs';

import { expect, test } from './fixtures';

import { seedDatabase } from './helpers/seed';

const sampleBackup = JSON.parse(
  readFileSync('.claude/skills/run-app/fixtures/sample-backup.json', 'utf8'),
) as { data: Parameters<typeof seedDatabase>[1] };

const ROUTES = [
  '/',
  '/lists/list-active',
  '/lists/list-active/shop',
  '/archive',
  '/lists/list-archived',
  '/library',
  '/library/sec-dinner',
  '/import',
  '/settings',
  '/nope',
];
const VIEWPORTS = [
  { width: 360, height: 640 },
  { width: 768, height: 1024 },
  { width: 1280, height: 820 },
];
const NAVBAR_FROM_PX = 768;
const SHOPPING_ROUTE = '/lists/list-active/shop';

test.describe('responsive', () => {
  // eslint-disable-next-line no-empty-pattern -- Playwright needs a destructuring pattern; no fixture is used.
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'Desktop Chrome', 'viewports are set in the test');
  });

  for (const viewport of VIEWPORTS) {
    for (const route of ROUTES) {
      test(`responsive: ${route} at ${viewport.width} x ${viewport.height}`, async ({ page }) => {
        await page.clock.setFixedTime(new Date('2026-12-09T12:00:00'));
        await page.setViewportSize(viewport);
        await seedDatabase(page, sampleBackup.data);

        await page.goto(route);
        await page.getByRole('heading', { level: 1 }).first().waitFor();

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);

        const menuButton = page.getByRole('button', { name: 'Menu' });
        const navbar = page.getByRole('navigation').filter({
          has: page.getByRole('link', { name: 'Library' }),
        });
        const wide = viewport.width >= NAVBAR_FROM_PX;
        if (route === SHOPPING_ROUTE) {
          await expect(menuButton).toHaveCount(0);
          await expect(navbar).toHaveCount(0);
        } else if (wide) {
          await expect(navbar).toBeVisible();
          for (const name of ['Lists', 'Library', 'Import', 'Settings']) {
            await expect(navbar.getByRole('link', { name })).toBeVisible();
          }
          await expect(menuButton).toHaveCount(0);
        } else {
          await expect(menuButton).toBeVisible();
          await expect(navbar).toHaveCount(0);
        }
      });
    }
  }
});
