import { now } from '@/db/clock';
import { noteFirstData } from '@/db/firstData';
import { getSubsectionNode } from '@/db/libraryRepo';
import { db } from '@/db/schema';
import type { Snapshot } from '@/db/snapshots';
import { copy } from '@/domain/copy';
import { sourceLabel } from '@/domain/format';
import { mergeIntoExisting } from '@/domain/merge';
import { defaultListName, firstFreeName } from '@/domain/naming';
import { nameKey } from '@/domain/normalize';
import { err, ok } from '@/domain/types';
import type { ID, ItemSource, ListItem, ListSummary, Result, ShoppingList } from '@/domain/types';
import {
  isValidQuantity,
  MAX_QUANTITY,
  MIN_QUANTITY,
  validateName,
  validateNote,
} from '@/domain/validation';

/** What adding one item did: a new line, or a merge into the line already there (PLAN §6.3). */
export type AddResult =
  | { kind: 'added'; item: ListItem }
  | { kind: 'merged'; item: ListItem; existingSourceLabel?: string };

/** What `addSubsection` did, for the toast (PLAN §7.5.3). */
export interface SubsectionAddResult {
  added: number;
  merged: number;
  subsectionName: string;
}

/** An item to add to a list: a valid name, an optional note and where it came from. */
interface IncomingItem {
  name: string;
  note?: string;
  sources: ItemSource[];
}

/** The writes one or more adds need, and the outcome of each add in order. */
interface AddPlan {
  added: ListItem[];
  changed: ListItem[];
  results: AddResult[];
}

const LIST_TABLES = [db.lists, db.listItems];
const ADD_TABLES = [db.lists, db.listItems, db.sections, db.subsections, db.items];
const EMPTY_SNAPSHOT: Snapshot = { label: '', put: {} };

/** By `order`; equal orders (possible after an undo restores an old order) fall back to `createdAt`. */
const byOrder = (
  a: { order: number; createdAt: number },
  b: { order: number; createdAt: number },
): number => a.order - b.order || a.createdAt - b.createdAt;

const notFound = (): Result<never> => err('not_found', '');

/** P22: an archived list is read-only; writes to it return `invalid`. */
const isArchivedError = (): Result<never> => err('invalid', '');

const nextOrder = (siblings: readonly { order: number }[]): number =>
  siblings.reduce((max, sibling) => Math.max(max, sibling.order), -1) + 1;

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

async function activeLists(): Promise<ShoppingList[]> {
  return db.lists.where('status').equals('active').toArray();
}

/** A list's items, by order. */
async function itemsOf(listId: ID): Promise<ListItem[]> {
  const items = await db.listItems.where('listId').equals(listId).toArray();
  return items.sort(byOrder);
}

/** PLAN §5.4, D7: today's default name, made unique among the active lists only. */
function newListName(active: readonly ShoppingList[]): string {
  const taken = new Set(active.map((list) => nameKey(list.name)));
  return firstFreeName(defaultListName(new Date(now())), taken);
}

/** A new active list at the end of the active lists, with a default name. */
function newActiveList(active: readonly ShoppingList[]): ShoppingList {
  const time = now();
  return {
    id: crypto.randomUUID(),
    name: newListName(active),
    status: 'active',
    order: nextOrder(active),
    createdAt: time,
    updatedAt: time,
  };
}

/** The item when it exists and its list is active, else throws: the UI only calls this on rows it shows. */
async function writableItem(functionName: string, item: ListItem | undefined): Promise<ListItem> {
  const list = item && (await db.lists.get(item.listId));
  if (item === undefined || list === undefined) {
    throw new Error(`${functionName}: not found`);
  }
  if (list.status === 'archived') {
    throw new Error(`${functionName}: list is archived`);
  }
  return item;
}

// --- Lists ---

/** Creates an empty active list with today's default name at the end (PLAN §5.4, D7). */
export async function createList(): Promise<ShoppingList> {
  const list = await db.transaction('rw', db.lists, async () => {
    const created = newActiveList(await activeLists());
    await db.lists.add(created);
    return created;
  });
  await noteFirstData();
  return list;
}

/** Renames an active or archived list; no uniqueness check (PLAN §5.3). Same name writes nothing. */
export async function renameList(id: ID, name: string): Promise<Result<ShoppingList>> {
  return db.transaction('rw', db.lists, async (): Promise<Result<ShoppingList>> => {
    const stored = await db.lists.get(id);
    if (stored === undefined) {
      return notFound();
    }
    const valid = validateName(name);
    if (!valid.ok) {
      return valid;
    }
    if (valid.value === stored.name) {
      return ok(stored);
    }
    const list: ShoppingList = { ...stored, name: valid.value, updatedAt: now() };
    await db.lists.put(list);
    return ok(list);
  });
}

/** Rewrites the active lists' order. @throws RangeError when the ids differ from the active lists. */
export async function reorderLists(orderedActiveIds: ID[]): Promise<void> {
  await db.transaction('rw', db.lists, async () => {
    const lists = await activeLists();
    await db.lists.bulkPut(reordered('reorderLists', lists, orderedActiveIds));
  });
}

/** Deletes a list with its items (PLAN §5.3); undo with the snapshot. Unknown id: empty snapshot. */
export async function deleteList(id: ID): Promise<Snapshot> {
  return db.transaction('rw', LIST_TABLES, async (): Promise<Snapshot> => {
    const list = await db.lists.get(id);
    if (list === undefined) {
      return EMPTY_SNAPSHOT;
    }
    const items = await itemsOf(id);
    await db.listItems.bulkDelete(items.map((item) => item.id));
    await db.lists.delete(id);
    return { label: list.name, put: { lists: [list], listItems: items } };
  });
}

/**
 * Archives an active list, keeping its `order` (P10, §7.6). The snapshot holds the list as it was,
 * so undo puts it back active at its old place. Unknown or archived list: empty snapshot.
 */
export async function archiveList(id: ID): Promise<Snapshot> {
  return db.transaction('rw', db.lists, async (): Promise<Snapshot> => {
    const list = await db.lists.get(id);
    if (list === undefined || list.status === 'archived') {
      return EMPTY_SNAPSHOT;
    }
    const time = now();
    await db.lists.put({ ...list, status: 'archived', archivedAt: time, updatedAt: time });
    return { label: list.name, put: { lists: [list] } };
  });
}

/**
 * Makes an archived list active again at the end; its items (and ticks) are untouched (§7.8).
 * An active list is returned as it is. @throws Error when the list doesn't exist.
 */
export async function restoreList(id: ID): Promise<ShoppingList> {
  return db.transaction('rw', db.lists, async () => {
    const stored = await db.lists.get(id);
    if (stored === undefined) {
      throw new Error('restoreList: not found');
    }
    if (stored.status === 'active') {
      return stored;
    }
    const list: ShoppingList = {
      ...stored,
      status: 'active',
      order: nextOrder(await activeLists()),
      updatedAt: now(),
    };
    delete list.archivedAt;
    await db.lists.put(list);
    return list;
  });
}

/**
 * Copies a list (active or archived) as a new active list with today's default name (P12): same
 * items, quantities, notes, sources and order, all unticked. @throws Error when the list doesn't exist.
 */
export async function duplicateList(id: ID): Promise<ShoppingList> {
  const list = await db.transaction('rw', LIST_TABLES, async () => {
    const source = await db.lists.get(id);
    if (source === undefined) {
      throw new Error('duplicateList: not found');
    }
    const created = newActiveList(await activeLists());
    const copies = (await itemsOf(id)).map((item) => uncheckedCopy(item, created));
    await db.lists.add(created);
    await db.listItems.bulkAdd(copies);
    return created;
  });
  await noteFirstData();
  return list;
}

/** A list item copied to another list with a new id, unticked, with new timestamps. */
function uncheckedCopy(item: ListItem, list: ShoppingList): ListItem {
  const copied: ListItem = {
    ...item,
    id: crypto.randomUUID(),
    listId: list.id,
    sources: item.sources.map((source) => ({ ...source })),
    checked: false,
    createdAt: list.createdAt,
    updatedAt: list.createdAt,
  };
  delete copied.checkedAt;
  return copied;
}

// --- Adding items ---

/** A new list item with quantity 1, unticked. */
function newListItem(listId: ID, incoming: IncomingItem, order: number, time: number): ListItem {
  return {
    id: crypto.randomUUID(),
    listId,
    name: incoming.name,
    nameKey: nameKey(incoming.name),
    ...(incoming.note === undefined || incoming.note === '' ? {} : { note: incoming.note }),
    quantity: MIN_QUANTITY,
    checked: false,
    sources: incoming.sources.map((source) => ({ ...source })),
    order,
    createdAt: time,
    updatedAt: time,
  };
}

/**
 * Works out each add in order (PLAN §5.3): a name already on the list merges into that line
 * (written only when it changes, P21); a new name becomes a new line at the end.
 */
function planAdds(
  listId: ID,
  current: readonly ListItem[],
  incoming: readonly IncomingItem[],
  time: number,
): AddPlan {
  const byKey = new Map(current.map((item) => [item.nameKey, item]));
  const added = new Map<ID, ListItem>();
  const changed = new Map<ID, ListItem>();
  const results: AddResult[] = [];
  let order = nextOrder(current);

  for (const entry of incoming) {
    const existing = byKey.get(nameKey(entry.name));
    if (existing === undefined) {
      const item = newListItem(listId, entry, order++, time);
      byKey.set(item.nameKey, item);
      added.set(item.id, item);
      results.push({ kind: 'added', item });
      continue;
    }
    const item = mergeIntoExisting(existing, entry, time);
    byKey.set(item.nameKey, item);
    if (added.has(item.id)) {
      added.set(item.id, item);
    } else if (item !== existing) {
      // P21: a merge that changes nothing writes nothing.
      changed.set(item.id, item);
    }
    const first = existing.sources[0];
    results.push({
      kind: 'merged',
      item,
      ...(first === undefined ? {} : { existingSourceLabel: sourceLabel(first) }),
    });
  }
  return { added: [...added.values()], changed: [...changed.values()], results };
}

/** Writes a plan: new lines first, then changed lines; empty calls are skipped. */
async function writePlan(plan: AddPlan): Promise<void> {
  if (plan.added.length > 0) {
    await db.listItems.bulkAdd(plan.added);
  }
  if (plan.changed.length > 0) {
    await db.listItems.bulkPut(plan.changed);
  }
}

/** Adds or merges one item into a list that exists and is active. */
async function addOne(list: ShoppingList, incoming: IncomingItem): Promise<AddResult> {
  const plan = planAdds(list.id, await itemsOf(list.id), [incoming], now());
  await writePlan(plan);
  const [result] = plan.results;
  if (result === undefined) {
    throw new Error('addOne: no result');
  }
  return result;
}

/** Calls `noteFirstData` when an add made a new record (after its transaction has committed). */
async function noteIfAdded(result: Result<AddResult>): Promise<Result<AddResult>> {
  if (result.ok && result.value.kind === 'added') {
    await noteFirstData();
  }
  return result;
}

/**
 * Adds a typed item (quantity 1, no sources); a name already on the list merges and changes
 * nothing (PLAN §7.5.2). Errors: `not_found`, `invalid` (archived list, P22), then name errors.
 */
export async function addAdHocItem(listId: ID, name: string): Promise<Result<AddResult>> {
  const result = await db.transaction('rw', LIST_TABLES, async (): Promise<Result<AddResult>> => {
    const list = await db.lists.get(listId);
    if (list === undefined) {
      return notFound();
    }
    if (list.status === 'archived') {
      return isArchivedError();
    }
    const valid = validateName(name);
    if (!valid.ok) {
      return valid;
    }
    return ok(await addOne(list, { name: valid.value, sources: [] }));
  });
  return noteIfAdded(result);
}

/** A library item as an add: its name, note and a source with the current section and subsection names (PLAN §6.3). */
async function incomingFromLibrary(itemId: ID): Promise<IncomingItem | null> {
  const item = await db.items.get(itemId);
  const section = item && (await db.sections.get(item.sectionId));
  if (item === undefined || section === undefined) {
    return null;
  }
  if (item.subsectionId === null) {
    return { name: item.name, note: item.note, sources: [{ sectionName: section.name }] };
  }
  const subsection = await db.subsections.get(item.subsectionId);
  if (subsection === undefined) {
    return null;
  }
  const source = { sectionName: section.name, subsectionName: subsection.name };
  return { name: item.name, note: item.note, sources: [source] };
}

/**
 * Adds a library item with its note and current source, or merges it into the line already there
 * (PLAN §5.3). Errors: `not_found` (list or library item), `invalid` (archived list, P22).
 */
export async function addLibraryItem(listId: ID, libraryItemId: ID): Promise<Result<AddResult>> {
  const result = await db.transaction('rw', ADD_TABLES, async (): Promise<Result<AddResult>> => {
    const list = await db.lists.get(listId);
    const incoming = await incomingFromLibrary(libraryItemId);
    if (list === undefined || incoming === null) {
      return notFound();
    }
    if (list.status === 'archived') {
      return isArchivedError();
    }
    return ok(await addOne(list, incoming));
  });
  return noteIfAdded(result);
}

/**
 * Adds every item of a subsection in its order, in one transaction: new names get quantity 1,
 * names already on the list merge (PLAN §6.3). `merged` counts every match, changed or not.
 * @throws Error when the list or subsection doesn't exist, or the list is archived.
 */
export async function addSubsection(listId: ID, subsectionId: ID): Promise<SubsectionAddResult> {
  const result = await db.transaction('rw', ADD_TABLES, async () => {
    const list = await db.lists.get(listId);
    const node = await getSubsectionNode(subsectionId);
    if (list === undefined || node === null) {
      throw new Error('addSubsection: not found');
    }
    if (list.status === 'archived') {
      throw new Error('addSubsection: list is archived');
    }
    const source: ItemSource = { sectionName: node.sectionName, subsectionName: node.name };
    const incoming = node.items.map((item) => ({
      name: item.name,
      note: item.note,
      sources: [source],
    }));
    const plan = planAdds(listId, await itemsOf(listId), incoming, now());
    await writePlan(plan);
    const added = plan.results.filter((entry) => entry.kind === 'added').length;
    return { added, merged: plan.results.length - added, subsectionName: node.name };
  });
  if (result.added > 0) {
    await noteFirstData();
  }
  return result;
}

// --- List items ---

/**
 * Changes a quantity by one, clamped to 1–99; at a limit nothing is written (PLAN §5.3).
 * @throws RangeError for another delta; Error when the item is unknown or its list archived.
 */
export async function changeQuantity(listItemId: ID, delta: 1 | -1): Promise<ListItem> {
  if (delta !== 1 && delta !== -1) {
    throw new RangeError('changeQuantity: delta must be 1 or -1');
  }
  return db.transaction('rw', LIST_TABLES, async () => {
    const item = await writableItem('changeQuantity', await db.listItems.get(listItemId));
    const quantity = Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, item.quantity + delta));
    if (quantity === item.quantity) {
      return item;
    }
    const updated: ListItem = { ...item, quantity, updatedAt: now() };
    await db.listItems.put(updated);
    return updated;
  });
}

/** The validated edit, or the first error: name, note, then quantity (PLAN §5.3). */
function validateItemEdit(input: {
  name: string;
  note?: string;
  quantity: number;
}): Result<{ name: string; note: string | undefined; quantity: number }> {
  const name = validateName(input.name);
  if (!name.ok) {
    return name;
  }
  const note = validateNote(input.note);
  if (!note.ok) {
    return note;
  }
  if (!isValidQuantity(input.quantity)) {
    return err('invalid', '', 'quantity');
  }
  return ok({ name: name.value, note: note.value, quantity: input.quantity });
}

/**
 * Saves the edit sheet (PLAN §7.5.3): name, note (`undefined` or `''` clears it) and quantity;
 * sources stay. Errors in order: `not_found`, `invalid` (archived list), name, note, quantity,
 * `duplicate` (another line with that name). No change writes nothing.
 */
export async function updateListItem(
  id: ID,
  input: { name: string; note?: string; quantity: number },
): Promise<Result<ListItem>> {
  return db.transaction('rw', LIST_TABLES, async (): Promise<Result<ListItem>> => {
    const stored = await db.listItems.get(id);
    const list = stored && (await db.lists.get(stored.listId));
    if (stored === undefined || list === undefined) {
      return notFound();
    }
    if (list.status === 'archived') {
      return isArchivedError();
    }
    const valid = validateItemEdit(input);
    if (!valid.ok) {
      return valid;
    }
    const { name, note, quantity } = valid.value;
    const siblings = await itemsOf(stored.listId);
    const owner = siblings.find((item) => item.id !== id && item.nameKey === nameKey(name));
    if (owner !== undefined) {
      return err('duplicate', copy.duplicateListItem(owner.name), 'name');
    }
    if (stored.name === name && stored.note === note && stored.quantity === quantity) {
      return ok(stored);
    }
    const item: ListItem = { ...stored, name, nameKey: nameKey(name), quantity, updatedAt: now() };
    if (note === undefined) {
      delete item.note;
    } else {
      item.note = note;
    }
    await db.listItems.put(item);
    return ok(item);
  });
}

/**
 * Ticks or unticks an item, setting or clearing `checkedAt`; the same state writes nothing.
 * @throws Error when the item is unknown or its list archived.
 */
export async function setChecked(id: ID, checked: boolean): Promise<void> {
  await db.transaction('rw', LIST_TABLES, async () => {
    const item = await writableItem('setChecked', await db.listItems.get(id));
    if (item.checked === checked) {
      return;
    }
    const time = now();
    const updated: ListItem = { ...item, checked, updatedAt: time };
    if (checked) {
      updated.checkedAt = time;
    } else {
      delete updated.checkedAt;
    }
    await db.listItems.put(updated);
  });
}

/**
 * Rewrites a list's item order (Flat view). @throws RangeError when the ids differ from its items;
 * Error when the list is archived (read-only, P22).
 */
export async function reorderListItems(listId: ID, orderedIds: ID[]): Promise<void> {
  await db.transaction('rw', LIST_TABLES, async () => {
    if ((await db.lists.get(listId))?.status === 'archived') {
      throw new Error('reorderListItems: list is archived');
    }
    const items = await itemsOf(listId);
    await db.listItems.bulkPut(reordered('reorderListItems', items, orderedIds));
  });
}

/** Deletes a list item; undo with the snapshot. Unknown id or archived list (P22): empty snapshot. */
export async function deleteListItem(id: ID): Promise<Snapshot> {
  return db.transaction('rw', LIST_TABLES, async (): Promise<Snapshot> => {
    const item = await db.listItems.get(id);
    const list = item && (await db.lists.get(item.listId));
    if (item === undefined || list === undefined || list.status === 'archived') {
      return EMPTY_SNAPSHOT;
    }
    await db.listItems.delete(id);
    return { label: item.name, put: { listItems: [item] } };
  });
}

// --- Reads ---

/** Lists with their item and ticked-item counts. */
async function withCounts(lists: readonly ShoppingList[]): Promise<ListSummary[]> {
  const items = await db.listItems
    .where('listId')
    .anyOf(lists.map((list) => list.id))
    .toArray();
  return lists.map((list) => {
    const own = items.filter((item) => item.listId === list.id);
    return {
      ...list,
      itemCount: own.length,
      checkedCount: own.filter((item) => item.checked).length,
    };
  });
}

/** Active lists by order, with counts. */
export async function getActiveLists(): Promise<ListSummary[]> {
  return db.transaction('r', LIST_TABLES, async () =>
    withCounts((await activeLists()).sort(byOrder)),
  );
}

/** Archived lists, newest `archivedAt` first, with counts. */
export async function getArchivedLists(): Promise<ListSummary[]> {
  return db.transaction('r', LIST_TABLES, async () => {
    const lists = await db.lists.where('status').equals('archived').toArray();
    lists.sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0));
    return withCounts(lists);
  });
}

/** One list, or null when it doesn't exist. */
export async function getList(id: ID): Promise<ShoppingList | null> {
  return (await db.lists.get(id)) ?? null;
}

/** A list's items by order; [] for an unknown list. */
export async function getListItems(listId: ID): Promise<ListItem[]> {
  return itemsOf(listId);
}

/** The active list whose name has the same `nameKey` as `name` (D7), else null. */
export async function findActiveListByName(name: string): Promise<ShoppingList | null> {
  const lists = await activeLists();
  return lists.find((list) => nameKey(list.name) === nameKey(name)) ?? null;
}
