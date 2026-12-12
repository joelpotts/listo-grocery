import Dexie from 'dexie';

import { now } from '@/db/clock';
import { findSectionByName, findSubsectionByName } from '@/db/libraryRepo';
import { findActiveListByName } from '@/db/listsRepo';
import { db } from '@/db/schema';
import {
  missingItems,
  nameKeysOf,
  newSection,
  newSubsection,
  nextOrder,
  planListMerge,
  planSectionMerge,
  toListItemInput,
} from '@/db/importPlan';
import type { LibraryInserts, ListItemInput, ListItemWrites } from '@/db/importPlan';
import type { Snapshot } from '@/db/snapshots';
import { firstFreeName } from '@/domain/naming';
import type {
  ID,
  ImportChoice,
  LibraryItem,
  ListItem,
  Section,
  ShoppingList,
  Subsection,
} from '@/domain/types';
import { validateName } from '@/domain/validation';
import type { ListEnvelope, SharedSection, SharedSubsection } from '@/sharing/envelope';

/** How many records an import inserted, in any table; the importer calls `noteFirstData` when > 0. */
export interface ImportCount {
  created: number;
}

/** A list item to merge or append; defined with the pure helpers, exported here for LST-20. */
export type { ListItemInput };

/** Where an imported subsection goes: an existing section, or a new one made in the same write. */
export type SubsectionTarget = { sectionId: ID } | { newSectionName: string };

const LIST_TABLES = [db.lists, db.listItems];
const LIBRARY_TABLES = [db.sections, db.subsections, db.items];

/**
 * Review decision 17: the choice made against `findClash`, adjusted to the clash found now.
 * With no clash every choice saves as new; a clash that appeared turns `new` into `keepBoth`.
 */
function actionFor(choice: ImportChoice, hasClash: boolean): ImportChoice {
  if (!hasClash) {
    return 'new';
  }
  return choice === 'new' ? 'keepBoth' : choice;
}

/** Throws unless a Dexie transaction is running (the merge helpers join their caller's). */
function requireTransaction(functionName: string): void {
  if (Dexie.currentTransaction === null) {
    throw new Error(`${functionName}: needs a transaction`);
  }
}

// --- List items ---

/** Merges inputs into a list inside the running transaction and returns what it wrote. */
async function writeListMerge(
  functionName: string,
  listId: ID,
  inputs: readonly ListItemInput[],
): Promise<ListItemWrites> {
  if ((await db.lists.get(listId)) === undefined) {
    throw new Error(`${functionName}: not found`);
  }
  const current = await db.listItems.where('listId').equals(listId).toArray();
  const writes = planListMerge(listId, current, inputs, now());
  if (writes.changed.length > 0) {
    await db.listItems.bulkPut(writes.changed);
  }
  if (writes.added.length > 0) {
    await db.listItems.bulkAdd(writes.added);
  }
  return writes;
}

/**
 * Merges items into a list by the list rules (PLAN §5.3, §9.6): quantity, checked state, name and
 * order of existing items never change; new names are appended unticked. Runs inside the caller's
 * transaction over `lists, listItems` and doesn't call `noteFirstData`.
 * @throws Error without a transaction, or when the list doesn't exist.
 */
export async function mergeListItemsInto(
  listId: ID,
  items: readonly ListItemInput[],
): Promise<{ added: number; changed: number }> {
  requireTransaction('mergeListItemsInto');
  const writes = await writeListMerge('mergeListItemsInto', listId, items);
  return { added: writes.added.length, changed: writes.changed.length };
}

// --- Library ---

/** Writes a library merge's inserts: subsections, then items; empty calls are skipped. */
async function writeLibraryInserts(inserts: LibraryInserts): Promise<void> {
  if (inserts.subsections.length > 0) {
    await db.subsections.bulkAdd(inserts.subsections);
  }
  if (inserts.items.length > 0) {
    await db.items.bulkAdd(inserts.items);
  }
}

/** Merges a shared section into a section inside the running transaction; returns the inserts. */
async function writeSectionMerge(
  functionName: string,
  sectionId: ID,
  shared: SharedSection,
): Promise<LibraryInserts> {
  if ((await db.sections.get(sectionId)) === undefined) {
    throw new Error(`${functionName}: not found`);
  }
  const current: LibraryInserts = {
    subsections: await db.subsections.where('sectionId').equals(sectionId).toArray(),
    items: await db.items.where('sectionId').equals(sectionId).toArray(),
  };
  const inserts = planSectionMerge(sectionId, current, shared, now());
  await writeLibraryInserts(inserts);
  return inserts;
}

/**
 * Merges a shared section into an existing section by the library rules (PLAN §9.6, P7): only
 * missing subsections and items are inserted, at the end; existing records are never written.
 * Runs inside the caller's transaction over `sections, subsections, items`; doesn't call `noteFirstData`.
 * @throws Error without a transaction, or when the section doesn't exist.
 */
export async function mergeSectionInto(
  sectionId: ID,
  d: SharedSection,
): Promise<{ created: number }> {
  requireTransaction('mergeSectionInto');
  const inserts = await writeSectionMerge('mergeSectionInto', sectionId, d);
  return { created: inserts.subsections.length + inserts.items.length };
}

/** Appends a subsection's missing items to it inside the running transaction. */
async function writeSubsectionMerge(
  subsection: Subsection,
  shared: SharedSubsection,
): Promise<LibraryItem[]> {
  const current = await db.items.where('subsectionId').equals(subsection.id).toArray();
  const container = { sectionId: subsection.sectionId, subsectionId: subsection.id };
  const items = missingItems(container, current, shared.i, now());
  if (items.length > 0) {
    await db.items.bulkAdd(items);
  }
  return items;
}

// --- Saving a list ---

type ListImportResult = { listId: ID; name: string; snapshot?: Snapshot } & ImportCount;

/** Adds a new active list and its items (PLAN §9.6: unticked, order 0…n−1). */
async function addList(
  name: string,
  order: number,
  inputs: readonly ListItemInput[],
): Promise<{ list: ShoppingList; items: ListItem[] }> {
  const time = now();
  const list: ShoppingList = {
    id: crypto.randomUUID(),
    name,
    status: 'active',
    order,
    createdAt: time,
    updatedAt: time,
  };
  await db.lists.add(list);
  const writes = await writeListMerge('saveListImport', list.id, inputs);
  return { list, items: writes.added };
}

/** Replace (PLAN §9.6, D2): swaps `old` for the import at its `order` and returns the undo. */
async function replaceList(
  old: ShoppingList,
  name: string,
  inputs: readonly ListItemInput[],
): Promise<ListImportResult> {
  const oldItems = await db.listItems.where('listId').equals(old.id).toArray();
  if (oldItems.length > 0) {
    await db.listItems.bulkDelete(oldItems.map((item) => item.id));
  }
  await db.lists.delete(old.id);
  const { list, items } = await addList(name, old.order, inputs);
  const snapshot: Snapshot = {
    label: old.name,
    put: { lists: [old], listItems: oldItems },
    remove: { lists: [list.id], listItems: items.map((item) => item.id) },
  };
  return { listId: list.id, name: list.name, snapshot, created: 1 + items.length };
}

/**
 * Saves a shared list (PLAN §9.6) in one transaction over `lists, listItems`, re-checking the
 * clash with the active lists (D7) first. Only `replace` returns a snapshot.
 */
export async function saveListImport(
  d: ListEnvelope['d'],
  choice: ImportChoice,
): Promise<ListImportResult> {
  const inputs = d.i.map(toListItemInput);
  return db.transaction('rw', LIST_TABLES, async (): Promise<ListImportResult> => {
    const clash = await findActiveListByName(d.n);
    const action = actionFor(choice, clash !== null);
    if (clash === null || action === 'new') {
      const active = await db.lists.where('status').equals('active').toArray();
      const { list, items } = await addList(d.n, nextOrder(active), inputs);
      return { listId: list.id, name: list.name, created: 1 + items.length };
    }
    if (action === 'merge') {
      const writes = await writeListMerge('saveListImport', clash.id, inputs);
      return { listId: clash.id, name: clash.name, created: writes.added.length };
    }
    if (action === 'replace') {
      return replaceList(clash, d.n, inputs);
    }
    const active = await db.lists.where('status').equals('active').toArray();
    const name = firstFreeName(d.n, nameKeysOf(active));
    const { list, items } = await addList(name, nextOrder(active), inputs);
    return { listId: list.id, name: list.name, created: 1 + items.length };
  });
}

// --- Saving a section ---

type SectionImportResult = { sectionId: ID; name: string; snapshot?: Snapshot } & ImportCount;

/** Adds a new section with its subsections and items (children at order 0…n−1). */
async function addSection(
  d: SharedSection,
  name: string,
  order: number,
): Promise<{ section: Section } & LibraryInserts> {
  const section = newSection({ name, note: d.o }, order, now());
  await db.sections.add(section);
  const inserts = await writeSectionMerge('saveSectionImport', section.id, d);
  return { section, ...inserts };
}

const sectionResult = (added: { section: Section } & LibraryInserts): SectionImportResult => ({
  sectionId: added.section.id,
  name: added.section.name,
  created: 1 + added.subsections.length + added.items.length,
});

/** Replace (PLAN §9.6, D2): swaps `old` and everything under it for the import at its `order`. */
async function replaceSection(old: Section, d: SharedSection): Promise<SectionImportResult> {
  const oldSubsections = await db.subsections.where('sectionId').equals(old.id).toArray();
  const oldItems = await db.items.where('sectionId').equals(old.id).toArray();
  if (oldItems.length > 0) {
    await db.items.bulkDelete(oldItems.map((item) => item.id));
  }
  if (oldSubsections.length > 0) {
    await db.subsections.bulkDelete(oldSubsections.map((subsection) => subsection.id));
  }
  await db.sections.delete(old.id);
  const added = await addSection(d, d.n, old.order);
  const snapshot: Snapshot = {
    label: old.name,
    put: { sections: [old], subsections: oldSubsections, items: oldItems },
    remove: {
      sections: [added.section.id],
      subsections: added.subsections.map((subsection) => subsection.id),
      items: added.items.map((item) => item.id),
    },
  };
  return { ...sectionResult(added), snapshot };
}

/**
 * Saves a shared section (PLAN §9.6) in one transaction over `sections, subsections, items`,
 * re-checking the clash first. Only `replace` returns a snapshot.
 */
export async function saveSectionImport(
  d: SharedSection,
  choice: ImportChoice,
): Promise<SectionImportResult> {
  return db.transaction('rw', LIBRARY_TABLES, async (): Promise<SectionImportResult> => {
    const clash = await findSectionByName(d.n);
    const action = actionFor(choice, clash !== null);
    const sections = await db.sections.toArray();
    if (clash === null || action === 'new') {
      return sectionResult(await addSection(d, d.n, nextOrder(sections)));
    }
    if (action === 'merge') {
      const inserts = await writeSectionMerge('saveSectionImport', clash.id, d);
      return {
        sectionId: clash.id,
        name: clash.name,
        created: inserts.subsections.length + inserts.items.length,
      };
    }
    if (action === 'replace') {
      return replaceSection(clash, d);
    }
    const name = firstFreeName(d.n, nameKeysOf(sections));
    return sectionResult(await addSection(d, name, nextOrder(sections)));
  });
}

// --- Saving a subsection ---

type SubsectionImportResult = {
  sectionId: ID;
  subsectionId: ID;
  name: string;
  sectionName: string;
  snapshot?: Snapshot;
} & ImportCount;

/** The target section, created first for `{ newSectionName }`; `isNew` says which. */
async function resolveTargetSection(
  target: SubsectionTarget,
): Promise<{ section: Section; isNew: boolean }> {
  if ('sectionId' in target) {
    const section = await db.sections.get(target.sectionId);
    if (section === undefined) {
      throw new Error('importSubsection: not found');
    }
    return { section, isNew: false };
  }
  const valid = validateName(target.newSectionName);
  if (!valid.ok || (await findSectionByName(valid.value)) !== null) {
    throw new Error('importSubsection: invalid newSectionName');
  }
  const sections = await db.sections.toArray();
  const section = newSection({ name: valid.value }, nextOrder(sections), now());
  await db.sections.add(section);
  return { section, isNew: true };
}

/** Adds a subsection named `name` at `order` in `section`, with its items at 0…n−1. */
async function addSubsection(
  section: Section,
  d: SharedSubsection,
  name: string,
  order: number,
): Promise<{ subsection: Subsection; items: LibraryItem[] }> {
  const subsection = newSubsection(section.id, { name, note: d.o }, order, now());
  await db.subsections.add(subsection);
  return { subsection, items: await writeSubsectionMerge(subsection, d) };
}

/** Replace (PLAN §9.6, D2): swaps `old` and its items for the import at its `order`. */
async function replaceSubsection(
  section: Section,
  old: Subsection,
  d: SharedSubsection,
): Promise<SubsectionImportResult> {
  const oldItems = await db.items.where('subsectionId').equals(old.id).toArray();
  if (oldItems.length > 0) {
    await db.items.bulkDelete(oldItems.map((item) => item.id));
  }
  await db.subsections.delete(old.id);
  const { subsection, items } = await addSubsection(section, d, d.n, old.order);
  return {
    sectionId: section.id,
    subsectionId: subsection.id,
    name: subsection.name,
    sectionName: section.name,
    snapshot: {
      label: old.name,
      put: { subsections: [old], items: oldItems },
      remove: { subsections: [subsection.id], items: items.map((item) => item.id) },
    },
    created: 1 + items.length,
  };
}

/** New or Keep both: a subsection at the end of `section` under the first free name (PLAN §5.4). */
async function addSubsectionAtEnd(
  section: Section,
  d: SharedSubsection,
  sectionCreated: number,
): Promise<SubsectionImportResult> {
  const siblings = await db.subsections.where('sectionId').equals(section.id).toArray();
  const name = firstFreeName(d.n, nameKeysOf(siblings));
  const { subsection, items } = await addSubsection(section, d, name, nextOrder(siblings));
  return {
    sectionId: section.id,
    subsectionId: subsection.id,
    name: subsection.name,
    sectionName: section.name,
    created: sectionCreated + 1 + items.length,
  };
}

/**
 * Saves a shared subsection into a section (PLAN §9.6) in one transaction over `sections,
 * subsections, items`; `{ newSectionName }` creates that section in the same write (D13).
 * Only `replace` returns a snapshot.
 * @throws Error `importSubsection: not found` / `importSubsection: invalid newSectionName`, before any write.
 */
export async function saveSubsectionImport(
  d: SharedSubsection,
  target: SubsectionTarget,
  choice: ImportChoice,
): Promise<SubsectionImportResult> {
  return db.transaction('rw', LIBRARY_TABLES, async (): Promise<SubsectionImportResult> => {
    const { section, isNew } = await resolveTargetSection(target);
    const clash = isNew ? null : await findSubsectionByName(section.id, d.n);
    const action = actionFor(choice, clash !== null);
    if (clash === null || action === 'new' || action === 'keepBoth') {
      return addSubsectionAtEnd(section, d, isNew ? 1 : 0);
    }
    if (action === 'merge') {
      const items = await writeSubsectionMerge(clash, d);
      return {
        sectionId: section.id,
        subsectionId: clash.id,
        name: clash.name,
        sectionName: section.name,
        created: items.length,
      };
    }
    return replaceSubsection(section, clash, d);
  });
}
