import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';

import lzString from 'lz-string';
import QRCode from 'qrcode';

/** A share code for an envelope, built the way the encoder does (lz-string is CommonJS, so a default import). */
const codeFor = (envelope: object): string =>
  `1.${lzString.compressToEncodedURIComponent(JSON.stringify(envelope))}`;
const listCode = codeFor({ v: 1, t: 'list', d: { n: 'Shopping 9 Dec', i: [['Milk', 2]] } });
const sectionCode = codeFor({ v: 1, t: 'section', d: { n: 'Dinner', i: [['Rice']], s: [] } });

import { startGuards } from './helpers/guards';
import { captureCopiedText, copyShareLink } from './helpers/share';
import { seedDatabase } from './helpers/seed';
import { addSubsection, createSection, sectionLinks } from './helpers/library';
import { createList, openPicker } from './helpers/lists';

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

/** Dinner with Risotto (3 items) and Pasta (2 items). */
async function seedDinnerWithTwoSubsections(page: Page): Promise<void> {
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
      item('it-parmesan', 'sub-risotto', 'Parmesan', 2),
      item('it-spaghetti', 'sub-pasta', 'Spaghetti', 0),
      item('it-parmesan-2', 'sub-pasta', 'Parmesan', 1),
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

  test('J7: a shared section opens on another device and imports', async ({
    page,
    browser,
    baseURL,
  }) => {
    await captureCopiedText(page);
    await seedDinnerWithTwoSubsections(page);
    await page.goto('/library/sec-dinner');
    const link = await copyShareLink(page, 'More actions for Dinner');

    // A fresh context is another device. It is not the test's own `context`, so the guard is
    // attached to it here: console errors, CSP violations and other-origin requests fail the test.
    const origin = new URL(baseURL ?? page.url()).origin;
    const otherDevice = await browser.newContext({
      baseURL: origin,
      ...(page.viewportSize() === null ? {} : { viewport: page.viewportSize() }),
    });
    const guards = await startGuards(otherDevice, origin);
    const other = await otherDevice.newPage();

    await other.goto(link);
    await expect(other.getByText('Section', { exact: true })).toBeVisible();
    await expect(other.getByRole('heading', { name: 'Dinner', level: 1 })).toBeVisible();
    await expect(other.getByText('2 subsections \u00b7 5 items')).toBeVisible();
    await expect(other.getByText('Using Listo from your home screen?')).toBeVisible();
    await expect(
      other.getByRole('button', { name: 'Copy code for the installed app' }),
    ).toBeVisible();
    await other.getByRole('button', { name: 'Import here' }).click();
    await other.getByRole('button', { name: 'Add to library' }).click();
    await expect(other.getByRole('status')).toContainText('Added Dinner to the library');
    await expect(other).toHaveURL(/\/library\/[\w-]+$/);

    await other.goto(link);
    await other.getByRole('button', { name: 'Import here' }).click();
    await expect(other.getByText('You already have a section called Dinner.')).toBeVisible();
    await expect(other.getByRole('button', { name: 'Merge' })).toBeVisible();
    await expect(other.getByRole('button', { name: 'Replace' })).toBeVisible();
    await expect(other.getByRole('button', { name: 'Keep both' })).toBeVisible();

    await guards.assertClean({ allowConsoleErrors: false });
    await otherDevice.close();
  });

  test("J7: an imported list groups items under sections the recipient doesn't have", async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date('2026-12-09T12:00:00'));
    await captureCopiedText(page);
    await createSection(page, 'Dinner');
    await addSubsection(page, 'Dinner', 'Risotto', ['Rice', 'Parmesan']);
    const listName = await createList(page);
    await openPicker(page);
    await page.getByRole('button', { name: /^Dinner/ }).click();
    await page.getByRole('button', { name: 'Add Risotto', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Added 2 from Risotto');
    await page.goto('/');
    const link = await copyShareLink(page, `More actions for ${listName}`);

    // The recipient has none of the sender's sections: deleting all data makes this device that recipient.
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Delete all data' }).click();
    const dialog = page.getByRole('alertdialog');
    await dialog.getByLabel('Type delete').fill('DELETE');
    await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByText('All data deleted')).toBeVisible();

    await page.goto(link);
    await expect(page.getByRole('heading', { name: listName, level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Import here' }).click();
    await page.getByRole('button', { name: 'Save as new list' }).click();

    await expect(page.getByRole('heading', { name: 'Dinner', level: 2 })).toBeVisible();
    const group = page.getByRole('heading', { name: 'Dinner', level: 2 }).locator('..');
    await expect(group.getByRole('button', { name: 'Rice', exact: true })).toBeVisible();
    await expect(group.getByRole('button', { name: 'Parmesan', exact: true })).toBeVisible();

    await page.goto('/library');
    await expect(sectionLinks(page)).toHaveCount(0);
  });

  test('an opened link clears its hash and Back still works', async ({ page }) => {
    await page.goto('/library');
    await page.goto(`/import#${listCode}`);

    await expect(page.getByRole('heading', { name: 'Shopping 9 Dec', level: 1 })).toBeVisible();
    expect(await page.evaluate(() => window.location.hash)).toBe('');

    await page.goBack();
    await expect(page).toHaveURL(/\/library$/);
  });

  test('a second code opened on the Import page replaces the preview', async ({ page }) => {
    await page.goto(`/import#${listCode}`);
    await expect(page.getByRole('heading', { name: 'Shopping 9 Dec', level: 1 })).toBeVisible();

    await page.evaluate((code) => {
      window.location.hash = code;
    }, sectionCode);

    await expect(page.getByRole('heading', { name: 'Dinner', level: 1 })).toBeVisible();
    expect(await page.evaluate(() => window.location.hash)).toBe('');
  });

  test('a pasted code shows a preview and Back returns to the input page', async ({ page }) => {
    await page.goto('/import');
    await page.getByRole('textbox', { name: 'Paste code' }).fill(listCode);
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('Shopping 9 Dec', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Back' }).click();

    await expect(page.getByRole('textbox', { name: 'Paste code' })).toBeVisible();
    await expect(page).toHaveURL(/\/import$/);
  });

  test.describe('J11: a QR picture', () => {
    // A 1 x 1 pixel PNG with no QR code in it.
    const blankPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );

    // Headless Chromium has a BarcodeDetector whose detect() never answers (checked on macOS), so
    // every project takes the worker path, the one WebKit always uses.
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        Reflect.deleteProperty(window, 'BarcodeDetector');
      });
    });

    async function uploadImage(
      page: Page,
      file: { name: string; mimeType: string; buffer: Buffer },
    ): Promise<void> {
      await page.goto('/import');
      await page.locator('input[accept="image/*"]').setInputFiles(file);
    }

    const qrPicture = async (text: string): Promise<Buffer> =>
      QRCode.toBuffer(text, { errorCorrectionLevel: 'M', margin: 4, scale: 6 });

    test('a picture of a share link shows the preview', async ({ page }) => {
      const buffer = await qrPicture(`https://listo.example/import#${listCode}`);

      await uploadImage(page, { name: 'code.png', mimeType: 'image/png', buffer });

      await expect(page.getByRole('heading', { name: 'Shopping 9 Dec', level: 1 })).toBeVisible();
      await expect(page.getByText('List', { exact: true }).first()).toBeVisible();
      await expect(page.getByText(/1 item/).first()).toBeVisible();
    });

    test('a QR of "hello" is not a Listo code', async ({ page }) => {
      const buffer = await qrPicture('hello');

      await uploadImage(page, { name: 'hello.png', mimeType: 'image/png', buffer });

      await expect(page.getByRole('alert')).toHaveText("This QR code isn't a Listo code.");
    });

    test('a picture without a QR code says none was found', async ({ page }) => {
      await uploadImage(page, { name: 'blank.png', mimeType: 'image/png', buffer: blankPng });

      await expect(page.getByRole('alert')).toHaveText('No QR code found in this picture.');
    });

    test('a file of random bytes named x.png says none was found', async ({ page }) => {
      const buffer = Buffer.from(
        Array.from({ length: 300 }, (_unused, index) => (index * 37) % 256),
      );

      await uploadImage(page, { name: 'x.png', mimeType: 'image/png', buffer });

      await expect(page.getByRole('alert')).toHaveText('No QR code found in this picture.');
    });
  });
});
