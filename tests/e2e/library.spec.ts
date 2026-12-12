import { expect, test } from './fixtures';
import type { Locator, Page } from '@playwright/test';

import { addSubsection, createSection, sectionLinks } from './helpers/library';
import { seedDatabase } from './helpers/seed';

const TIME = 1_765_450_800_000;

function record<T extends object>(fields: T): T & { createdAt: number; updatedAt: number } {
  return { ...fields, createdAt: TIME, updatedAt: TIME };
}

/** Dinner with Risotto (3 items) and Pasta (2 items), as in PLAN §15.2 journey 8. */
async function seedDinner(page: Page): Promise<void> {
  const item = (id: string, subsectionId: string, name: string, order: number) =>
    record({ id, sectionId: 'sec-dinner', subsectionId, name, order });
  await seedDatabase(page, {
    sections: [record({ id: 'sec-dinner', name: 'Dinner', order: 0 })],
    subsections: [
      record({ id: 'sub-risotto', sectionId: 'sec-dinner', name: 'Risotto', order: 0 }),
      record({ id: 'sub-pasta', sectionId: 'sec-dinner', name: 'Pasta', order: 1 }),
    ],
    items: [
      item('it-rice', 'sub-risotto', 'Rice', 0),
      item('it-stock', 'sub-risotto', 'Chicken stock', 1),
      item('it-parm-r', 'sub-risotto', 'Parmesan', 2),
      item('it-spaghetti', 'sub-pasta', 'Spaghetti', 0),
      item('it-parm-p', 'sub-pasta', 'Parmesan', 1),
    ],
  });
}

async function expectOrder(page: Page, names: string[]): Promise<void> {
  await expect(sectionLinks(page)).toHaveText(names.map((name) => new RegExp(`^${name}`)));
}

async function createThreeSections(page: Page): Promise<void> {
  for (const name of ['Breakfast', 'Dinner', 'Cleaning']) {
    await createSection(page, name);
  }
  await expectOrder(page, ['Breakfast', 'Dinner', 'Cleaning']);
}

/** A touch drag: press, hold past the 150 ms press delay, move in steps, release (Chromium only). */
async function touchDrag(page: Page, from: Locator, to: Locator): Promise<void> {
  const source = await from.boundingBox();
  const target = await to.boundingBox();
  if (source === null || target === null) {
    throw new Error('touchDrag: element not visible');
  }
  const session = await page.context().newCDPSession(page);
  const start = { x: source.x + source.width / 2, y: source.y + source.height / 2 };
  const end = { x: target.x + target.width / 2, y: target.y + target.height / 2 + 8 };
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', point?: { x: number; y: number }) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: point === undefined ? [] : [point],
    });

  await touch('touchStart', start);
  await page.waitForTimeout(300);
  for (let step = 1; step <= 10; step += 1) {
    const progress = step / 10;
    await touch('touchMove', {
      x: start.x + (end.x - start.x) * progress,
      y: start.y + (end.y - start.y) * progress,
    });
    await page.waitForTimeout(30);
  }
  await touch('touchEnd');
}

/** A mouse drag in small steps, so SortableJS sees the pointer cross the next row. */
async function mouseDrag(page: Page, from: Locator, to: Locator): Promise<void> {
  const source = await from.boundingBox();
  const target = await to.boundingBox();
  if (source === null || target === null) {
    throw new Error('mouseDrag: element not visible');
  }
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  for (let step = 1; step <= 10; step += 1) {
    const progress = step / 10;
    await page.mouse.move(
      source.x + (target.x - source.x) * progress + source.width / 2,
      source.y + (target.y - source.y) * progress + source.height / 2 + 8 * progress,
    );
  }
  await page.mouse.up();
}

test.describe('library', () => {
  test('J8: deleting a section with content asks first and Undo restores it', async ({ page }) => {
    await seedDinner(page);
    await page.goto('/library');
    await expect(sectionLinks(page)).toContainText(['5 items']);

    await page.getByRole('button', { name: 'More actions for Dinner' }).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    const dialog = page.getByRole('alertdialog', { name: 'Delete section' });
    await expect(dialog).toContainText('Delete Dinner and its 2 subsections and 5 items?');
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByText('Group the things you buy into sections')).toBeVisible();
    const toast = page.getByRole('status');
    await expect(toast).toContainText('Deleted Dinner');
    await toast.getByRole('button', { name: 'Undo' }).click();

    await expect(toast).toContainText('Restored');
    await expect(sectionLinks(page)).toHaveText([/^Dinner\s*5 items$/]);
    await expect(sectionLinks(page).first()).toBeFocused();
  });

  test('a section is created, edited and sorted from the Library screen', async ({ page }) => {
    await createSection(page, 'Dinner');
    await createSection(page, 'Breakfast');
    await expectOrder(page, ['Dinner', 'Breakfast']);

    await page.getByRole('button', { name: 'Sort A–Z' }).click();
    await expectOrder(page, ['Breakfast', 'Dinner']);

    await page.getByRole('button', { name: 'More actions for Dinner' }).click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    const sheet = page.getByRole('dialog', { name: 'Edit section' });
    await expect(sheet.getByRole('textbox', { name: 'Name' })).toHaveValue('Dinner');
    await sheet.getByRole('textbox', { name: 'Name' }).fill('Supper');
    await sheet.getByRole('textbox', { name: 'Note' }).fill('Weeknight meals');
    await sheet.getByRole('button', { name: 'Save' }).click();

    await expect(sectionLinks(page).last()).toContainText('Supper');
    await expect(sectionLinks(page).last()).toContainText('Weeknight meals');
  });

  test('dragging Dinner below Cleaning by its handle saves the order across a reload', async ({
    page,
  }, testInfo) => {
    const isTouch = testInfo.project.name === 'Pixel 7';
    // Playwright can send real touches only to Chromium (CDP); WebKit's emulated mouse doesn't drag.
    test.skip(testInfo.project.name === 'iPhone 14', 'No touch drag in WebKit under Playwright');
    await createThreeSections(page);
    const handle = page.getByRole('button', { name: 'Reorder Dinner' });
    const cleaning = page.getByRole('button', { name: 'Reorder Cleaning' });

    if (isTouch) {
      await touchDrag(page, handle, cleaning);
    } else {
      await mouseDrag(page, handle, cleaning);
    }

    await expectOrder(page, ['Breakfast', 'Cleaning', 'Dinner']);
    await page.reload();
    await expectOrder(page, ['Breakfast', 'Cleaning', 'Dinner']);
  });

  test('the keyboard moves a section: Space, arrow, Space', async ({ page }) => {
    await createThreeSections(page);

    await page.getByRole('button', { name: 'Reorder Breakfast' }).focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');

    await expectOrder(page, ['Dinner', 'Breakfast', 'Cleaning']);
    await page.reload();
    await expectOrder(page, ['Dinner', 'Breakfast', 'Cleaning']);
  });

  test('J1: build Dinner with Risotto and Pasta', async ({ page }) => {
    await createSection(page, 'Dinner');
    await addSubsection(page, 'Dinner', 'Risotto', ['Rice', 'Chicken stock', 'Parmesan']);
    await addSubsection(page, 'Dinner', 'Pasta', ['Spaghetti', 'Parmesan']);

    await page.goto('/library');
    await expect(sectionLinks(page)).toHaveText([/^Dinner\s*5 items$/]);
    await sectionLinks(page).first().click();
    await expect(page.getByRole('button', { name: /^Risotto · 3 items/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Pasta · 2 items/ })).toBeVisible();
  });

  test('moves an item with Move to… and Undo puts it back', async ({ page }) => {
    await seedDinner(page);
    await page.goto('/library/sec-dinner');
    await page.getByRole('button', { name: /^Risotto · 3 items/ }).click();

    await page.getByRole('button', { name: 'Rice', exact: true }).click();
    const sheet = page.getByRole('dialog', { name: 'Edit item' });
    await sheet.getByLabel('Move to…').selectOption({ label: 'Dinner › Pasta' });
    await sheet.getByRole('button', { name: 'Save' }).click();

    const toast = page.getByRole('status');
    await expect(toast).toContainText('Moved Rice to Pasta');
    await expect(page.getByRole('button', { name: /^Risotto · 2 items/ })).toBeVisible();
    await toast.getByRole('button', { name: 'Undo' }).click();
    await expect(page.getByRole('button', { name: /^Risotto · 3 items/ })).toBeVisible();
  });

  test('the keyboard moves a subsection and an item: Space, arrow, Space', async ({ page }) => {
    await seedDinner(page);
    await page.goto('/library/sec-dinner');
    await page.getByRole('button', { name: /^Risotto · 3 items/ }).click();
    const order = page.getByRole('list', { name: 'Subsections' }).locator(':scope > li');

    await page.getByRole('button', { name: 'Reorder Risotto' }).focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');

    await expect(order.first()).toContainText('Pasta');
    await page.reload();
    await expect(order.first()).toContainText('Pasta');
  });

  test('dragging an item within a subsection saves the order', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'Desktop Chrome', 'Mouse drag, Chromium desktop only');
    await seedDinner(page);
    await page.goto('/library/sec-dinner');
    await page.getByRole('button', { name: /^Pasta · 2 items/ }).click();

    // Pasta has two items, so the drop can't overshoot into a third row.
    await mouseDrag(
      page,
      page.getByRole('button', { name: 'Reorder Spaghetti' }),
      page.getByRole('button', { name: 'Reorder Parmesan' }),
    );

    const names = page.getByRole('list', { name: 'Pasta' }).locator('.library-item-row__name');
    await expect(names).toHaveText(['Parmesan', 'Spaghetti']);
    await page.reload();
    await page.getByRole('button', { name: /^Pasta · 2 items/ }).click();
    await expect(names).toHaveText(['Parmesan', 'Spaghetti']);
  });
});
