import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { createList } from './helpers/lists';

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
