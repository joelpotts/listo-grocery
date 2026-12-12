import type { Page } from '@playwright/test';

/** Records in the PLAN §5.1 shapes, per table. */
export interface SeedData {
  sections?: Record<string, unknown>[];
  subsections?: Record<string, unknown>[];
  items?: Record<string, unknown>[];
  lists?: Record<string, unknown>[];
  listItems?: Record<string, unknown>[];
}

/**
 * Writes records into the app's own IndexedDB (`listo`), then reloads so the app shows them.
 * Opens the database without a version, so it uses the schema the app created. Idempotent: `put`.
 */
export async function seedDatabase(page: Page, data: SeedData): Promise<void> {
  await page.goto('/');
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.evaluate(
    async (tables) => {
      // The app creates the database on its first query: opening it first would create an empty one.
      for (let attempt = 0; attempt < 50; attempt += 1) {
        if ((await indexedDB.databases()).some((info) => info.name === 'listo')) {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('listo');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const names = Object.keys(tables);
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(names, 'readwrite');
        for (const [name, records] of Object.entries(tables)) {
          records.forEach((record) => transaction.objectStore(name).put(record));
        }
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
      database.close();
    },
    data as Record<string, Record<string, unknown>[]>,
  );
  await page.reload();
}
