import type { Page } from '@playwright/test';

const LIST_PATH = /\/lists\/([^/]+)$/;

/**
 * Creates a list from the Lists screen and returns its name. From any page it opens `/`, taps New
 * list (bottom bar, page header or empty state), waits for the build mode, leaves the name field
 * with Escape and reads the name back from the Lists screen, where the test is left.
 */
export async function createList(page: Page): Promise<string> {
  await page.goto('/');
  await page.getByRole('button', { name: 'New list' }).click();
  await page.waitForURL(LIST_PATH);
  const id = LIST_PATH.exec(new URL(page.url()).pathname)?.[1];
  if (id === undefined) {
    throw new Error('createList: the new list has no id in its URL');
  }
  await page.keyboard.press('Escape');

  await page.goto('/');
  const text = await page.locator(`a[href="/lists/${id}"]`).first().innerText();
  return text.split('\n')[0]?.trim() ?? '';
}
