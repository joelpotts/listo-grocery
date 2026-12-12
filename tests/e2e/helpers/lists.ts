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

const WIDE_VIEWPORT_PX = 1024;

/**
 * On a list's build page: makes sure the library picker is showing. From 1024 px the column is
 * open already, so it only waits for the search box; below that it taps the header **Add from
 * library** (the first button of that name; an empty list's empty state has a second one) and waits
 * for the sheet.
 */
export async function openPicker(page: Page): Promise<void> {
  const width = page.viewportSize()?.width ?? 0;
  if (width < WIDE_VIEWPORT_PX) {
    await page.getByRole('button', { name: 'Add from library' }).first().click();
    await page.getByRole('dialog', { name: 'Add from library' }).waitFor();
  }
  await page.getByRole('searchbox', { name: 'Search your library' }).waitFor();
}
