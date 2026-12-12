import { createList } from './helpers/lists';
import { expect, test } from './fixtures';

const REMINDER = "You haven't backed up your lists in a while.";

test.describe('Settings', () => {
  test('Dark theme applies at once and survives a reload', async ({ page }) => {
    await page.goto('/settings');

    await page.getByRole('radio', { name: 'Dark' }).click();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate(() => localStorage.getItem('listo.theme'))).toBe('dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
  });

  test('Delete all data needs the typed word, then empties the app', async ({ page }) => {
    await createList(page);
    await page.goto('/settings');
    await page.getByRole('radio', { name: 'Dark' }).click();

    await page.getByRole('button', { name: 'Delete all data' }).click();
    const dialog = page.getByRole('alertdialog');
    const field = dialog.getByLabel('Type delete');
    await expect(field).toBeFocused();
    await expect(dialog.getByRole('button', { name: 'Delete', exact: true })).toBeDisabled();
    await field.fill(' DELETE ');
    await dialog.getByRole('button', { name: 'Delete', exact: true }).click();

    await expect(page).toHaveURL('/');
    await expect(page.getByText('All data deleted')).toBeVisible();
    await expect(page.getByText('Make a list, then add things from your library')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('listo.theme'))).toBeNull();
    expect(await page.locator('html').getAttribute('data-theme')).toBeNull();
  });
});

test.describe('Backup reminder', () => {
  test('shows after 30 days, can be dismissed and stays dismissed', async ({
    page,
    browserName,
  }, testInfo) => {
    await page.clock.setFixedTime(new Date('2026-12-09T12:00:00'));
    await createList(page);
    // createList ends on the new list's build page (LST-13); the banner lives on Lists.
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(REMINDER)).toHaveCount(0);

    await page.clock.setFixedTime(new Date('2027-01-09T12:00:00'));
    await page.reload();
    await expect(page.getByText(REMINDER)).toBeVisible();
    // WebKit injects a style element for screenshots, which the CSP blocks and the guard reports.
    if (browserName !== 'webkit') {
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        await page.screenshot({ path: testInfo.outputPath(`backup-reminder-${colorScheme}.png`) });
      }
    }

    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByText(REMINDER)).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(REMINDER)).toHaveCount(0);
  });
});
