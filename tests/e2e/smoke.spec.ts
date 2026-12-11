import { expect, test } from '@playwright/test';

test('shows the Lists heading and the Listo title without console errors', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });

  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Lists' })).toBeVisible();
  await expect(page).toHaveTitle('Listo');
  expect(consoleErrors).toEqual([]);
});
