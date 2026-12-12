import { DATA_TABLES, db } from '@/db/schema';
import type { DataTableName } from '@/db/schema';
import { assertNever } from '@/domain/assertNever';
import { nameKey } from '@/domain/normalize';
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

/** Thrown by `restoreSnapshot` when a restored record's name is now taken in its scope (PLAN D15). */
export class UndoConflictError extends Error {
  constructor(table: DataTableName) {
    super(`restoreSnapshot: ${table} name taken`);
    this.name = 'UndoConflictError';
  }
}

type NamedTable = 'sections' | 'subsections' | 'items' | 'listItems';

/** A record whose name must stay unique in its scope, with the records it competes with. */
interface Competition {
  table: NamedTable;
  key: string;
  findRivals: () => Promise<readonly { id: ID; name: string; nameKey?: string }[]>;
}

/** The name key a record is compared by: list items store theirs, the rest derive it. */
function keyOf(record: { name: string; nameKey?: string }): string {
  return record.nameKey ?? nameKey(record.name);
}

/** Every put record paired with the stored records in its scope (PLAN D15). */
function competitions(put: TablesPartial): Competition[] {
  const result: Competition[] = [];
  for (const record of put.sections ?? []) {
    result.push({
      table: 'sections',
      key: nameKey(record.name),
      findRivals: () => db.sections.toArray(),
    });
  }
  for (const record of put.subsections ?? []) {
    const findRivals = (): Promise<Subsection[]> =>
      db.subsections.where('sectionId').equals(record.sectionId).toArray();
    result.push({ table: 'subsections', key: nameKey(record.name), findRivals });
  }
  for (const record of put.items ?? []) {
    const findRivals = (): Promise<LibraryItem[]> =>
      db.items
        .where('sectionId')
        .equals(record.sectionId)
        .filter((other) => other.subsectionId === record.subsectionId)
        .toArray();
    result.push({ table: 'items', key: nameKey(record.name), findRivals });
  }
  for (const record of put.listItems ?? []) {
    const findRivals = (): Promise<ListItem[]> =>
      db.listItems.where('listId').equals(record.listId).toArray();
    result.push({ table: 'listItems', key: record.nameKey, findRivals });
  }
  return result;
}

/**
 * Throws `UndoConflictError` when a record in `put` has the same name key as another record in its
 * scope. Ignores the record itself, records `remove` deletes and other records of the same `put`.
 */
async function assertNoNameClash(snapshot: Snapshot): Promise<void> {
  const { put } = snapshot;
  const putIds = new Set<ID>(
    [put.sections, put.subsections, put.items, put.listItems].flatMap((records) =>
      (records ?? []).map((record) => record.id),
    ),
  );
  for (const { table, key, findRivals } of competitions(put)) {
    const removed = new Set(snapshot.remove?.[table] ?? []);
    const isTaken = (await findRivals()).some(
      (other) => !putIds.has(other.id) && !removed.has(other.id) && keyOf(other) === key,
    );
    if (isTaken) {
      throw new UndoConflictError(table);
    }
  }
}

/**
 * Restores a snapshot in one transaction over the tables it touches: checks for name clashes,
 * deletes `remove`, then puts `put`. On any failure nothing changes and the error is rethrown.
 * An empty snapshot is a no-op.
 * @throws UndoConflictError when a restored record's name is taken in its scope (PLAN D15).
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
      await assertNoNameClash(snapshot);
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
