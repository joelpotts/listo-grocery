import { now } from '@/db/clock';
import { noteFirstData } from '@/db/firstData';
import { db } from '@/db/schema';
import type { Snapshot } from '@/db/snapshots';
import { copy } from '@/domain/copy';
import { nameKey } from '@/domain/normalize';
import { err, ok } from '@/domain/types';
import type {
  Container,
  ID,
  LibraryItem,
  Result,
  Section,
  SectionSummary,
  SectionTree,
  Subsection,
  SubsectionNode,
} from '@/domain/types';
import { validateName, validateNote } from '@/domain/validation';

/** What a form sends: a raw name and an optional raw note. */
interface NameInput {
  name: string;
  note?: string;
}

/** A name and note after validation (trimmed; empty note is `undefined`). */
interface ValidInput {
  name: string;
  note: string | undefined;
}

/** A container with the records it belongs to (the subsection is null for direct items). */
interface ResolvedContainer {
  section: Section;
  subsection: Subsection | null;
}

/** Records that have a name, an optional note, an order and a time of last change. */
interface Editable {
  name: string;
  note?: string;
  order: number;
  updatedAt: number;
}

const LIBRARY_TABLES = [db.sections, db.subsections, db.items];
const EMPTY_SNAPSHOT: Snapshot = { label: '', put: {} };

/** Collates names for Sort A–Z (PLAN §6.2). */
const compareNames = (a: { name: string }, b: { name: string }): number =>
  a.name.localeCompare(b.name, 'en', { sensitivity: 'base', numeric: true });

/** By `order`; equal orders (possible after an undo restores an old order) fall back to `createdAt`. */
const byOrder = (
  a: { order: number; createdAt: number },
  b: { order: number; createdAt: number },
): number => a.order - b.order || a.createdAt - b.createdAt;

const notFound = (): Result<never> => err('not_found', '');

const nextOrder = (siblings: readonly { order: number }[]): number =>
  siblings.reduce((max, sibling) => Math.max(max, sibling.order), -1) + 1;

/** The sibling whose name has the same `nameKey`, if any: duplicate messages name it as stored. */
const nameOwner = <T extends { name: string }>(
  siblings: readonly T[],
  name: string,
): T | undefined => siblings.find((sibling) => nameKey(sibling.name) === nameKey(name));

/** Validates name then note (PLAN §5.3); the first failure wins. */
function validateInput(input: NameInput): Result<ValidInput> {
  const name = validateName(input.name);
  if (!name.ok) {
    return name;
  }
  const note = validateNote(input.note);
  if (!note.ok) {
    return note;
  }
  return ok({ name: name.value, note: note.value });
}

/** The record with the new name and note, or null when both are unchanged (no-op update). */
function edited<T extends Editable>(stored: T, input: ValidInput): T | null {
  if (stored.name === input.name && stored.note === input.note) {
    return null;
  }
  const record: T = { ...stored, name: input.name, updatedAt: now() };
  if (input.note === undefined) {
    delete record.note;
  } else {
    record.note = input.note;
  }
  return record;
}

/** A new record's shared fields: name, optional note, order and timestamps. */
function newFields(
  input: ValidInput,
  siblings: readonly { order: number }[],
): Editable & { id: ID; createdAt: number } {
  const time = now();
  return {
    id: crypto.randomUUID(),
    name: input.name,
    ...(input.note === undefined ? {} : { note: input.note }),
    order: nextOrder(siblings),
    createdAt: time,
    updatedAt: time,
  };
}

/** The sibling records in the new order; throws when `orderedIds` is not exactly their ids. */
function reordered<T extends { id: ID; order: number }>(
  functionName: string,
  siblings: readonly T[],
  orderedIds: readonly ID[],
): T[] {
  const byId = new Map(siblings.map((sibling) => [sibling.id, sibling]));
  const isSameSet =
    orderedIds.length === siblings.length &&
    new Set(orderedIds).size === orderedIds.length &&
    orderedIds.every((id) => byId.has(id));
  if (!isSameSet) {
    throw new RangeError(`${functionName}: orderedIds must match the siblings`);
  }
  return orderedIds.flatMap((id, order) => {
    const sibling = byId.get(id);
    return sibling === undefined ? [] : [{ ...sibling, order }];
  });
}

/** The siblings sorted A–Z with `order` rewritten 0…n−1; ties keep their current order. */
function sortedAZ<T extends { name: string; order: number; createdAt: number }>(
  siblings: readonly T[],
): T[] {
  return [...siblings]
    .sort(byOrder)
    .sort(compareNames)
    .map((sibling, order) => ({ ...sibling, order }));
}

// --- Containers ---

async function resolveContainer(container: Container): Promise<ResolvedContainer | null> {
  const section = await db.sections.get(container.sectionId);
  if (section === undefined) {
    return null;
  }
  if (container.subsectionId === null) {
    return { section, subsection: null };
  }
  const subsection = await db.subsections.get(container.subsectionId);
  if (subsection === undefined || subsection.sectionId !== section.id) {
    return null;
  }
  return { section, subsection };
}

/** The items in one container, by order (`subsectionId` null is not indexed, PLAN §5.2). */
async function itemsIn(container: Container): Promise<LibraryItem[]> {
  const items =
    container.subsectionId === null
      ? await db.items
          .where('sectionId')
          .equals(container.sectionId)
          .filter((item) => item.subsectionId === null)
          .toArray()
      : await db.items.where('subsectionId').equals(container.subsectionId).toArray();
  return items.sort(byOrder);
}

const containerOf = (item: LibraryItem): Container => ({
  sectionId: item.sectionId,
  subsectionId: item.subsectionId,
});

const isSameContainer = (a: Container, b: Container): boolean =>
  a.sectionId === b.sectionId && a.subsectionId === b.subsectionId;

/** `name` is the stored item's name, as PLAN §13 messages name it. */
function duplicateItemError(name: string, target: ResolvedContainer): Result<never> {
  const message =
    target.subsection === null
      ? copy.duplicateItemInSection(name)
      : copy.duplicateItemIn(name, target.subsection.name);
  return err('duplicate', message, 'name');
}

// --- Sections ---

/** Creates a section at the end (PLAN §5.3). */
export async function createSection(input: NameInput): Promise<Result<Section>> {
  const result = await db.transaction('rw', db.sections, async (): Promise<Result<Section>> => {
    const valid = validateInput(input);
    if (!valid.ok) {
      return valid;
    }
    const sections = await db.sections.toArray();
    const owner = nameOwner(sections, valid.value.name);
    if (owner !== undefined) {
      return err('duplicate', copy.duplicateSection(owner.name), 'name');
    }
    const section: Section = newFields(valid.value, sections);
    await db.sections.add(section);
    return ok(section);
  });
  if (result.ok) {
    await noteFirstData();
  }
  return result;
}

/** Renames a section and/or changes its note; writes nothing when neither changed. */
export async function updateSection(id: ID, input: NameInput): Promise<Result<Section>> {
  return db.transaction('rw', db.sections, async (): Promise<Result<Section>> => {
    const stored = await db.sections.get(id);
    if (stored === undefined) {
      return notFound();
    }
    const valid = validateInput(input);
    if (!valid.ok) {
      return valid;
    }
    const others = (await db.sections.toArray()).filter((section) => section.id !== id);
    const owner = nameOwner(others, valid.value.name);
    if (owner !== undefined) {
      return err('duplicate', copy.duplicateSection(owner.name), 'name');
    }
    const section = edited(stored, valid.value);
    if (section === null) {
      return ok(stored);
    }
    await db.sections.put(section);
    return ok(section);
  });
}

/** Deletes a section with its subsections and items (PLAN §5.3); undo with the snapshot. */
export async function deleteSection(id: ID): Promise<Snapshot> {
  return db.transaction('rw', LIBRARY_TABLES, async (): Promise<Snapshot> => {
    const section = await db.sections.get(id);
    if (section === undefined) {
      return EMPTY_SNAPSHOT;
    }
    const subsections = await db.subsections.where('sectionId').equals(id).toArray();
    const items = await db.items.where('sectionId').equals(id).toArray();
    await db.items.bulkDelete(items.map((item) => item.id));
    await db.subsections.bulkDelete(subsections.map((subsection) => subsection.id));
    await db.sections.delete(id);
    return { label: section.name, put: { sections: [section], subsections, items } };
  });
}

/** Rewrites section order to match `orderedIds`. @throws RangeError when the ids differ from the sections. */
export async function reorderSections(orderedIds: ID[]): Promise<void> {
  await db.transaction('rw', db.sections, async () => {
    const sections = await db.sections.toArray();
    await db.sections.bulkPut(reordered('reorderSections', sections, orderedIds));
  });
}

/** Sorts sections A–Z; `updatedAt` stays as it was. */
export async function sortSectionsAZ(): Promise<void> {
  await db.transaction('rw', db.sections, async () => {
    await db.sections.bulkPut(sortedAZ(await db.sections.toArray()));
  });
}

/** How many subsections and items (direct and nested) a section holds. */
export async function countSectionContents(
  id: ID,
): Promise<{ subsections: number; items: number }> {
  return db.transaction('r', [db.subsections, db.items], async () => ({
    subsections: await db.subsections.where('sectionId').equals(id).count(),
    items: await db.items.where('sectionId').equals(id).count(),
  }));
}

// --- Subsections ---

/** Creates a subsection at the end of its section. */
export async function createSubsection(
  sectionId: ID,
  input: NameInput,
): Promise<Result<Subsection>> {
  const result = await db.transaction(
    'rw',
    [db.sections, db.subsections],
    async (): Promise<Result<Subsection>> => {
      if ((await db.sections.get(sectionId)) === undefined) {
        return notFound();
      }
      const valid = validateInput(input);
      if (!valid.ok) {
        return valid;
      }
      const siblings = await db.subsections.where('sectionId').equals(sectionId).toArray();
      const owner = nameOwner(siblings, valid.value.name);
      if (owner !== undefined) {
        return err('duplicate', copy.duplicateSubsection(owner.name), 'name');
      }
      const subsection: Subsection = { ...newFields(valid.value, siblings), sectionId };
      await db.subsections.add(subsection);
      return ok(subsection);
    },
  );
  if (result.ok) {
    await noteFirstData();
  }
  return result;
}

/** Renames a subsection and/or changes its note; writes nothing when neither changed. */
export async function updateSubsection(id: ID, input: NameInput): Promise<Result<Subsection>> {
  return db.transaction('rw', db.subsections, async (): Promise<Result<Subsection>> => {
    const stored = await db.subsections.get(id);
    if (stored === undefined) {
      return notFound();
    }
    const valid = validateInput(input);
    if (!valid.ok) {
      return valid;
    }
    const siblings = await db.subsections.where('sectionId').equals(stored.sectionId).toArray();
    const owner = nameOwner(
      siblings.filter((sibling) => sibling.id !== id),
      valid.value.name,
    );
    if (owner !== undefined) {
      return err('duplicate', copy.duplicateSubsection(owner.name), 'name');
    }
    const subsection = edited(stored, valid.value);
    if (subsection === null) {
      return ok(stored);
    }
    await db.subsections.put(subsection);
    return ok(subsection);
  });
}

/** Deletes a subsection with its items; undo with the snapshot. */
export async function deleteSubsection(id: ID): Promise<Snapshot> {
  return db.transaction('rw', [db.subsections, db.items], async (): Promise<Snapshot> => {
    const subsection = await db.subsections.get(id);
    if (subsection === undefined) {
      return EMPTY_SNAPSHOT;
    }
    const items = await db.items.where('subsectionId').equals(id).toArray();
    await db.items.bulkDelete(items.map((item) => item.id));
    await db.subsections.delete(id);
    return { label: subsection.name, put: { subsections: [subsection], items } };
  });
}

/** Rewrites a section's subsection order. @throws RangeError when the ids differ from its subsections. */
export async function reorderSubsections(sectionId: ID, orderedIds: ID[]): Promise<void> {
  await db.transaction('rw', db.subsections, async () => {
    const siblings = await db.subsections.where('sectionId').equals(sectionId).toArray();
    await db.subsections.bulkPut(reordered('reorderSubsections', siblings, orderedIds));
  });
}

// --- Items ---

/** Creates an item at the end of its container. */
export async function createItem(
  container: Container,
  input: NameInput,
): Promise<Result<LibraryItem>> {
  const result = await db.transaction(
    'rw',
    LIBRARY_TABLES,
    async (): Promise<Result<LibraryItem>> => {
      const target = await resolveContainer(container);
      if (target === null) {
        return notFound();
      }
      const valid = validateInput(input);
      if (!valid.ok) {
        return valid;
      }
      const siblings = await itemsIn(container);
      const owner = nameOwner(siblings, valid.value.name);
      if (owner !== undefined) {
        return duplicateItemError(owner.name, target);
      }
      const item: LibraryItem = { ...newFields(valid.value, siblings), ...container };
      await db.items.add(item);
      return ok(item);
    },
  );
  if (result.ok) {
    await noteFirstData();
  }
  return result;
}

/** Renames an item and/or changes its note; writes nothing when neither changed. */
export async function updateItem(id: ID, input: NameInput): Promise<Result<LibraryItem>> {
  return db.transaction('rw', LIBRARY_TABLES, async (): Promise<Result<LibraryItem>> => {
    const stored = await db.items.get(id);
    if (stored === undefined) {
      return notFound();
    }
    return saveInPlace(stored, input);
  });
}

/** Validates `input` for an existing item, checks its own container and saves the edit. */
async function saveInPlace(stored: LibraryItem, input: NameInput): Promise<Result<LibraryItem>> {
  const target = await resolveContainer(containerOf(stored));
  if (target === null) {
    return notFound();
  }
  const valid = validateInput(input);
  if (!valid.ok) {
    return valid;
  }
  const siblings = (await itemsIn(containerOf(stored))).filter((item) => item.id !== stored.id);
  const owner = nameOwner(siblings, valid.value.name);
  if (owner !== undefined) {
    return duplicateItemError(owner.name, target);
  }
  const item = edited(stored, valid.value);
  if (item === null) {
    return ok(stored);
  }
  await db.items.put(item);
  return ok(item);
}

/**
 * Moves an item to the end of `target`, optionally renaming it in the same write (PLAN §6.2, D14).
 * Any error saves nothing. The snapshot holds the item as it was.
 */
export async function moveItem(
  id: ID,
  target: Container,
  input?: NameInput,
): Promise<Result<Snapshot>> {
  return db.transaction('rw', LIBRARY_TABLES, async (): Promise<Result<Snapshot>> => {
    const stored = await db.items.get(id);
    const resolved = await resolveContainer(target);
    if (stored === undefined || resolved === null) {
      return notFound();
    }
    const snapshot: Snapshot = { label: stored.name, put: { items: [stored] } };
    if (isSameContainer(containerOf(stored), target)) {
      return moveWithinContainer(stored, input, snapshot);
    }
    const valid = validateInput(input ?? stored);
    if (!valid.ok) {
      return valid;
    }
    const siblings = await itemsIn(target);
    const owner = nameOwner(siblings, valid.value.name);
    if (owner !== undefined) {
      const containerName = resolved.subsection?.name ?? resolved.section.name;
      return err('duplicate', copy.duplicateItemIn(owner.name, containerName), 'name');
    }
    const item: LibraryItem = {
      ...(edited(stored, valid.value) ?? stored),
      ...target,
      order: nextOrder(siblings),
      updatedAt: now(),
    };
    await db.items.put(item);
    return ok(snapshot);
  });
}

/** A "move" to the item's own container: nothing, or an in-place edit when `input` changes it. */
async function moveWithinContainer(
  stored: LibraryItem,
  input: NameInput | undefined,
  snapshot: Snapshot,
): Promise<Result<Snapshot>> {
  if (input === undefined) {
    return ok({ label: stored.name, put: {} });
  }
  const saved = await saveInPlace(stored, input);
  if (!saved.ok) {
    return saved;
  }
  const isChanged = saved.value !== stored;
  return ok(isChanged ? snapshot : { label: stored.name, put: {} });
}

/** Deletes an item; undo with the snapshot. */
export async function deleteItem(id: ID): Promise<Snapshot> {
  return db.transaction('rw', db.items, async (): Promise<Snapshot> => {
    const item = await db.items.get(id);
    if (item === undefined) {
      return EMPTY_SNAPSHOT;
    }
    await db.items.delete(id);
    return { label: item.name, put: { items: [item] } };
  });
}

/** Rewrites a container's item order. @throws RangeError when the ids differ from its items. */
export async function reorderItems(container: Container, orderedIds: ID[]): Promise<void> {
  await db.transaction('rw', db.items, async () => {
    const siblings = await itemsIn(container);
    await db.items.bulkPut(reordered('reorderItems', siblings, orderedIds));
  });
}

/** Sorts one container's items A–Z. */
export async function sortItemsAZ(container: Container): Promise<void> {
  await db.transaction('rw', db.items, async () => {
    await db.items.bulkPut(sortedAZ(await itemsIn(container)));
  });
}

/** Sorts a section's direct items and each subsection's items A–Z; subsection order is kept (D8). */
export async function sortSectionItemsAZ(sectionId: ID): Promise<void> {
  await db.transaction('rw', [db.subsections, db.items], async () => {
    const subsections = await db.subsections.where('sectionId').equals(sectionId).toArray();
    const containers: Container[] = [
      { sectionId, subsectionId: null },
      ...subsections.map((subsection) => ({ sectionId, subsectionId: subsection.id })),
    ];
    for (const container of containers) {
      await db.items.bulkPut(sortedAZ(await itemsIn(container)));
    }
  });
}

// --- Reads ---

/** Builds each section's tree from flat records; everything by order. */
function assembleTrees(
  sections: readonly Section[],
  subsections: readonly Subsection[],
  items: readonly LibraryItem[],
): SectionTree[] {
  return [...sections].sort(byOrder).map((section) => {
    const sectionItems = items.filter((item) => item.sectionId === section.id);
    return {
      ...section,
      items: sectionItems.filter((item) => item.subsectionId === null).sort(byOrder),
      subsections: subsections
        .filter((subsection) => subsection.sectionId === section.id)
        .sort(byOrder)
        .map((subsection) => toNode(subsection, sectionItems)),
    };
  });
}

function toNode(subsection: Subsection, items: readonly LibraryItem[]): SubsectionNode {
  return {
    ...subsection,
    items: items.filter((item) => item.subsectionId === subsection.id).sort(byOrder),
  };
}

/** Sections by order, each with its item count (direct and in subsections). */
export async function getSectionsWithCounts(): Promise<SectionSummary[]> {
  return db.transaction('r', [db.sections, db.items], async () => {
    const sections = (await db.sections.toArray()).sort(byOrder);
    const items = await db.items.toArray();
    return sections.map((section) => ({
      ...section,
      itemCount: items.filter((item) => item.sectionId === section.id).length,
    }));
  });
}

/** One section with its items and subsections; null when it doesn't exist. */
export async function getSectionTree(sectionId: ID): Promise<SectionTree | null> {
  return db.transaction('r', LIBRARY_TABLES, async () => {
    const section = await db.sections.get(sectionId);
    if (section === undefined) {
      return null;
    }
    const subsections = await db.subsections.where('sectionId').equals(sectionId).toArray();
    const items = await db.items.where('sectionId').equals(sectionId).toArray();
    return assembleTrees([section], subsections, items)[0] ?? null;
  });
}

/** Every section as a tree, sections by order. */
export async function getLibraryTree(): Promise<SectionTree[]> {
  return db.transaction('r', LIBRARY_TABLES, async () =>
    assembleTrees(
      await db.sections.toArray(),
      await db.subsections.toArray(),
      await db.items.toArray(),
    ),
  );
}

/** A subsection with its items and its section's current name; null when it doesn't exist. */
export async function getSubsectionNode(
  subsectionId: ID,
): Promise<(SubsectionNode & { sectionName: string }) | null> {
  return db.transaction('r', LIBRARY_TABLES, async () => {
    const subsection = await db.subsections.get(subsectionId);
    const section = subsection && (await db.sections.get(subsection.sectionId));
    if (subsection === undefined || section === undefined) {
      return null;
    }
    const items = await db.items.where('subsectionId').equals(subsectionId).toArray();
    return { ...toNode(subsection, items), sectionName: section.name };
  });
}

/** The section whose name has the same `nameKey` as `name`, else null. */
export async function findSectionByName(name: string): Promise<Section | null> {
  const sections = await db.sections.toArray();
  return sections.find((section) => nameKey(section.name) === nameKey(name)) ?? null;
}

/** The subsection of `sectionId` whose name has the same `nameKey` as `name`, else null. */
export async function findSubsectionByName(
  sectionId: ID,
  name: string,
): Promise<Subsection | null> {
  const subsections = await db.subsections.where('sectionId').equals(sectionId).toArray();
  return subsections.find((subsection) => nameKey(subsection.name) === nameKey(name)) ?? null;
}
