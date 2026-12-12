import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';

import { captureCopiedText, copyShareLink } from './helpers/share';
import { seedDatabase } from './helpers/seed';

const TIME = 1_765_450_800_000;

function record<T extends object>(fields: T): T & { createdAt: number; updatedAt: number } {
  return { ...fields, createdAt: TIME, updatedAt: TIME };
}

/** Dinner with Risotto (2 items) and a list of three items, one of them ticked. */
async function seedDinnerAndList(page: Page): Promise<void> {
  const item = (id: string, name: string, order: number) =>
    record({ id, sectionId: 'sec-dinner', subsectionId: 'sub-risotto', name, order });
  const listItem = (id: string, name: string, order: number, checked: boolean) =>
    record({
      id,
      listId: 'list-weekly',
      name,
      nameKey: name.toLowerCase(),
      quantity: 1,
      checked,
      sources: [],
      order,
    });
  await seedDatabase(page, {
    sections: [record({ id: 'sec-dinner', name: 'Dinner', order: 0 })],
    subsections: [
      record({ id: 'sub-risotto', sectionId: 'sec-dinner', name: 'Risotto', order: 0 }),
    ],
    items: [item('it-rice', 'Rice', 0), item('it-parmesan', 'Parmesan', 1)],
    lists: [record({ id: 'list-weekly', name: 'Weekly', status: 'active', order: 0 })],
    listItems: [
      listItem('li-milk', 'Milk', 0, false),
      listItem('li-eggs', 'Eggs', 1, false),
      listItem('li-bread', 'Bread', 2, true),
    ],
  });
}

test.describe('sharing', () => {
  test('share sheet: copy a section link', async ({ page }) => {
    await captureCopiedText(page);
    await seedDinnerAndList(page);
    await page.goto('/library/sec-dinner');

    const link = await copyShareLink(page, 'More actions for Dinner');

    const origin = new URL(page.url()).origin;
    expect(link.startsWith(`${origin}/import#1.`)).toBe(true);
    const sheet = page.getByRole('dialog', { name: 'Share Dinner' });
    await expect(sheet.getByText('1 subsection · 2 items')).toBeVisible();
  });

  test('share sheet: a list with ticked items offers only unticked items and a full-screen QR', async ({
    page,
  }) => {
    await seedDinnerAndList(page);
    await page.goto('/');

    await page.getByRole('button', { name: 'More actions for Weekly' }).click();
    await page.getByRole('menuitem', { name: 'Share' }).click();

    const sheet = page.getByRole('dialog', { name: 'Share Weekly' });
    await expect(sheet.getByText('2 items')).toBeVisible();
    const onlyUnticked = sheet.getByRole('checkbox', { name: 'Only unticked items' });
    await expect(onlyUnticked).toBeChecked();
    await onlyUnticked.uncheck();
    await expect(sheet.getByText('3 items')).toBeVisible();

    await sheet.getByRole('button', { name: 'Show QR code full screen' }).click();
    const qr = page.getByRole('dialog', { name: 'QR code' });
    await expect(qr).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(qr).toBeHidden();
    await expect(sheet).toBeVisible();

    await sheet.getByRole('button', { name: 'Close' }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByRole('button', { name: 'More actions for Weekly' })).toBeFocused();
  });
});
