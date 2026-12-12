import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

/** The sections card's links, in order (each link's text is the name, the note and the count). */
export function sectionLinks(page: Page): Locator {
  return page.getByRole('list', { name: 'Sections' }).getByRole('link');
}

/** From any page: opens the Library, adds a section through the sheet and waits for its row. */
export async function createSection(page: Page, name: string): Promise<void> {
  await page.goto('/library');
  await page.getByRole('button', { name: 'Add section' }).click();
  const sheet = page.getByRole('dialog', { name: 'New section' });
  await sheet.getByRole('textbox', { name: 'Name' }).fill(name);
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toBeHidden();
  await expect(sectionLinks(page).filter({ hasText: name })).toHaveCount(1);
  await expect(page).toHaveURL(/\/library$/);
}

/**
 * From any page: opens the section from the Library, adds a subsection through the sheet and types
 * each item into its "Add item to <subsection>" input with Enter. Ends on `/library/:sectionId`
 * with the subsection expanded.
 */
export async function addSubsection(
  page: Page,
  sectionName: string,
  subsectionName: string,
  itemNames: string[],
): Promise<void> {
  await page.goto('/library');
  await sectionLinks(page).filter({ hasText: sectionName }).click();
  await page.getByRole('button', { name: 'Add subsection' }).click();
  const sheet = page.getByRole('dialog', { name: 'New subsection' });
  await sheet.getByRole('textbox', { name: 'Name' }).fill(subsectionName);
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toBeHidden();

  const input = page.getByRole('textbox', { name: `Add item to ${subsectionName}` });
  await expect(input).toBeFocused();
  for (const name of itemNames) {
    await input.fill(name);
    await input.press('Enter');
    await expect(input).toHaveValue('');
  }
  await expect(page).toHaveURL(/\/library\/[^/]+$/);
}
