import { expect, test } from './fixtures';
import type { Locator, Page } from '@playwright/test';

import { seedDatabase } from './helpers/seed';

const TIME = 1_765_450_800_000;
const COLUMN_WIDTH = 720;
const TOLERANCE_PX = 1;

async function seedLayoutData(page: Page): Promise<void> {
  await seedDatabase(page, {
    sections: [{ id: 'sec-dinner', name: 'Dinner', order: 0, createdAt: TIME, updatedAt: TIME }],
    lists: [
      {
        id: 'list-9-dec',
        name: 'Shopping 9 Dec',
        status: 'active',
        order: 0,
        createdAt: TIME,
        updatedAt: TIME,
      },
    ],
    listItems: [
      {
        id: 'li-rice',
        listId: 'list-9-dec',
        name: 'Rice',
        nameKey: 'rice',
        quantity: 1,
        checked: false,
        sources: [],
        order: 0,
        createdAt: TIME,
        updatedAt: TIME,
      },
    ],
  });
}

async function expectBox(locator: Locator, expected: { x: number; width: number }): Promise<void> {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  expect(Math.abs((box?.x ?? -99) - expected.x)).toBeLessThanOrEqual(TOLERANCE_PX);
  expect(Math.abs((box?.width ?? -99) - expected.width)).toBeLessThanOrEqual(TOLERANCE_PX);
}

async function expectHeadingStartsAt(page: Page, x: number): Promise<void> {
  const box = await page.getByRole('heading', { level: 1 }).boundingBox();
  expect(box).not.toBeNull();
  expect(Math.abs((box?.x ?? -99) - x)).toBeLessThanOrEqual(TOLERANCE_PX);
}

test.describe('layout', () => {
  // eslint-disable-next-line no-empty-pattern -- Playwright needs a destructuring pattern; no fixture is used.
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'Desktop Chrome', 'viewports are set in the test');
  });

  test('layout: at 800 px every page heading starts at the 720 px column', async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 900 });
    await seedLayoutData(page);
    for (const path of ['/', '/library', '/settings', '/import', '/archive']) {
      await page.goto(path);
      await page.getByRole('heading', { level: 1 }).waitFor();
      await expectHeadingStartsAt(page, 40);
    }
  });

  test('layout: at 800 px the first card of Lists, Library and Settings is the column', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 800, height: 900 });
    await seedLayoutData(page);
    const firstCards: [string, (page: Page) => Locator][] = [
      // The bordered card is the list's parent.
      ['/', (p) => p.getByRole('main').getByRole('list').first().locator('..')],
      ['/library', (p) => p.getByRole('main').getByRole('list').first().locator('..')],
      ['/settings', (p) => p.getByRole('region').first()],
    ];
    for (const [path, firstCard] of firstCards) {
      await page.goto(path);
      await page.getByRole('heading', { level: 1 }).waitFor();
      await expectBox(firstCard(page), { x: 40, width: COLUMN_WIDTH });
    }
  });

  test('layout: at 800 px the bottom bar button lines up with the column', async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 900 });
    await seedLayoutData(page);
    await expectBox(page.getByRole('button', { name: 'New list' }), {
      x: 40,
      width: COLUMN_WIDTH,
    });
  });

  test('layout: at 760 px the Settings card is x 20, width 720', async ({ page }) => {
    await page.setViewportSize({ width: 760, height: 900 });
    await page.goto('/settings');
    await page.getByRole('heading', { level: 1 }).waitFor();
    await expectBox(page.getByRole('region').first(), { x: 20, width: COLUMN_WIDTH });
  });

  test('layout: at 360 px the Settings card is x 16, width 328', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/settings');
    await page.getByRole('heading', { level: 1 }).waitFor();
    await expectBox(page.getByRole('region').first(), { x: 16, width: 328 });
  });

  test('layout: at 1280 px the Lists grid is wider than one column', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 820 });
    await seedLayoutData(page);
    const box = await page.getByRole('main').getByRole('list').first().boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(COLUMN_WIDTH);
  });

  test('layout: at 800 px a toast is centred over the column', async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 900 });
    await seedLayoutData(page);
    await page
      .getByRole('button', { name: 'More actions for Shopping 9 Dec', exact: true })
      .click();
    await page.getByRole('menuitem', { name: 'Archive' }).click();
    const box = await page.getByRole('status').boundingBox();
    expect(box).not.toBeNull();
    expect(Math.abs((box?.x ?? 0) + (box?.width ?? 0) / 2 - 400)).toBeLessThanOrEqual(TOLERANCE_PX);
  });
});
