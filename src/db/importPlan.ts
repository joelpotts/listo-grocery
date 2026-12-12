import { mergeIntoExisting } from '@/domain/merge';
import { nameKey } from '@/domain/normalize';
import type { ID, ItemSource, LibraryItem, ListItem, Section, Subsection } from '@/domain/types';
import type {
  SharedLibItem,
  SharedListItem,
  SharedSection,
  SharedSource,
} from '@/sharing/envelope';

// Pure helpers for importRepo (LST-17): they work out the records an import inserts or changes.
// No database access: the caller passes in the current records and the time.

/** For LST-17 and LST-20 (backup Merge). A list item to merge or append. */
export interface ListItemInput {
  name: string;
  quantity: number;
  note?: string;
  sources: ItemSource[];
}

/** Records a library merge inserted, in insert order. */
export interface LibraryInserts {
  subsections: Subsection[];
  items: LibraryItem[];
}

/** List items a merge appended and existing ones it changed. */
export interface ListItemWrites {
  added: ListItem[];
  changed: ListItem[];
}

/** PLAN §5.3: max sibling order + 1, or 0 with no siblings. */
export const nextOrder = (siblings: readonly { order: number }[]): number =>
  siblings.reduce((max, sibling) => Math.max(max, sibling.order), -1) + 1;

/** The `nameKey`s of the records' names, for `firstFreeName` and matching. */
export const nameKeysOf = (records: readonly { name: string }[]): Set<string> =>
  new Set(records.map((record) => nameKey(record.name)));

/** An empty or missing note is left out (PLAN §5.1). */
const noteField = (note: string | undefined): { note?: string } =>
  note === undefined || note === '' ? {} : { note };

/** A shared source tuple as an `ItemSource` (D1). */
function toItemSource(source: SharedSource): ItemSource {
  return source.length === 2
    ? { sectionName: source[0], subsectionName: source[1] }
    : { sectionName: source[0] };
}

/** A shared list item as a merge input: `[name, qty, note?, sources?]` (PLAN §9.1, D1). */
export function toListItemInput([name, quantity, note, sources]: SharedListItem): ListItemInput {
  return { name, quantity, ...noteField(note), sources: (sources ?? []).map(toItemSource) };
}

/** A new, unticked list item (PLAN §9.6). */
function newListItem(listId: ID, input: ListItemInput, order: number, time: number): ListItem {
  return {
    id: crypto.randomUUID(),
    listId,
    name: input.name,
    nameKey: nameKey(input.name),
    ...noteField(input.note),
    quantity: input.quantity,
    checked: false,
    sources: input.sources.map((source) => ({ ...source })),
    order,
    createdAt: time,
    updatedAt: time,
  };
}

/**
 * Works out a list merge (PLAN §5.3, P21): a known `nameKey` merges into that item (kept only
 * when it changes), a new one is appended at the end. Earlier inputs count as known.
 */
export function planListMerge(
  listId: ID,
  current: readonly ListItem[],
  inputs: readonly ListItemInput[],
  time: number,
): ListItemWrites {
  const byKey = new Map(current.map((item) => [item.nameKey, item]));
  const added = new Map<ID, ListItem>();
  const changed = new Map<ID, ListItem>();
  let order = nextOrder(current);

  for (const input of inputs) {
    const existing = byKey.get(nameKey(input.name));
    if (existing === undefined) {
      const item = newListItem(listId, input, order++, time);
      byKey.set(item.nameKey, item);
      added.set(item.id, item);
      continue;
    }
    const item = mergeIntoExisting(existing, { note: input.note, sources: input.sources }, time);
    byKey.set(item.nameKey, item);
    if (added.has(item.id)) {
      added.set(item.id, item);
    } else if (item !== existing) {
      changed.set(item.id, item);
    }
  }
  return { added: [...added.values()], changed: [...changed.values()] };
}

/** The library items of one container that are missing there, as new records at its end (P7). */
export function missingItems(
  container: { sectionId: ID; subsectionId: ID | null },
  current: readonly LibraryItem[],
  shared: readonly SharedLibItem[],
  time: number,
): LibraryItem[] {
  const taken = nameKeysOf(current);
  const appended: LibraryItem[] = [];
  let order = nextOrder(current);
  for (const [name, note] of shared) {
    if (taken.has(nameKey(name))) {
      continue;
    }
    taken.add(nameKey(name));
    appended.push({
      id: crypto.randomUUID(),
      ...container,
      name,
      ...noteField(note),
      order: order++,
      createdAt: time,
      updatedAt: time,
    });
  }
  return appended;
}

/** A new subsection record with fresh id and timestamps. */
export function newSubsection(
  sectionId: ID,
  shared: { name: string; note?: string },
  order: number,
  time: number,
): Subsection {
  return {
    id: crypto.randomUUID(),
    sectionId,
    name: shared.name,
    ...noteField(shared.note),
    order,
    createdAt: time,
    updatedAt: time,
  };
}

/** A new section record with fresh id and timestamps. */
export function newSection(
  shared: { name: string; note?: string },
  order: number,
  time: number,
): Section {
  return {
    id: crypto.randomUUID(),
    name: shared.name,
    ...noteField(shared.note),
    order,
    createdAt: time,
    updatedAt: time,
  };
}

/**
 * Works out a section merge (PLAN §9.6, P7): missing subsections and items are appended; existing
 * records are never written. Subsections match by `nameKey` within the section, items within
 * their container, including records appended earlier in the same call.
 */
export function planSectionMerge(
  sectionId: ID,
  current: LibraryInserts,
  shared: SharedSection,
  time: number,
): LibraryInserts {
  const itemsOf = (subsectionId: ID | null): LibraryItem[] =>
    current.items.filter((item) => item.subsectionId === subsectionId);
  const inserts: LibraryInserts = {
    subsections: [],
    items: missingItems({ sectionId, subsectionId: null }, itemsOf(null), shared.i, time),
  };
  const byKey = new Map(current.subsections.map((record) => [nameKey(record.name), record]));
  let order = nextOrder(current.subsections);

  for (const sharedSubsection of shared.s) {
    let subsection = byKey.get(nameKey(sharedSubsection.n));
    if (subsection === undefined) {
      const fields = { name: sharedSubsection.n, note: sharedSubsection.o };
      subsection = newSubsection(sectionId, fields, order++, time);
      byKey.set(nameKey(subsection.name), subsection);
      inserts.subsections.push(subsection);
    }
    const container = { sectionId, subsectionId: subsection.id };
    const present = [
      ...itemsOf(subsection.id),
      ...inserts.items.filter((item) => item.subsectionId === subsection.id),
    ];
    inserts.items.push(...missingItems(container, present, sharedSubsection.i, time));
  }
  return inserts;
}
