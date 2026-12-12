import { readFileSync } from 'node:fs';

import AxeBuilder from '@axe-core/playwright';

import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';

import { createList, openPicker } from './helpers/lists';
import { seedDatabase } from './helpers/seed';
import { captureCopiedText, copyShareLink } from './helpers/share';

const sampleBackup = JSON.parse(
  readFileSync('.claude/skills/run-app/fixtures/sample-backup.json', 'utf8'),
) as { data: Parameters<typeof seedDatabase>[1] };

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const REMINDER = "You haven't backed up your lists in a while.";
const PROJECTS = ['Desktop Chrome', 'Pixel 7'];

/** Fails on a serious or critical violation; the message names the rule and the failing nodes. */
async function expectNoSeriousViolations(page: Page): Promise<void> {
  // A scan in the middle of a transition (the tick animation, a sheet sliding in) reads blended colours.
  // Two frames first: a transition that was just triggered registers on the next frame.
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await page.waitForFunction(() => document.getAnimations().length === 0);
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const serious = results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => ({
      rule: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => node.target.join(' ')),
    }));
  expect(serious).toEqual([]);
}

async function waitForHeading(page: Page): Promise<void> {
  await page.getByRole('heading', { level: 1 }).first().waitFor();
}

/** Each view: a name and the steps that get the page into the state to scan. */
const VIEWS: { name: string; open: (page: Page) => Promise<void>; pixelOnly?: boolean }[] = [
  {
    name: 'Lists',
    open: async (page) => {
      await page.goto('/');
      await expect(page.getByRole('link', { name: 'Archive (1)' })).toBeVisible();
    },
  },
  {
    name: 'Lists with the backup reminder',
    open: async (page) => {
      await createList(page);
      await seedDatabase(page, sampleBackup.data);
      await page.clock.setFixedTime(new Date('2027-01-09T12:00:00'));
      await page.reload();
      await expect(page.getByText(REMINDER)).toBeVisible();
    },
  },
  {
    name: 'List build',
    open: async (page) => {
      await page.goto('/lists/list-active');
      await expect(page.getByRole('button', { name: 'Rice', exact: true })).toBeVisible();
    },
  },
  {
    name: 'List build with the picker open',
    open: async (page) => {
      await page.goto('/lists/list-active');
      await expect(page.getByRole('button', { name: 'Rice', exact: true })).toBeVisible();
      await openPicker(page);
    },
  },
  {
    name: 'Shopping',
    open: async (page) => {
      await page.goto('/lists/list-active/shop');
      await page.getByRole('button', { name: 'Rice' }).click();
      await expect(page.getByRole('list', { name: 'In cart' })).toBeVisible();
    },
  },
  {
    name: 'Archive',
    open: async (page) => {
      await page.goto('/archive');
      await waitForHeading(page);
    },
  },
  {
    name: 'Archived list',
    open: async (page) => {
      await page.goto('/lists/list-archived');
      await expect(page.getByText(/^Archived /)).toBeVisible();
    },
  },
  {
    name: 'Library',
    open: async (page) => {
      await page.goto('/library');
      await expect(page.getByRole('list', { name: 'Sections' })).toBeVisible();
    },
  },
  {
    name: 'Section',
    open: async (page) => {
      await page.goto('/library/sec-dinner');
      await page
        .getByRole('button', { name: /^Risotto/ })
        .first()
        .click();
      await expect(page.getByRole('textbox', { name: 'Add item to Risotto' })).toBeVisible();
    },
  },
  {
    name: 'Share sheet',
    open: async (page) => {
      await page.goto('/library');
      await page.getByRole('button', { name: 'More actions for Dinner' }).first().click();
      await page.getByRole('menuitem', { name: 'Share' }).click();
      await expect(page.getByRole('dialog', { name: 'Share Dinner' })).toBeVisible();
    },
  },
  {
    name: 'Import',
    open: async (page) => {
      await page.goto('/import');
      await waitForHeading(page);
    },
  },
  {
    name: 'Import preview of a share link',
    open: async (page) => {
      await page.goto('/library');
      const link = await copyShareLink(page, 'More actions for Dinner');
      await page.goto(link);
      await expect(page.getByRole('heading', { name: 'Dinner', level: 1 })).toBeVisible();
    },
  },
  {
    name: 'Backup preview',
    open: async (page) => {
      await page.goto('/settings');
      const chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: 'Import backup' }).click();
      await (await chooser).setFiles('tests/fixtures/backup-v1.json');
      await expect(page).toHaveURL(/\/import$/);
      await expect(page.getByText(/^Backup from /)).toBeVisible();
    },
  },
  {
    name: 'Settings',
    open: async (page) => {
      await page.goto('/settings');
      await waitForHeading(page);
    },
  },
  {
    name: 'Not found',
    open: async (page) => {
      await page.goto('/nope');
      await waitForHeading(page);
    },
  },
  {
    name: 'Navigation',
    pixelOnly: true,
    open: async (page) => {
      await page.goto('/');
      await page.getByRole('button', { name: 'Menu' }).click();
      await expect(page.getByRole('link', { name: 'Library' })).toBeVisible();
    },
  },
];

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`a11y: ${colorScheme}`, () => {
    test.use({ colorScheme });

    for (const view of VIEWS) {
      test(`J12: ${view.name} has no serious or critical axe violations`, async ({
        page,
      }, testInfo) => {
        test.skip(
          !PROJECTS.includes(testInfo.project.name),
          'axe runs on Desktop Chrome and Pixel 7',
        );
        test.skip(view.pixelOnly === true && testInfo.project.name !== 'Pixel 7', 'phone only');
        await page.clock.setFixedTime(new Date('2026-12-09T12:00:00'));
        await captureCopiedText(page);
        await seedDatabase(page, sampleBackup.data);

        await view.open(page);
        await page.emulateMedia({ colorScheme });

        await expectNoSeriousViolations(page);
      });
    }
  });
}
