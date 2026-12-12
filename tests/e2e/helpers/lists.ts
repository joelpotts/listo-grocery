import type { Page } from '@playwright/test';

/**
 * Creates a list from the Lists screen and returns its name. From any page it opens `/`, taps New
 * list (bottom bar, page header or empty state), keeps the generated name with Done in the name
 * field that build mode opens for a new list, and reads the name from the page heading, where the
 * test is left. Done rather than Escape: with a frozen clock (`page.clock.setFixedTime`) Vue skips
 * the second of two nested listeners for one event, so Escape on the field is not reliable.
 */
export async function createList(page: Page): Promise<string> {
  await page.goto('/');
  await page.getByRole('button', { name: 'New list' }).click();
  await page.getByRole('button', { name: 'Done' }).click();

  const heading = page.getByRole('heading', { level: 1 });
  await heading.waitFor();
  return (await heading.innerText()).trim();
}
