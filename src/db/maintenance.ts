import { db } from '@/db/schema';

/** How much data there is; the banners and the Replace confirm read it (PLAN §10.6). */
export interface DataCounts {
  /** All sections. */
  sections: number;
  /** All lists, active and archived. */
  lists: number;
}

/** Counts every section and every list, active or archived. */
export async function countData(): Promise<DataCounts> {
  const [sections, lists] = await Promise.all([db.sections.count(), db.lists.count()]);
  return { sections, lists };
}

/**
 * Empties all six tables in one transaction (PLAN §12.5): if any clear fails, none is applied.
 * @throws when IndexedDB refuses; the data is then unchanged.
 */
export async function deleteAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.sections, db.subsections, db.items, db.lists, db.listItems, db.meta],
    async () => {
      await Promise.all([
        db.sections.clear(),
        db.subsections.clear(),
        db.items.clear(),
        db.lists.clear(),
        db.listItems.clear(),
        db.meta.clear(),
      ]);
    },
  );
}
