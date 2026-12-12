import { expect, test } from './fixtures';

import { createList } from './helpers/lists';

const FIXED_NOON = new Date('2026-12-09T12:00:00');

test.describe('shopping', () => {
  test('J5: tick a list off and archive it from shopping mode', async ({ page }) => {
    await page.clock.setFixedTime(FIXED_NOON);
    const listName = await createList(page);
    for (const name of ['Rice', 'Milk', 'Eggs']) {
      await page.getByRole('textbox', { name: 'Add an item' }).fill(name);
      await page.keyboard.press('Enter');
      await expect(page.getByText(name, { exact: true })).toBeVisible();
    }

    await page.getByRole('link', { name: 'Start shopping' }).click();
    await expect(page.getByText('0 of 3')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Menu' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Rice' }).click();
    await page.getByRole('button', { name: 'Milk' }).click();

    await expect(page.getByText('2 of 3')).toBeVisible();
    const inCart = page.getByRole('list', { name: 'In cart' });
    await expect(inCart.getByRole('button')).toHaveCount(2);

    await page.getByRole('button', { name: 'Eggs' }).click();

    await expect(page.getByText('Everything is in the cart.')).toBeVisible();
    await expect(page).toHaveURL(/\/shop$/);

    await page.getByRole('button', { name: 'Finish & archive' }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('status')).toContainText('List archived');
    await expect(page.getByRole('link', { name: 'Archive (1)' })).toBeVisible();
    await expect(page.getByRole('link', { name: listName })).toHaveCount(0);
  });

  test('J6: a duplicate of a ticked archived list is unticked', async ({ page }) => {
    await page.clock.setFixedTime(FIXED_NOON);
    const listName = await createList(page);
    for (const name of ['Milk', 'Bread']) {
      await page.getByRole('textbox', { name: 'Add an item' }).fill(name);
      await page.keyboard.press('Enter');
      await expect(page.getByText(name, { exact: true })).toBeVisible();
    }
    await page.getByRole('link', { name: 'Start shopping' }).click();
    await expect(page.getByText('0 of 2')).toBeVisible();
    await page.getByRole('button', { name: 'Milk' }).click();
    await page.getByRole('button', { name: 'Bread' }).click();
    await expect(page.getByText('2 of 2')).toBeVisible();
    await page.getByRole('button', { name: 'Finish & archive' }).click();
    await expect(page.getByRole('status')).toContainText('List archived');

    await page.goto('/archive');
    await page.getByRole('link', { name: new RegExp(`^${listName}`) }).click();
    await page.getByRole('button', { name: `More actions for ${listName}`, exact: true }).click();
    await page.getByRole('menuitem', { name: 'Duplicate as new list' }).click();

    await expect(page.getByRole('status')).toHaveText(`Made a new list from ${listName}`);
    await expect(page.getByRole('button', { name: 'Milk', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Bread', exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Start shopping' }).click();
    await expect(page.getByText('0 of 2')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Milk' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(page.getByRole('button', { name: 'Bread' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });
});
