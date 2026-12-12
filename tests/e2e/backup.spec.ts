import { readFileSync, writeFileSync } from 'node:fs';

import { expect, test } from './fixtures';
import type { Page, TestInfo } from '@playwright/test';

import { seedDatabase } from './helpers/seed';

const backupV1 = JSON.parse(readFileSync('tests/fixtures/backup-v1.json', 'utf8')) as {
  data: Tables;
};
const TABLES = ['sections', 'subsections', 'items', 'lists', 'listItems'] as const;
const SUMMARY = 'Backup from 9 Dec 2026: 3 sections, 2 subsections, 7 items, 2 lists.';

type Tables = Record<(typeof TABLES)[number], { id: string }[]>;

/** The five tables of a saved backup file, sorted by id. */
function readTables(path: string): Tables {
  const data = JSON.parse(readFileSync(path, 'utf8')).data as Tables;
  const sorted = {} as Tables;
  for (const table of TABLES) {
    sorted[table] = [...data[table]].sort((a, b) => a.id.localeCompare(b.id));
  }
  return sorted;
}

/** Settings → Export backup, saved as `name` in the test's output folder. */
async function exportTo(page: Page, testInfo: TestInfo, name: string): Promise<string> {
  await page.goto('/settings');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  const file = await download;
  const path = testInfo.outputPath(name);
  await file.saveAs(path);
  return path;
}

/** Settings → Import backup with `path`; lands on /import. */
async function importBackupFile(page: Page, path: string): Promise<void> {
  await page.goto('/settings');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import backup' }).click();
  await (await chooser).setFiles(path);
  await expect(page).toHaveURL(/\/import$/);
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-09T12:00:00'));
  // Every export downloads instead of opening a share sheet.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
  });
  await seedDatabase(page, backupV1.data);
});

test('Backup: export, then Replace all my data saves an automatic backup first', async ({
  page,
}, testInfo) => {
  const first = await exportTo(page, testInfo, 'first.json');
  // Change the data, so Replace is not a no-op: it must remove this section again.
  await seedDatabase(page, {
    sections: [
      {
        id: 'sec-extra',
        name: 'Garden',
        order: 3,
        createdAt: 1793534400000,
        updatedAt: 1793534400000,
      },
    ],
  });

  await importBackupFile(page, first);
  await expect(page.getByText(SUMMARY)).toBeVisible();
  await page.getByRole('button', { name: 'Replace all my data' }).click();
  await expect(page.getByRole('alertdialog')).toContainText(
    'Your 4 sections and 2 lists will be deleted.',
  );
  const autoDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Replace', exact: true }).click();
  const autoFile = await autoDownload;
  await autoFile.saveAs(testInfo.outputPath('auto.json'));
  await expect(page.getByText('Backup restored')).toBeVisible();
  await expect(page).toHaveURL(/\/$/);

  const after = await exportTo(page, testInfo, 'after.json');

  const expected = readTables(first);
  expect(readTables(after)).toEqual(expected);
  expect(readTables(after).sections.map((section) => section.id)).not.toContain('sec-extra');
  // The automatic backup holds the data as it was before Replace, the extra section included.
  const auto = readTables(testInfo.outputPath('auto.json'));
  expect(auto.sections.map((section) => section.id)).toContain('sec-extra');
});

test('Backup: the export is named for today', async ({ page }) => {
  await page.goto('/settings');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();

  expect((await download).suggestedFilename()).toBe('listo-backup-2026-12-09.json');
});

test('Backup: merging the same backup twice changes nothing', async ({ page }, testInfo) => {
  const first = await exportTo(page, testInfo, 'first.json');

  for (let round = 0; round < 2; round += 1) {
    await importBackupFile(page, first);
    await page.getByRole('button', { name: 'Merge' }).click();
    await expect(page.getByText('Backup merged')).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  }
  const after = await exportTo(page, testInfo, 'after.json');

  expect(readTables(after)).toEqual(readTables(first));
});

test('Backup: Choose a file on /import tells a backup from a share file', async ({
  page,
}, testInfo) => {
  const backupPath = await exportTo(page, testInfo, 'first.json');
  const sharePath = testInfo.outputPath('share.json');
  writeFileSync(sharePath, '{"v":1,"t":"section","d":{"n":"Garden","i":[["Seeds"]],"s":[]}}');

  await page.goto('/import');
  let chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a file' }).click();
  await (await chooser).setFiles(backupPath);
  await expect(page.getByRole('heading', { level: 1, name: 'Restore a backup' })).toBeVisible();
  await expect(page.getByText(SUMMARY)).toBeVisible();

  await page.getByRole('button', { name: 'Back' }).click();
  chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a file' }).click();
  await (await chooser).setFiles(sharePath);
  await expect(page.getByRole('heading', { level: 1, name: 'Garden' })).toBeVisible();
});
