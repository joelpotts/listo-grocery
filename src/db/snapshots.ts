import { DATA_TABLES, db } from '@/db/schema';
import type { DataTableName } from '@/db/schema';
import { assertNever } from '@/domain/assertNever';
import type { ID, LibraryItem, ListItem, Section, ShoppingList, Subsection } from '@/domain/types';

export type TablesPartial = Partial<{
  sections: Section[];
  subsections: Subsection[];
  items: LibraryItem[];
  lists: ShoppingList[];
  listItems: ListItem[];
}>;

export type TablesIds = Partial<Record<DataTableName, ID[]>>;

/** What an undo puts back (`put`) and takes away (`remove`), PLAN §6.5. */
export interface Snapshot {
  label: string;
  put: TablesPartial;
  remove?: TablesIds;
}

/** Tables that have at least one record in `records`, in `DATA_TABLES` order. */
function nonEmptyTables(
  records: Partial<Record<DataTableName, readonly unknown[]>>,
): DataTableName[] {
  return DATA_TABLES.filter((table) => (records[table]?.length ?? 0) > 0);
}

/**
 * Restores a snapshot in one transaction over the tables it touches: deletes `remove`, then
 * puts `put`. On any failure nothing changes and the error is rethrown. An empty snapshot is a no-op.
 */
export async function restoreSnapshot(snapshot: Snapshot): Promise<void> {
  const remove = snapshot.remove ?? {};
  const removeTables = nonEmptyTables(remove);
  const putTables = nonEmptyTables(snapshot.put);
  const touched = DATA_TABLES.filter(
    (table) => removeTables.includes(table) || putTables.includes(table),
  );
  if (touched.length === 0) {
    return;
  }

  await db.transaction(
    'rw',
    touched.map((table) => db[table]),
    async () => {
      for (const table of removeTables) {
        await db[table].bulkDelete(remove[table] ?? []);
      }
      await putAll(snapshot.put, putTables);
    },
  );
}

/** Puts each table's records back, one table at a time (the union types differ per table). */
async function putAll(put: TablesPartial, tables: readonly DataTableName[]): Promise<void> {
  for (const table of tables) {
    switch (table) {
      case 'sections':
        await db.sections.bulkPut(put.sections ?? []);
        break;
      case 'subsections':
        await db.subsections.bulkPut(put.subsections ?? []);
        break;
      case 'items':
        await db.items.bulkPut(put.items ?? []);
        break;
      case 'lists':
        await db.lists.bulkPut(put.lists ?? []);
        break;
      case 'listItems':
        await db.listItems.bulkPut(put.listItems ?? []);
        break;
      default:
        assertNever(table);
    }
  }
}
