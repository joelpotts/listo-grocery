import { expect, test } from './fixtures';
import type { Locator, Page } from '@playwright/test';

import { addSubsection, createSection } from './helpers/library';
import { createList, openPicker } from './helpers/lists';
import { seedDatabase } from './helpers/seed';

const FIXED_NOON = new Date('2026-12-09T12:00:00');
const FIRST_NAME = 'Shopping 9 Dec';
const SECOND_NAME = 'Shopping 9 Dec (2)';

async function listNames(page: Page): Promise<string[]> {
  const handles = page.getByRole('button', { name: /^Reorder / });
  const labels = await handles.evaluateAll((elements) =>
    elements.map((element) => element.getAttribute('aria-label') ?? ''),
  );
  return labels.map((label) => label.replace('Reorder ', ''));
}

async function chooseFromMenu(page: Page, listName: string, item: string): Promise<void> {
  await page.getByRole('button', { name: `More actions for ${listName}`, exact: true }).click();
  await page.getByRole('menuitem', { name: item }).click();
}

async function moveWithKeyboard(page: Page, listName: string, key: string): Promise<void> {
  await page.getByRole('button', { name: `Reorder ${listName}`, exact: true }).focus();
  await page.keyboard.press('Space');
  await page.keyboard.press(key);
  await page.keyboard.press('Space');
}

test.describe('lists', () => {
  test('Lists: create, reorder, archive with Undo, delete', async ({ page }) => {
    await page.clock.setFixedTime(FIXED_NOON);

    expect(await createList(page)).toBe(FIRST_NAME);
    expect(await createList(page)).toBe(SECOND_NAME);
    await page.goto('/');
    await expect.poll(() => listNames(page)).toEqual([FIRST_NAME, SECOND_NAME]);

    await moveWithKeyboard(page, SECOND_NAME, 'ArrowUp');
    await expect.poll(() => listNames(page)).toEqual([SECOND_NAME, FIRST_NAME]);
    await page.reload();
    await expect.poll(() => listNames(page)).toEqual([SECOND_NAME, FIRST_NAME]);

    await chooseFromMenu(page, SECOND_NAME, 'Archive');
    await expect(page.getByRole('status')).toContainText('List archived');
    await expect.poll(() => listNames(page)).toEqual([FIRST_NAME]);
    await page.getByRole('status').getByRole('button', { name: 'Undo' }).click();
    await expect.poll(() => listNames(page)).toEqual([SECOND_NAME, FIRST_NAME]);

    await chooseFromMenu(page, FIRST_NAME, 'Delete');
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.getByRole('status')).toContainText(`Deleted ${FIRST_NAME}`);
    await expect.poll(() => listNames(page)).toEqual([SECOND_NAME]);
  });

  test('Lists: dragging a list by its handle saves the new order', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'iPhone 14', 'Pointer drag is checked on Chrome only');
    await page.clock.setFixedTime(FIXED_NOON);
    await createList(page);
    await createList(page);
    await page.goto('/');
    const first = page.getByRole('button', { name: `Reorder ${FIRST_NAME}`, exact: true });
    const second = page.getByRole('button', { name: `Reorder ${SECOND_NAME}`, exact: true });

    if (testInfo.project.name === 'Pixel 7') {
      await touchDrag(page, first, second);
    } else {
      await first.dragTo(second);
    }

    await expect.poll(() => listNames(page)).toEqual([SECOND_NAME, FIRST_NAME]);
    await page.reload();
    await expect.poll(() => listNames(page)).toEqual([SECOND_NAME, FIRST_NAME]);
  });
});

const LONG_NAME = `${'Extra virgin olive oil '.repeat(3)}bottle`.slice(0, 80);
const SEEDED_LIST_ID = 'list-layout';
const NOW = 1_800_000_000_000;

function seededItem(name: string, order: number, extra: Record<string, unknown> = {}) {
  return {
    id: `item-${order}`,
    listId: SEEDED_LIST_ID,
    name,
    nameKey: name.toLowerCase(),
    quantity: 1,
    checked: false,
    sources: [],
    order,
    createdAt: NOW,
    updatedAt: NOW,
    ...extra,
  };
}

async function seedList(page: Page, items: ReturnType<typeof seededItem>[]): Promise<void> {
  await seedDatabase(page, {
    lists: [
      {
        id: SEEDED_LIST_ID,
        name: 'Layout check',
        status: 'active',
        order: 0,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ],
    listItems: items,
  });
  await page.goto(`/lists/${SEEDED_LIST_ID}`);
  await page.getByRole('heading', { level: 1, name: 'Layout check' }).waitFor();
}

test.describe('list build mode', () => {
  test('J4: a typed item lands under Other in Grouped view without any prompt', async ({
    page,
  }) => {
    await page.clock.setFixedTime(FIXED_NOON);
    await createList(page);

    await page.getByRole('textbox', { name: 'Add an item' }).fill('Batteries');
    await page.keyboard.press('Enter');

    await expect(page.getByRole('heading', { level: 2, name: 'Other' })).toBeVisible();
    await expect(
      page
        .getByRole('list', { name: 'Other' })
        .getByRole('button', { name: 'Batteries', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Add an item' })).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('status')).toHaveText('');
  });

  test('J4: the stepper keeps 112 px and the text column 150 px at 360 px wide (Flat view)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await seedList(page, [
      seededItem(LONG_NAME, 0, {
        note: 'A long note that has to be cut short on one line at this width',
        sources: [{ sectionName: 'Pantry', subsectionName: 'Cooking oils and vinegars' }],
      }),
    ]);
    await page.getByRole('radio', { name: 'Flat' }).click();

    const stepper = page
      .getByRole('button', { name: `Decrease quantity of ${LONG_NAME}` })
      .locator('..');
    const textColumn = page.getByRole('button', { name: LONG_NAME, exact: true }).locator('..');

    await expect(stepper).toBeVisible();
    await expect.poll(async () => (await stepper.boundingBox())?.width).toBe(112);
    await expect
      .poll(async () => (await textColumn.boundingBox())?.width ?? 0)
      .toBeGreaterThanOrEqual(150);
  });

  test('J4: the stepper is 112 px wide at 1280 px', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 820 });
    await seedList(page, [seededItem('Rice', 0)]);

    const stepper = page.getByRole('button', { name: 'Decrease quantity of Rice' }).locator('..');

    await expect.poll(async () => (await stepper.boundingBox())?.width).toBe(112);
  });

  test('J4: dragging an item by its handle in Flat view saves the new order', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'Desktop Chrome', 'Mouse drag is checked on desktop only');
    await seedList(page, [seededItem('Alpha', 0), seededItem('Beta', 1), seededItem('Gamma', 2)]);
    await page.getByRole('radio', { name: 'Flat' }).click();

    await mouseDrag(
      page,
      page.getByRole('button', { name: 'Reorder Alpha', exact: true }),
      page.getByRole('button', { name: 'Reorder Gamma', exact: true }),
    );

    await expect.poll(() => itemOrder(page)).toEqual(['Beta', 'Gamma', 'Alpha']);
    await page.reload();
    await expect.poll(() => itemOrder(page)).toEqual(['Beta', 'Gamma', 'Alpha']);
  });
});

async function itemOrder(page: Page): Promise<string[]> {
  const labels = await page
    .getByRole('button', { name: /^Reorder / })
    .evaluateAll((elements) => elements.map((element) => element.getAttribute('aria-label') ?? ''));
  return labels.map((label) => label.replace('Reorder ', ''));
}

/** Presses on the first handle and moves in steps to just below the second, then releases. */
async function mouseDrag(
  page: Page,
  from: ReturnType<Page['getByRole']>,
  to: ReturnType<Page['getByRole']>,
): Promise<void> {
  const fromBox = await from.boundingBox();
  const toBox = await to.boundingBox();
  if (fromBox === null || toBox === null) {
    throw new Error('mouseDrag: both handles must be visible');
  }
  const start = { x: fromBox.x + fromBox.width / 2, y: fromBox.y + fromBox.height / 2 };
  const end = { x: toBox.x + toBox.width / 2, y: toBox.y + toBox.height + 10 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  for (let step = 1; step <= 15; step += 1) {
    const progress = step / 15;
    await page.mouse.move(
      start.x + (end.x - start.x) * progress,
      start.y + (end.y - start.y) * progress,
    );
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
}

/** Presses, holds past the touch delay, moves below the target and lets go, with real touch events. */
async function touchDrag(
  page: Page,
  from: ReturnType<Page['getByRole']>,
  to: ReturnType<Page['getByRole']>,
): Promise<void> {
  const fromBox = await from.boundingBox();
  const toBox = await to.boundingBox();
  if (fromBox === null || toBox === null) {
    throw new Error('touchDrag: both handles must be visible');
  }
  const client = await page.context().newCDPSession(page);
  const start = { x: fromBox.x + fromBox.width / 2, y: fromBox.y + fromBox.height / 2 };
  const end = { x: toBox.x + toBox.width / 2, y: toBox.y + toBox.height + 10 };
  const send = (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    point?: { x: number; y: number },
  ): Promise<unknown> =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] });

  await send('touchStart', start);
  await page.waitForTimeout(300);
  for (let step = 1; step <= 10; step += 1) {
    const progress = step / 10;
    await send('touchMove', {
      x: start.x + (end.x - start.x) * progress,
      y: start.y + (end.y - start.y) * progress,
    });
    await page.waitForTimeout(30);
  }
  await send('touchEnd');
}

async function buildDinnerLibrary(page: Page): Promise<void> {
  await createSection(page, 'Dinner');
  await addSubsection(page, 'Dinner', 'Risotto', ['Rice', 'Chicken stock', 'Parmesan']);
  await addSubsection(page, 'Dinner', 'Pasta', ['Spaghetti', 'Parmesan']);
}

function quantityOf(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `Decrease quantity of ${name}` }).locator('..');
}

test.describe('library picker', () => {
  test('J2: Add next to Risotto adds three items', async ({ page }) => {
    await page.clock.setFixedTime(FIXED_NOON);
    await buildDinnerLibrary(page);
    await createList(page);
    await openPicker(page);

    await page.getByRole('button', { name: /^Dinner/ }).click();
    await page.getByRole('button', { name: 'Add Risotto', exact: true }).click();

    await expect(page.getByRole('status')).toHaveText('Added 3 from Risotto');
    for (const name of ['Rice', 'Chicken stock', 'Parmesan']) {
      await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
      await expect(quantityOf(page, name)).toHaveText('1');
    }
  });

  test('J3: merging Parmesan offers +1', async ({ page }) => {
    await page.clock.setFixedTime(FIXED_NOON);
    await buildDinnerLibrary(page);
    await createList(page);
    await openPicker(page);
    await page.getByRole('button', { name: /^Dinner/ }).click();
    await page.getByRole('button', { name: 'Add Risotto', exact: true }).click();

    await page.getByRole('button', { name: /^Pasta/ }).click();
    await page.getByRole('button', { name: 'Add Parmesan', exact: true }).click();

    await expect(page.getByRole('status')).toContainText(
      'Parmesan is already on the list (from Risotto)',
    );
    await expect(quantityOf(page, 'Parmesan')).toHaveText('1');
    await expect(
      page.getByRole('button', { name: 'Parmesan', exact: true }).locator('..'),
    ).toContainText('Risotto, Pasta');
    await page.getByRole('status').getByRole('button', { name: '+1' }).click();
    await expect(quantityOf(page, 'Parmesan')).toHaveText('2');
  });

  test('lays out 720 px, 24 px and 400 px at 1280 px and centres the toast over the list', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'Desktop Chrome', 'Layout is checked on desktop only');
    await page.setViewportSize({ width: 1280, height: 820 });
    await page.clock.setFixedTime(FIXED_NOON);
    await buildDinnerLibrary(page);
    await createList(page);
    await openPicker(page);
    await page.getByRole('button', { name: /^Dinner/ }).click();
    await page.getByRole('button', { name: 'Add Risotto', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Added 3 from Risotto');

    // The list column is the toast anchor (PLAN §8.6 #5); the library column is the complementary landmark.
    const listBox = await page.locator('[data-toast-anchor]').last().boundingBox();
    const libraryBox = await page
      .getByRole('complementary', { name: 'Add from library' })
      .boundingBox();
    const toastBox = await page.getByRole('status').boundingBox();

    expect(listBox?.width).toBe(720);
    expect(libraryBox?.width).toBe(400);
    expect((libraryBox?.x ?? 0) - ((listBox?.x ?? 0) + (listBox?.width ?? 0))).toBe(24);
    const toastCentre = (toastBox?.x ?? 0) + (toastBox?.width ?? 0) / 2;
    expect(Math.abs(toastCentre - ((listBox?.x ?? 0) + (listBox?.width ?? 0) / 2))).toBeLessThan(2);
  });
});

test.describe('archive', () => {
  test('J6: Duplicate as new list from the Archive opens a copy with the same items', async ({
    page,
  }) => {
    await page.clock.setFixedTime(FIXED_NOON);
    const name = await createList(page);
    for (const item of ['Batteries', 'Tape']) {
      await page.getByRole('textbox', { name: 'Add an item' }).fill(item);
      await page.keyboard.press('Enter');
      await expect(page.getByRole('button', { name: item, exact: true })).toBeVisible();
    }

    await page.getByRole('button', { name: `More actions for ${name}`, exact: true }).click();
    await page.getByRole('menuitem', { name: 'Archive' }).click();
    await expect(page.getByRole('status')).toContainText('List archived');

    await page.goto('/archive');
    await expect(
      page.getByRole('link', { name: `${name} Archived 9 Dec 2026 · 2 items` }),
    ).toBeVisible();
    await page.getByRole('button', { name: `More actions for ${name}`, exact: true }).click();
    await page.getByRole('menuitem', { name: 'Duplicate as new list' }).click();

    await expect(page.getByRole('status')).toHaveText(`Made a new list from ${name}`);
    await expect(page.getByRole('button', { name: 'Batteries', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tape', exact: true })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Add an item' })).toBeVisible();
  });

  test('J6: an archived list opens read-only and Restore makes it active', async ({ page }) => {
    await page.clock.setFixedTime(FIXED_NOON);
    const name = await createList(page);
    await page.getByRole('textbox', { name: 'Add an item' }).fill('Batteries');
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: `More actions for ${name}`, exact: true }).click();
    await page.getByRole('menuitem', { name: 'Archive' }).click();
    await expect(page.getByRole('status')).toContainText('List archived');

    await page.goto('/archive');
    await page.getByRole('link', { name: new RegExp(`^${name}`) }).click();

    await expect(page.getByText('Archived 9 Dec 2026', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Batteries' })).toHaveCount(0);
    await expect(page.getByRole('textbox', { name: 'Add an item' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Start shopping' })).toHaveCount(0);

    await page.getByRole('button', { name: `More actions for ${name}`, exact: true }).click();
    await page.getByRole('menuitem', { name: 'Restore' }).click();
    await expect(page.getByRole('status')).toHaveText(`Restored ${name}`);
    await expect(page.getByRole('textbox', { name: 'Add an item' })).toBeVisible();
  });
});
