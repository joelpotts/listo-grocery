import Dexie from 'dexie';

import type { Backup, BackupData } from '@/domain/backupFormat';
import { now } from '@/db/clock';
import { recordFirstDataAt, requestPersistenceOnce } from '@/db/firstData';
import { newSection, nextOrder } from '@/db/importPlan';
import { mergeListItemsInto, mergeSectionInto } from '@/db/importRepo';
import type { ListItemInput } from '@/db/importRepo';
import { findSectionByName } from '@/db/libraryRepo';
import { findActiveListByName } from '@/db/listsRepo';
import { db } from '@/db/schema';
import type { LibraryItem, ListItem, Section, ShoppingList } from '@/domain/types';
import type { SharedLibItem, SharedSection } from '@/sharing/envelope';

export { countBackup, validateBackup } from '@/domain/backupFormat';
export type { Backup, BackupData } from '@/domain/backupFormat';

/** Replace all and Merge write the five data tables; `meta` is in the transaction but kept (PLAN §10.4). */
const ALL_TABLES = [db.sections, db.subsections, db.items, db.lists, db.listItems, db.meta];

// --- Export ---

/** Reads the five data tables into a backup (PLAN §10.1, P16). */
export async function buildBackup(): Promise<Backup> {
  const data = await db.transaction(
    'r',
    [db.sections, db.subsections, db.items, db.lists, db.listItems],
    async (): Promise<BackupData> => ({
      sections: await db.sections.toArray(),
      subsections: await db.subsections.toArray(),
      items: await db.items.toArray(),
      lists: await db.lists.toArray(),
      listItems: await db.listItems.toArray(),
    }),
  );
  return {
    app: 'listo',
    kind: 'backup',
    v: 1,
    exportedAt: now(),
    appVersion: __APP_VERSION__,
    data,
  };
}

const twoDigits = (value: number): string => String(value).padStart(2, '0');

/** "listo-backup-2026-12-09.json", from the local date (PLAN §10.1). */
export function backupFileName(date: Date): string {
  const day = `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
  return `listo-backup-${day}.json`;
}

/** The file text: pretty-printed JSON (PLAN §10.1). */
export function serializeBackup(b: Backup): string {
  return JSON.stringify(b, null, 2);
}

/** True when any of the five data tables holds a record. */
export async function hasAnyData(): Promise<boolean> {
  for (const table of [db.sections, db.subsections, db.items, db.lists, db.listItems]) {
    if ((await table.count()) > 0) {
      return true;
    }
  }
  return false;
}

function hasRecords(data: BackupData): boolean {
  return Object.values(data).some((records: unknown[]) => records.length > 0);
}

// --- Replace all my data (PLAN §10.4, D5) ---

/** `backupFailed`: the current data couldn't be saved first, so nothing changed. */
export type ReplaceOutcome = 'replaced' | 'backupFailed';

/**
 * Replaces every data table with the backup's records, ids included (PLAN §10.4 steps 2–3).
 * When there is data, `exportCurrent` must save it first; anything but `'saved'` stops here.
 * No snapshot, no Undo (D2). `meta` is kept; `firstDataAt` is set when unset.
 * @throws the transaction's error; Dexie rolls back, so every table is unchanged.
 */
export async function replaceAllData(
  b: Backup,
  exportCurrent: () => Promise<'saved' | 'cancelled' | 'failed'>,
): Promise<ReplaceOutcome> {
  if ((await hasAnyData()) && (await exportCurrent()) !== 'saved') {
    return 'backupFailed';
  }
  await db.transaction('rw', ALL_TABLES, async () => {
    await db.sections.clear();
    await db.subsections.clear();
    await db.items.clear();
    await db.lists.clear();
    await db.listItems.clear();
    await db.sections.bulkAdd(b.data.sections);
    await db.subsections.bulkAdd(b.data.subsections);
    await db.items.bulkAdd(b.data.items);
    await db.lists.bulkAdd(b.data.lists);
    await db.listItems.bulkAdd(b.data.listItems);
    // PLAN §10.4 step 3: firstDataAt is set in the same transaction as the data.
    if (hasRecords(b.data)) {
      await recordFirstDataAt();
    }
  });
  if (hasRecords(b.data)) {
    await requestPersistenceOnce();
  }
  return 'replaced';
}

// --- Merge (PLAN §10.5, P8, D14) ---

const byOrder = <T extends { order: number }>(records: readonly T[]): T[] =>
  [...records].sort((a, b) => a.order - b.order);

const toSharedItem = (item: LibraryItem): SharedLibItem =>
  item.note === undefined ? [item.name] : [item.name, item.note];

/** A backup section in the share shape, so LST-17's library merge can take it. */
function toSharedSection(section: Section, data: BackupData): SharedSection {
  const items = data.items.filter((item) => item.sectionId === section.id);
  const subsections = data.subsections.filter((sub) => sub.sectionId === section.id);
  return {
    n: section.name,
    ...(section.note === undefined ? {} : { o: section.note }),
    i: byOrder(items.filter((item) => item.subsectionId === null)).map(toSharedItem),
    s: byOrder(subsections).map((subsection) => ({
      n: subsection.name,
      ...(subsection.note === undefined ? {} : { o: subsection.note }),
      i: byOrder(items.filter((item) => item.subsectionId === subsection.id)).map(toSharedItem),
    })),
  };
}

/** Merges into the section of the same name, or adds it at the end; returns the records created. */
async function mergeOneSection(shared: SharedSection): Promise<number> {
  const clash = await findSectionByName(shared.n);
  if (clash !== null) {
    return (await mergeSectionInto(clash.id, shared)).created;
  }
  // A new section filled by the library merge keeps names, notes and relative order, with new ids.
  const section = newSection(
    { name: shared.n, note: shared.o },
    nextOrder(await db.sections.toArray()),
    now(),
  );
  await db.sections.add(section);
  return 1 + (await mergeSectionInto(section.id, shared)).created;
}

const toListItemInput = (item: ListItem): ListItemInput => ({
  name: item.name,
  quantity: item.quantity,
  ...(item.note === undefined ? {} : { note: item.note }),
  sources: item.sources,
});

/** D14: a list Merge adds keeps its ticks, so it is written here, not through the list merge. */
async function addActiveList(list: ShoppingList, items: readonly ListItem[]): Promise<number> {
  const time = now();
  const active = await db.lists.where('status').equals('active').toArray();
  const added: ShoppingList = {
    id: crypto.randomUUID(),
    name: list.name,
    status: 'active',
    order: nextOrder(active),
    createdAt: time,
    updatedAt: time,
  };
  const addedItems = byOrder(items).map((item, order): ListItem => ({
    ...item,
    id: crypto.randomUUID(),
    listId: added.id,
    order,
    createdAt: time,
    updatedAt: time,
  }));
  await db.lists.add(added);
  await db.listItems.bulkAdd(addedItems);
  return 1 + addedItems.length;
}

/** Merges into the active list of the same name (D7), or adds the list; returns the records created. */
async function mergeActiveList(list: ShoppingList, items: readonly ListItem[]): Promise<number> {
  const clash = await findActiveListByName(list.name);
  if (clash === null) {
    return addActiveList(list, items);
  }
  return (await mergeListItemsInto(clash.id, byOrder(items).map(toListItemInput))).added;
}

/** P8: an archived list is added as it is unless its id exists; a taken item id gets a new one. */
async function mergeArchivedList(list: ShoppingList, items: readonly ListItem[]): Promise<number> {
  if ((await db.lists.get(list.id)) !== undefined) {
    return 0;
  }
  const added: ListItem[] = [];
  for (const item of items) {
    const isTaken = (await db.listItems.get(item.id)) !== undefined;
    added.push(isTaken ? { ...item, id: crypto.randomUUID() } : item);
  }
  await db.lists.add(list);
  await db.listItems.bulkAdd(added);
  return 1 + added.length;
}

/**
 * Runs the steps one after the other and adds up what they created. Dexie follows its transaction
 * across native `await`s for a limited number of ticks only, so each step is started from a Dexie
 * promise made inside the transaction: every step runs in it, however deep the steps before were.
 */
function runInOrder(steps: readonly (() => Promise<number>)[]): Promise<number> {
  return steps.reduce<Promise<number>>(
    (total, step) => total.then(async (sum) => sum + (await step())),
    Dexie.Promise.resolve(0),
  );
}

/** Merges every section and list of the backup, in file order, and sets `firstDataAt` if it added any; returns the records created. */
function mergeAll(data: BackupData): Promise<number> {
  const sectionSteps = data.sections.map(
    (section) => () => mergeOneSection(toSharedSection(section, data)),
  );
  const listSteps = data.lists.map((list) => {
    const items = data.listItems.filter((item) => item.listId === list.id);
    return list.status === 'active'
      ? () => mergeActiveList(list, items)
      : () => mergeArchivedList(list, items);
  });
  // firstDataAt is set in the merge's own transaction; `then` on the Dexie promise stays in it.
  return runInOrder([...sectionSteps, ...listSteps]).then(async (created) => {
    if (created > 0) {
      await recordFirstDataAt();
    }
    return created;
  });
}

/**
 * Merges a validated backup into the current data in one transaction (PLAN §10.5): sections and
 * active lists by name, archived lists by id. Writes only what changes, so merging the same
 * backup twice changes nothing (P8, P21). Sets `firstDataAt` when something was added.
 * @throws the transaction's error; Dexie rolls back, so every table is unchanged.
 */
export async function mergeBackup(b: Backup): Promise<void> {
  const created = await db.transaction('rw', ALL_TABLES, () => mergeAll(b.data));
  if (created > 0) {
    await requestPersistenceOnce();
  }
}
