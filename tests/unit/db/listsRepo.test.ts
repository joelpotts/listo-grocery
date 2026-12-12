import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetClock } from '@/db/clock';
import { updateItem, updateSection } from '@/db/libraryRepo';
import {
  addAdHocItem,
  addLibraryItem,
  addSubsection,
  archiveList,
  changeQuantity,
  createList,
  deleteList,
  deleteListItem,
  duplicateList,
  findActiveListByName,
  getActiveLists,
  getArchivedLists,
  getList,
  getListItems,
  renameList,
  reorderListItems,
  reorderLists,
  restoreList,
  setChecked,
  updateListItem,
} from '@/db/listsRepo';
import { getMeta } from '@/db/metaRepo';
import { db } from '@/db/schema';
import { restoreSnapshot } from '@/db/snapshots';
import type { AppError, ItemSource, ListItem, Result } from '@/domain/types';

import { seedLibrary, seedList } from '../helpers/builders';
import type { SeededLibrary } from '../helpers/builders';
import { fixedClock, resetDb } from '../helpers/db';

/** 9 Dec 2026, noon local time. */
const DEC_9_NOON = new Date(2026, 11, 9, 12).getTime();
const RISOTTO: ItemSource = { sectionName: 'Dinner', subsectionName: 'Risotto' };
const PASTA: ItemSource = { sectionName: 'Dinner', subsectionName: 'Pasta' };
const LIBRARY_SEED = {
  Breakfast: { '': ['Oats'], Toast: [] },
  Dinner: {
    Risotto: ['Rice', 'Chicken stock', 'Parmesan'],
    Pasta: ['Spaghetti', 'Parmesan'],
  },
};

let clock: ReturnType<typeof fixedClock>;

beforeEach(async () => {
  await resetDb();
  clock = fixedClock(DEC_9_NOON);
});
afterEach(() => {
  resetClock();
  vi.restoreAllMocks();
});

function errorOf<T>(result: Result<T>): AppError {
  if (result.ok) {
    throw new Error('expected an error');
  }
  return result.error;
}

function valueOf<T>(result: Result<T>): T {
  if (!result.ok) {
    throw new Error(`expected ok, got ${result.error.code}`);
  }
  return result.value;
}

async function listTables(): Promise<unknown> {
  return { lists: await db.lists.toArray(), listItems: await db.listItems.toArray() };
}

describe('createList', () => {
  it('names the list after today, puts it first and notes the first data', async () => {
    const list = await createList();

    expect(list).toMatchObject({ name: 'Shopping 9 Dec', status: 'active', order: 0 });
    expect(list).not.toHaveProperty('archivedAt');
    expect(await db.lists.get(list.id)).toEqual(list);
    expect(await getMeta('firstDataAt')).toBe(DEC_9_NOON);
  });

  it('numbers a second list on the same day and puts it at the end', async () => {
    await createList();

    const second = await createList();

    expect(second).toMatchObject({ name: 'Shopping 9 Dec (2)', order: 1 });
  });

  it('ignores archived lists for the name and the order (D7)', async () => {
    await seedList('Shopping 9 Dec', [], { status: 'archived' });

    const list = await createList();

    expect(list).toMatchObject({ name: 'Shopping 9 Dec', order: 0 });
  });
});

describe('renameList', () => {
  it('trims the name and sets updatedAt', async () => {
    const { list } = await seedList('Shopping 9 Dec', []);
    clock.advance(1000);

    const renamed = valueOf(await renameList(list.id, '  Weekend shop '));

    expect(renamed).toEqual({ ...list, name: 'Weekend shop', updatedAt: DEC_9_NOON + 1000 });
    expect(await db.lists.get(list.id)).toEqual(renamed);
  });

  it('allows a name another list already has (PLAN §5.3)', async () => {
    await seedList('Weekend shop', []);
    const { list } = await seedList('Shopping 9 Dec', []);

    expect(valueOf(await renameList(list.id, 'Weekend shop')).name).toBe('Weekend shop');
  });

  it('renames an archived list', async () => {
    const { list } = await seedList('Shopping 9 Dec', [], { status: 'archived' });

    expect(valueOf(await renameList(list.id, 'Old shop'))).toMatchObject({
      name: 'Old shop',
      status: 'archived',
    });
  });

  it('writes nothing for the same name', async () => {
    const { list } = await seedList('Shopping 9 Dec', []);
    clock.advance(1000);

    expect(valueOf(await renameList(list.id, ' Shopping 9 Dec '))).toEqual(list);
    expect(await db.lists.get(list.id)).toEqual(list);
  });

  it('rejects an empty name with required', async () => {
    const { list } = await seedList('Shopping 9 Dec', []);

    expect(errorOf(await renameList(list.id, '   '))).toEqual({
      code: 'required',
      message: 'Enter a name.',
      field: 'name',
    });
  });

  it('returns not_found for an unknown list', async () => {
    expect(errorOf(await renameList('nope', 'Weekend shop'))).toEqual({
      code: 'not_found',
      message: '',
    });
  });
});

describe('reorderLists', () => {
  it('rewrites the active lists’ order as 0…n−1', async () => {
    const a = (await seedList('Alpha', [])).list;
    const b = (await seedList('Bravo', [])).list;
    const c = (await seedList('Charlie', [])).list;

    await reorderLists([c.id, a.id, b.id]);

    expect((await getActiveLists()).map((list) => [list.name, list.order])).toEqual([
      ['Charlie', 0],
      ['Alpha', 1],
      ['Bravo', 2],
    ]);
  });

  it.each([
    ['one missing', (ids: string[]) => ids.slice(1)],
    ['an unknown id', (ids: string[]) => [...ids, 'nope']],
    ['an id twice', (ids: string[]) => [ids[0] ?? '', ids[0] ?? '']],
    ['an archived list', (ids: string[], archivedId: string) => [...ids, archivedId]],
  ])('throws RangeError and changes nothing with %s', async (_case, makeIds) => {
    const a = (await seedList('Alpha', [])).list;
    const b = (await seedList('Bravo', [])).list;
    const archived = (await seedList('Old', [], { status: 'archived' })).list;
    const before = await listTables();

    await expect(reorderLists(makeIds([b.id, a.id], archived.id))).rejects.toThrow(RangeError);

    expect(await listTables()).toEqual(before);
  });
});

describe('deleteList', () => {
  it.each(['active', 'archived'] as const)(
    'removes an %s list with its items; the snapshot restores them exactly',
    async (status) => {
      await seedList('Weekend shop', [{ name: 'Oats' }]);
      const { list } = await seedList(
        'Shopping 9 Dec',
        [
          { name: 'Rice', quantity: 2, sources: [RISOTTO] },
          { name: 'Batteries', checked: true },
        ],
        { status },
      );
      const before = await listTables();

      const snapshot = await deleteList(list.id);

      expect(snapshot.label).toBe('Shopping 9 Dec');
      expect(await db.lists.get(list.id)).toBeUndefined();
      expect(await db.listItems.where('listId').equals(list.id).count()).toBe(0);
      expect(await db.listItems.count()).toBe(1);

      await restoreSnapshot(snapshot);

      expect(await listTables()).toEqual(before);
    },
  );
});

describe('archiveList', () => {
  it('archives in place; restoring the snapshot puts it back active at its old order', async () => {
    await seedList('Alpha', []);
    const { list } = await seedList('Shopping 9 Dec', [{ name: 'Rice' }]);
    await seedList('Charlie', []);
    const before = await listTables();
    clock.advance(1000);

    const snapshot = await archiveList(list.id);

    expect(await db.lists.get(list.id)).toEqual({
      ...list,
      status: 'archived',
      archivedAt: DEC_9_NOON + 1000,
      updatedAt: DEC_9_NOON + 1000,
    });
    expect(snapshot).toEqual({ label: 'Shopping 9 Dec', put: { lists: [list] } });

    await restoreSnapshot(snapshot);

    expect(await listTables()).toEqual(before);
    expect(await db.lists.get(list.id)).not.toHaveProperty('archivedAt');
  });
});

describe('restoreList', () => {
  it('makes an archived list active at the end and keeps its ticked items', async () => {
    await seedList('Alpha', []);
    await seedList('Bravo', []);
    const { list, items } = await seedList(
      'Shopping 9 Dec',
      [{ name: 'Rice', checked: true }, { name: 'Oats' }],
      { status: 'archived' },
    );
    clock.advance(1000);

    const restored = await restoreList(list.id);

    expect(restored).toMatchObject({ status: 'active', order: 2, updatedAt: DEC_9_NOON + 1000 });
    expect(restored).not.toHaveProperty('archivedAt');
    expect(await db.lists.get(list.id)).toEqual(restored);
    expect(await getListItems(list.id)).toEqual(items);
  });
});

describe('duplicateList', () => {
  it('copies an archived list as a new active list with every item unticked (P12)', async () => {
    const { list, items } = await seedList(
      'Shopping 9 Dec',
      [
        { name: 'Rice', quantity: 2, note: 'Arborio', checked: true, sources: [RISOTTO] },
        { name: 'Batteries', note: 'AA', checked: true },
        { name: 'Oats', quantity: 3, sources: [{ sectionName: 'Breakfast' }] },
      ],
      { status: 'archived' },
    );
    clock.advance(1000);
    const later = DEC_9_NOON + 1000;

    const copy = await duplicateList(list.id);

    expect(copy).toMatchObject({ name: 'Shopping 9 Dec', status: 'active', order: 0 });
    expect(copy.id).not.toBe(list.id);
    const copies = await getListItems(copy.id);
    expect(copies).toEqual(
      items.map((item) => ({
        id: expect.any(String) as string,
        listId: copy.id,
        name: item.name,
        nameKey: item.nameKey,
        ...(item.note === undefined ? {} : { note: item.note }),
        quantity: item.quantity,
        checked: false,
        sources: item.sources,
        order: item.order,
        createdAt: later,
        updatedAt: later,
      })),
    );
    expect(copies.every((item) => !items.some((original) => original.id === item.id))).toBe(true);
    expect(await db.lists.get(list.id)).toEqual(list);
    expect(await getListItems(list.id)).toEqual(items);
    expect(await db.lists.count()).toBe(2);
    expect(await getMeta('firstDataAt')).toBe(later);
  });

  it('gives the copy of an active list the next free name', async () => {
    const { list } = await seedList('Shopping 9 Dec', [{ name: 'Rice' }]);

    const copy = await duplicateList(list.id);

    expect(copy).toMatchObject({ name: 'Shopping 9 Dec (2)', order: 1 });
  });
});

describe('reads', () => {
  it('getActiveLists returns active lists by order with item and ticked counts', async () => {
    const { list } = await seedList('Shopping 9 Dec', [
      { name: 'Rice' },
      { name: 'Oats', checked: true },
      { name: 'Parmesan' },
      { name: 'Pasta' },
      { name: 'Basil' },
      { name: 'Batteries' },
    ]);
    const empty = (await seedList('Weekend shop', [])).list;
    await seedList('Old', [{ name: 'Rice' }], { status: 'archived' });
    await reorderLists([empty.id, list.id]);

    expect(
      (await getActiveLists()).map((summary) => [
        summary.name,
        summary.itemCount,
        summary.checkedCount,
      ]),
    ).toEqual([
      ['Weekend shop', 0, 0],
      ['Shopping 9 Dec', 6, 1],
    ]);
  });

  it('getArchivedLists returns the newest archivedAt first', async () => {
    const first = (await seedList('Shopping 8 Dec', [{ name: 'Rice', checked: true }])).list;
    const second = (await seedList('Shopping 9 Dec', [])).list;
    await archiveList(first.id);
    clock.advance(1000);
    await archiveList(second.id);

    expect(
      (await getArchivedLists()).map((summary) => [
        summary.name,
        summary.archivedAt,
        summary.itemCount,
        summary.checkedCount,
      ]),
    ).toEqual([
      ['Shopping 9 Dec', DEC_9_NOON + 1000, 0, 0],
      ['Shopping 8 Dec', DEC_9_NOON, 1, 1],
    ]);
  });

  it('getListItems returns items by order, and [] for an unknown list', async () => {
    const { list, items } = await seedList('Shopping 9 Dec', [{ name: 'Rice' }, { name: 'Oats' }]);
    await db.listItems.update(items[0]?.id ?? '', { order: 5 });

    expect((await getListItems(list.id)).map((item) => item.name)).toEqual(['Oats', 'Rice']);
    expect(await getListItems('nope')).toEqual([]);
  });

  it('getList returns the list, or null for an unknown id', async () => {
    const { list } = await seedList('Shopping 9 Dec', []);

    expect(await getList(list.id)).toEqual(list);
    expect(await getList('nope')).toBeNull();
  });

  it('findActiveListByName matches by nameKey and ignores archived lists (D7)', async () => {
    await seedList('Shopping 9 Dec', [], { status: 'archived' });

    expect(await findActiveListByName(' shopping 9 DEC ')).toBeNull();

    const { list } = await seedList('Shopping 9 Dec', []);

    expect(await findActiveListByName(' shopping 9 DEC ')).toEqual(list);
  });
});

// --- Adding items ---

function subsectionId(library: SeededLibrary, path: string): string {
  const subsection = library.subsections[path];
  if (subsection === undefined) {
    throw new Error(`no subsection ${path}`);
  }
  return subsection.id;
}

function libraryItemId(library: SeededLibrary, name: string, subsectionPath?: string): string {
  const subsectionIdOrNull =
    subsectionPath === undefined ? null : subsectionId(library, subsectionPath);
  const item = library.items.find(
    (candidate) => candidate.name === name && candidate.subsectionId === subsectionIdOrNull,
  );
  if (item === undefined) {
    throw new Error(`no library item ${name}`);
  }
  return item.id;
}

function onlyItem(items: ListItem[], name: string): ListItem {
  const matches = items.filter((item) => item.name === name);
  if (matches.length !== 1 || matches[0] === undefined) {
    throw new Error(`expected one ${name}, got ${matches.length}`);
  }
  return matches[0];
}

describe('adding from the library (PLAN §15.2 journeys 2–3)', () => {
  let library: SeededLibrary;

  beforeEach(async () => {
    library = await seedLibrary(LIBRARY_SEED);
  });

  it('addSubsection adds every item in order with quantity 1 and notes the first data', async () => {
    const { list } = await seedList('Shopping 9 Dec', []);
    await db.meta.clear();

    const result = await addSubsection(list.id, subsectionId(library, 'Dinner › Risotto'));

    expect(result).toEqual({ added: 3, merged: 0, subsectionName: 'Risotto' });
    expect(
      (await getListItems(list.id)).map((item) => [
        item.name,
        item.quantity,
        item.checked,
        item.sources,
        item.order,
      ]),
    ).toEqual([
      ['Rice', 1, false, [RISOTTO], 0],
      ['Chicken stock', 1, false, [RISOTTO], 1],
      ['Parmesan', 1, false, [RISOTTO], 2],
    ]);
    expect(await getMeta('firstDataAt')).toBe(DEC_9_NOON);
  });

  it('addLibraryItem merges Parmesan from Pasta into the Risotto line', async () => {
    const { list } = await seedList('Shopping 9 Dec', []);
    await addSubsection(list.id, subsectionId(library, 'Dinner › Risotto'));
    clock.advance(1000);

    const result = valueOf(
      await addLibraryItem(list.id, libraryItemId(library, 'Parmesan', 'Dinner › Pasta')),
    );

    expect(result).toMatchObject({ kind: 'merged', existingSourceLabel: 'Risotto' });
    const parmesan = onlyItem(await getListItems(list.id), 'Parmesan');
    expect(parmesan).toMatchObject({
      quantity: 1,
      sources: [RISOTTO, PASTA],
      updatedAt: DEC_9_NOON + 1000,
    });
    expect(result.item).toEqual(parmesan);
  });

  it('addSubsection Pasta after Risotto adds one and merges one; again merges both and writes nothing (P21)', async () => {
    const { list } = await seedList('Shopping 9 Dec', []);
    await addSubsection(list.id, subsectionId(library, 'Dinner › Risotto'));

    const first = await addSubsection(list.id, subsectionId(library, 'Dinner › Pasta'));

    expect(first).toEqual({ added: 1, merged: 1, subsectionName: 'Pasta' });
    expect(onlyItem(await getListItems(list.id), 'Spaghetti')).toMatchObject({
      order: 3,
      sources: [PASTA],
    });
    expect(onlyItem(await getListItems(list.id), 'Parmesan').sources).toEqual([RISOTTO, PASTA]);

    const before = await listTables();
    clock.advance(1000);

    const second = await addSubsection(list.id, subsectionId(library, 'Dinner › Pasta'));

    expect(second).toEqual({ added: 0, merged: 2, subsectionName: 'Pasta' });
    expect(await listTables()).toEqual(before);
  });

  it('addSubsection of an empty subsection adds nothing', async () => {
    const { list } = await seedList('Shopping 9 Dec', []);
    await db.meta.clear();

    const result = await addSubsection(list.id, subsectionId(library, 'Breakfast › Toast'));

    expect(result).toEqual({ added: 0, merged: 0, subsectionName: 'Toast' });
    expect(await getListItems(list.id)).toEqual([]);
    expect(await getMeta('firstDataAt')).toBeUndefined();
  });

  it('addSubsection puts new items after the list’s highest order', async () => {
    const { list } = await seedList('Shopping 9 Dec', [{ name: 'Batteries' }, { name: 'Milk' }]);
    await db.listItems.update((await getListItems(list.id))[1]?.id ?? '', { order: 7 });

    await addSubsection(list.id, subsectionId(library, 'Dinner › Pasta'));

    expect((await getListItems(list.id)).map((item) => [item.name, item.order])).toEqual([
      ['Batteries', 0],
      ['Milk', 7],
      ['Spaghetti', 8],
      ['Parmesan', 9],
    ]);
  });

  it('addSubsection copies library notes and fills an empty note on a merge', async () => {
    await updateItem(libraryItemId(library, 'Rice', 'Dinner › Risotto'), {
      name: 'Rice',
      note: 'Arborio',
    });
    await updateItem(libraryItemId(library, 'Parmesan', 'Dinner › Risotto'), {
      name: 'Parmesan',
      note: 'Grated',
    });
    const { list } = await seedList('Shopping 9 Dec', [
      { name: 'Parmesan' },
      { name: 'Chicken stock', note: 'Low salt' },
    ]);

    await addSubsection(list.id, subsectionId(library, 'Dinner › Risotto'));

    const items = await getListItems(list.id);
    expect(onlyItem(items, 'Rice').note).toBe('Arborio');
    expect(onlyItem(items, 'Parmesan').note).toBe('Grated');
    expect(onlyItem(items, 'Chicken stock').note).toBe('Low salt');
  });

  it('addLibraryItem adds a new item with its note, quantity 1 and its source', async () => {
    await updateItem(libraryItemId(library, 'Rice', 'Dinner › Risotto'), {
      name: 'Rice',
      note: 'Arborio',
    });
    const { list } = await seedList('Shopping 9 Dec', [{ name: 'Batteries' }]);
    await db.meta.clear();

    const result = valueOf(
      await addLibraryItem(list.id, libraryItemId(library, 'Rice', 'Dinner › Risotto')),
    );

    expect(result.kind).toBe('added');
    expect(result.item).toMatchObject({
      listId: list.id,
      name: 'Rice',
      nameKey: 'rice',
      note: 'Arborio',
      quantity: 1,
      checked: false,
      sources: [RISOTTO],
      order: 1,
      createdAt: DEC_9_NOON,
      updatedAt: DEC_9_NOON,
    });
    expect(await db.listItems.get(result.item.id)).toEqual(result.item);
    expect(await getMeta('firstDataAt')).toBe(DEC_9_NOON);
  });

  it('addLibraryItem of a direct item has a source without a subsection', async () => {
    const { list } = await seedList('Shopping 9 Dec', []);

    const result = valueOf(await addLibraryItem(list.id, libraryItemId(library, 'Oats')));

    expect(result.item.sources).toEqual([{ sectionName: 'Breakfast' }]);
    expect(result.item.sources[0]).not.toHaveProperty('subsectionName');
  });

  it('addLibraryItem uses the library’s current names after a rename', async () => {
    await updateSection(library.sections.Dinner?.id ?? '', { name: 'Dinners' });
    const { list } = await seedList('Shopping 9 Dec', []);

    const result = valueOf(
      await addLibraryItem(list.id, libraryItemId(library, 'Rice', 'Dinner › Risotto')),
    );

    expect(result.item.sources).toEqual([{ sectionName: 'Dinners', subsectionName: 'Risotto' }]);
  });

  it('addLibraryItem keeps an existing note and fills an empty one', async () => {
    await updateItem(libraryItemId(library, 'Rice', 'Dinner › Risotto'), {
      name: 'Rice',
      note: 'Carnaroli',
    });
    await updateItem(libraryItemId(library, 'Parmesan', 'Dinner › Risotto'), {
      name: 'Parmesan',
      note: 'Grated',
    });
    const { list } = await seedList('Shopping 9 Dec', [
      { name: 'Rice', note: 'Arborio' },
      { name: 'Parmesan' },
    ]);

    await addLibraryItem(list.id, libraryItemId(library, 'Rice', 'Dinner › Risotto'));
    await addLibraryItem(list.id, libraryItemId(library, 'Parmesan', 'Dinner › Risotto'));

    const items = await getListItems(list.id);
    expect(onlyItem(items, 'Rice').note).toBe('Arborio');
    expect(onlyItem(items, 'Parmesan').note).toBe('Grated');
  });

  it('addLibraryItem of an item already merged writes nothing (P21)', async () => {
    const { list } = await seedList('Shopping 9 Dec', [{ name: 'Rice', sources: [RISOTTO] }]);
    const before = await listTables();
    clock.advance(1000);

    const result = valueOf(
      await addLibraryItem(list.id, libraryItemId(library, 'Rice', 'Dinner › Risotto')),
    );

    expect(result).toMatchObject({ kind: 'merged', existingSourceLabel: 'Risotto' });
    expect(await listTables()).toEqual(before);
  });

  it.each([
    ['an unknown list', 'not_found'],
    ['an unknown library item', 'not_found'],
    ['an archived list', 'invalid'],
  ])('addLibraryItem on %s returns %s', async (testCase, code) => {
    const { list } = await seedList('Shopping 9 Dec', [], {
      status: testCase === 'an archived list' ? 'archived' : 'active',
    });
    const listId = testCase === 'an unknown list' ? 'nope' : list.id;
    const itemId =
      testCase === 'an unknown library item'
        ? 'nope'
        : libraryItemId(library, 'Rice', 'Dinner › Risotto');
    const before = await listTables();

    expect(errorOf(await addLibraryItem(listId, itemId))).toEqual({ code, message: '' });
    expect(await listTables()).toEqual(before);
  });

  it.each([
    ['an unknown list', 'addSubsection: not found'],
    ['an unknown subsection', 'addSubsection: not found'],
    ['an archived list', 'addSubsection: list is archived'],
  ])('addSubsection on %s throws "%s"', async (testCase, message) => {
    const { list } = await seedList('Shopping 9 Dec', [], {
      status: testCase === 'an archived list' ? 'archived' : 'active',
    });
    const listId = testCase === 'an unknown list' ? 'nope' : list.id;
    const id =
      testCase === 'an unknown subsection' ? 'nope' : subsectionId(library, 'Dinner › Risotto');
    const before = await listTables();

    await expect(addSubsection(listId, id)).rejects.toThrow(message);
    expect(await listTables()).toEqual(before);
  });

  it.each(['ad hoc', 'library item', 'subsection'] as const)(
    'a ticked item stays ticked with its checkedAt after a %s merge',
    async (path) => {
      const { list } = await seedList('Shopping 9 Dec', [
        { name: 'Parmesan', quantity: 2, checked: true, sources: [RISOTTO] },
      ]);
      const stored = onlyItem(await getListItems(list.id), 'Parmesan');
      clock.advance(1000);

      if (path === 'ad hoc') {
        await addAdHocItem(list.id, 'parmesan');
      } else if (path === 'library item') {
        await addLibraryItem(list.id, libraryItemId(library, 'Parmesan', 'Dinner › Pasta'));
      } else {
        await addSubsection(list.id, subsectionId(library, 'Dinner › Pasta'));
      }

      expect(onlyItem(await getListItems(list.id), 'Parmesan')).toMatchObject({
        quantity: 2,
        checked: true,
        checkedAt: stored.checkedAt,
      });
    },
  );
});

describe('addAdHocItem', () => {
  it('adds a trimmed item with quantity 1 and no sources at the end', async () => {
    const { list } = await seedList('Shopping 9 Dec', [{ name: 'Rice' }]);

    const result = valueOf(await addAdHocItem(list.id, '  Milk  '));

    expect(result.kind).toBe('added');
    expect(result.item).toEqual({
      id: expect.any(String) as string,
      listId: list.id,
      name: 'Milk',
      nameKey: 'milk',
      quantity: 1,
      checked: false,
      sources: [],
      order: 1,
      createdAt: DEC_9_NOON,
      updatedAt: DEC_9_NOON,
    });
    expect(await db.listItems.get(result.item.id)).toEqual(result.item);
    expect(await getMeta('firstDataAt')).toBe(DEC_9_NOON);
  });

  it('merges into an existing line without changing it', async () => {
    const { list } = await seedList('Shopping 9 Dec', [
      { name: 'Rice', quantity: 2, checked: true, sources: [RISOTTO] },
    ]);
    const before = await listTables();
    clock.advance(1000);

    const result = valueOf(await addAdHocItem(list.id, '  rice '));

    expect(result).toEqual({
      kind: 'merged',
      item: onlyItem(await getListItems(list.id), 'Rice'),
      existingSourceLabel: 'Risotto',
    });
    expect(await listTables()).toEqual(before);
  });

  it('merges a second ad-hoc add without a source label', async () => {
    const { list } = await seedList('Shopping 9 Dec', []);
    await addAdHocItem(list.id, 'Milk');

    const result = valueOf(await addAdHocItem(list.id, 'Milk'));

    expect(result.kind).toBe('merged');
    expect(result.kind === 'merged' && result.existingSourceLabel).toBeUndefined();
    expect(await getListItems(list.id)).toHaveLength(1);
  });

  it.each([
    ['an empty name', 'required', 'Enter a name.'],
    ['an archived list', 'invalid', ''],
    ['an unknown list', 'not_found', ''],
  ])('returns %s → %s', async (testCase, code, message) => {
    const { list } = await seedList('Shopping 9 Dec', [], {
      status: testCase === 'an archived list' ? 'archived' : 'active',
    });
    const listId = testCase === 'an unknown list' ? 'nope' : list.id;
    const name = testCase === 'an empty name' ? '   ' : 'Milk';
    const before = await listTables();

    expect(errorOf(await addAdHocItem(listId, name))).toMatchObject({ code, message });
    expect(await listTables()).toEqual(before);
  });

  it('checks that the list exists before the name', async () => {
    expect(errorOf(await addAdHocItem('nope', '')).code).toBe('not_found');
  });
});

// --- List items ---

describe('changeQuantity', () => {
  it.each([
    [98, 1, 99, true],
    [99, 1, 99, false],
    [2, -1, 1, true],
    [1, -1, 1, false],
  ] as const)('%i %+i → %i (writes: %s)', async (start, delta, expected, isWritten) => {
    const { items } = await seedList('Shopping 9 Dec', [{ name: 'Rice', quantity: start }]);
    const id = items[0]?.id ?? '';
    clock.advance(1000);

    const result = await changeQuantity(id, delta);

    expect(result.quantity).toBe(expected);
    expect(await db.listItems.get(id)).toEqual(result);
    expect(result.updatedAt).toBe(isWritten ? DEC_9_NOON + 1000 : DEC_9_NOON);
  });

  it('throws RangeError for a delta other than ±1', async () => {
    const { items } = await seedList('Shopping 9 Dec', [{ name: 'Rice' }]);
    const delta: number = 2;

    await expect(changeQuantity(items[0]?.id ?? '', delta as 1 | -1)).rejects.toThrow(RangeError);
  });
});

describe('updateListItem', () => {
  async function seedRice(): Promise<ListItem> {
    const { items } = await seedList('Shopping 9 Dec', [
      { name: 'Rice', note: 'Arborio', quantity: 2, sources: [RISOTTO] },
      { name: 'Parmesan' },
    ]);
    return items[0] ?? onlyItem(items, 'Rice');
  }

  it('saves name, note and quantity, keeps sources and recomputes nameKey', async () => {
    const rice = await seedRice();
    clock.advance(1000);

    const updated = valueOf(
      await updateListItem(rice.id, { name: ' RICE ', note: ' Carnaroli ', quantity: 3 }),
    );

    expect(updated).toEqual({
      ...rice,
      name: 'RICE',
      nameKey: 'rice',
      note: 'Carnaroli',
      quantity: 3,
      updatedAt: DEC_9_NOON + 1000,
    });
    expect(await db.listItems.get(rice.id)).toEqual(updated);
  });

  it.each([0, 100, 1.5])(
    'rejects quantity %s with invalid on the quantity field',
    async (quantity) => {
      const rice = await seedRice();

      expect(errorOf(await updateListItem(rice.id, { name: 'Rice', quantity }))).toEqual({
        code: 'invalid',
        message: '',
        field: 'quantity',
      });
    },
  );

  it.each([1, 99])('accepts quantity %i', async (quantity) => {
    const rice = await seedRice();

    expect(valueOf(await updateListItem(rice.id, { name: 'Rice', quantity })).quantity).toBe(
      quantity,
    );
  });

  it('checks the name before the quantity', async () => {
    const rice = await seedRice();

    expect(errorOf(await updateListItem(rice.id, { name: '', quantity: 0 }))).toEqual({
      code: 'required',
      message: 'Enter a name.',
      field: 'name',
    });
  });

  it.each(['', undefined])('removes the note when it is %o', async (note) => {
    const rice = await seedRice();

    const updated = valueOf(await updateListItem(rice.id, { name: 'Rice', note, quantity: 2 }));

    expect(updated).not.toHaveProperty('note');
    expect(await db.listItems.get(rice.id)).not.toHaveProperty('note');
  });

  it('rejects a name another line has with duplicate and the stored name', async () => {
    const rice = await seedRice();

    expect(errorOf(await updateListItem(rice.id, { name: ' parmesan ', quantity: 2 }))).toEqual({
      code: 'duplicate',
      message: 'Parmesan is already on this list.',
      field: 'name',
    });
  });

  it.each([
    [80, true],
    [81, false],
  ])('a name of %i characters is accepted: %s', async (length, isAccepted) => {
    const rice = await seedRice();

    const result = await updateListItem(rice.id, { name: 'a'.repeat(length), quantity: 2 });

    expect(result.ok).toBe(isAccepted);
    if (!isAccepted) {
      expect(errorOf(result)).toMatchObject({ code: 'too_long', field: 'name' });
    }
  });

  it('rejects a note over 200 characters on the note field', async () => {
    const rice = await seedRice();

    expect(
      errorOf(await updateListItem(rice.id, { name: 'Rice', note: 'a'.repeat(201), quantity: 2 })),
    ).toMatchObject({ code: 'too_long', field: 'note' });
  });

  it('writes nothing when name, note and quantity are unchanged', async () => {
    const rice = await seedRice();
    clock.advance(1000);

    expect(
      valueOf(await updateListItem(rice.id, { name: 'Rice', note: 'Arborio', quantity: 2 })),
    ).toEqual(rice);
    expect(await db.listItems.get(rice.id)).toEqual(rice);
  });

  it('returns not_found for an unknown item', async () => {
    expect(errorOf(await updateListItem('nope', { name: 'Rice', quantity: 1 }))).toEqual({
      code: 'not_found',
      message: '',
    });
  });
});

describe('setChecked', () => {
  it('sets checkedAt to the clock time and removes it when unticked', async () => {
    const { items } = await seedList('Shopping 9 Dec', [{ name: 'Rice' }]);
    const id = items[0]?.id ?? '';
    clock.advance(1000);

    await setChecked(id, true);

    expect(await db.listItems.get(id)).toMatchObject({
      checked: true,
      checkedAt: DEC_9_NOON + 1000,
      updatedAt: DEC_9_NOON + 1000,
    });

    clock.advance(1000);
    await setChecked(id, false);

    const unticked = await db.listItems.get(id);
    expect(unticked).toMatchObject({ checked: false, updatedAt: DEC_9_NOON + 2000 });
    expect(unticked).not.toHaveProperty('checkedAt');
  });

  it('writes nothing when the item already has that state', async () => {
    const { items } = await seedList('Shopping 9 Dec', [{ name: 'Rice', checked: true }]);
    clock.advance(1000);

    await setChecked(items[0]?.id ?? '', true);

    expect(await db.listItems.get(items[0]?.id ?? '')).toEqual(items[0]);
  });
});

describe('reorderListItems', () => {
  it('rewrites the list’s item order as 0…n−1', async () => {
    const { list, items } = await seedList('Shopping 9 Dec', [
      { name: 'Rice' },
      { name: 'Oats' },
      { name: 'Milk' },
    ]);
    const [rice, oats, milk] = items.map((item) => item.id);

    await reorderListItems(list.id, [milk ?? '', rice ?? '', oats ?? '']);

    expect((await getListItems(list.id)).map((item) => [item.name, item.order])).toEqual([
      ['Milk', 0],
      ['Rice', 1],
      ['Oats', 2],
    ]);
  });

  it.each([
    ['one missing', (ids: string[]) => ids.slice(1)],
    ['an item of another list', (ids: string[], otherId: string) => [...ids, otherId]],
    ['an id twice', (ids: string[]) => [...ids.slice(1), ids[1] ?? '']],
  ])('throws RangeError and changes nothing with %s', async (_case, makeIds) => {
    const { list, items } = await seedList('Shopping 9 Dec', [{ name: 'Rice' }, { name: 'Oats' }]);
    const other = await seedList('Weekend shop', [{ name: 'Milk' }]);
    const before = await listTables();

    await expect(
      reorderListItems(
        list.id,
        makeIds(
          items.map((item) => item.id),
          other.items[0]?.id ?? '',
        ),
      ),
    ).rejects.toThrow(RangeError);
    expect(await listTables()).toEqual(before);
  });
});

describe('deleteListItem', () => {
  it('removes the item; the snapshot restores it exactly', async () => {
    const { items } = await seedList('Shopping 9 Dec', [
      { name: 'Rice', note: 'Arborio', quantity: 2, checked: true, sources: [RISOTTO] },
      { name: 'Oats' },
    ]);
    const before = await listTables();

    const snapshot = await deleteListItem(items[0]?.id ?? '');

    expect(snapshot).toEqual({ label: 'Rice', put: { listItems: [items[0]] } });
    expect(await db.listItems.count()).toBe(1);

    await restoreSnapshot(snapshot);

    expect(await listTables()).toEqual(before);
  });
});

// --- Unknown ids and archived lists ---

describe('unknown ids and archived lists', () => {
  it.each([
    ['deleteList of an unknown id', () => deleteList('nope')],
    ['archiveList of an unknown id', () => archiveList('nope')],
    ['deleteListItem of an unknown id', () => deleteListItem('nope')],
    [
      'archiveList of an archived list',
      async () => archiveList((await getArchivedLists())[0]?.id ?? ''),
    ],
  ])('%s returns the empty snapshot and changes nothing', async (_case, act) => {
    await seedList('Shopping 9 Dec', [{ name: 'Rice' }]);
    await seedList('Shopping 8 Dec', [{ name: 'Oats' }], { status: 'archived' });
    const before = await listTables();
    clock.advance(1000);

    expect(await act()).toEqual({ label: '', put: {} });
    expect(await listTables()).toEqual(before);
  });

  it.each([
    ['restoreList', () => restoreList('nope')],
    ['duplicateList', () => duplicateList('nope')],
    ['changeQuantity', () => changeQuantity('nope', 1)],
    ['setChecked', () => setChecked('nope', true)],
  ])('%s of an unknown id throws "…: not found"', async (name, act) => {
    await expect(act()).rejects.toThrow(`${name}: not found`);
  });

  it('restoreList of an active list returns it unchanged without a write', async () => {
    const { list } = await seedList('Shopping 9 Dec', []);
    clock.advance(1000);

    expect(await restoreList(list.id)).toEqual(list);
    expect(await db.lists.get(list.id)).toEqual(list);
  });

  it.each([
    ['changeQuantity', (id: string) => changeQuantity(id, 1)],
    ['setChecked', (id: string) => setChecked(id, true)],
  ])('%s on an archived list throws "…: list is archived"', async (name, act) => {
    const { items } = await seedList('Shopping 9 Dec', [{ name: 'Rice' }], {
      status: 'archived',
    });
    const before = await listTables();

    await expect(act(items[0]?.id ?? '')).rejects.toThrow(`${name}: list is archived`);
    expect(await listTables()).toEqual(before);
  });

  it('updateListItem on an archived list returns invalid', async () => {
    const { items } = await seedList('Shopping 9 Dec', [{ name: 'Rice' }], {
      status: 'archived',
    });

    expect(
      errorOf(await updateListItem(items[0]?.id ?? '', { name: 'Oats', quantity: 1 })),
    ).toEqual({ code: 'invalid', message: '' });
  });
});

// --- Failures part-way ---

describe('a failure part-way leaves the tables unchanged', () => {
  it.each([
    [
      'addSubsection (bulkPut after bulkAdd)',
      async () => {
        const library = await seedLibrary(LIBRARY_SEED);
        const { list } = await seedList('Shopping 9 Dec', []);
        await addSubsection(list.id, subsectionId(library, 'Dinner › Risotto'));
        vi.spyOn(db.listItems, 'bulkPut').mockRejectedValueOnce(new Error('boom'));
        return () => addSubsection(list.id, subsectionId(library, 'Dinner › Pasta'));
      },
    ],
    [
      'duplicateList (bulkAdd after lists.add)',
      async () => {
        const { list } = await seedList('Shopping 9 Dec', [{ name: 'Rice' }, { name: 'Oats' }]);
        vi.spyOn(db.listItems, 'bulkAdd').mockRejectedValueOnce(new Error('boom'));
        return () => duplicateList(list.id);
      },
    ],
    [
      'deleteList (lists.delete after bulkDelete)',
      async () => {
        const { list } = await seedList('Shopping 9 Dec', [{ name: 'Rice' }, { name: 'Oats' }]);
        vi.spyOn(db.lists, 'delete').mockRejectedValueOnce(new Error('boom'));
        return () => deleteList(list.id);
      },
    ],
  ])('%s', async (_case, arrange) => {
    const act = await arrange();
    const before = await listTables();

    await expect(act()).rejects.toThrow('boom');

    expect(await listTables()).toEqual(before);
  });
});

// --- Review fixes (after LST-09) ---

describe('merges that change nothing write nothing (P21)', () => {
  it('a second ad hoc "Milk" writes nothing', async () => {
    const { list } = await seedList('Shopping 9 Dec', []);
    valueOf(await addAdHocItem(list.id, 'Milk'));
    const bulkPut = vi.spyOn(db.listItems, 'bulkPut');
    const put = vi.spyOn(db.listItems, 'put');

    const result = valueOf(await addAdHocItem(list.id, 'milk'));

    expect(result.kind).toBe('merged');
    expect(bulkPut).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });

  it('adding the same subsection twice writes nothing the second time', async () => {
    const library = await seedLibrary(LIBRARY_SEED);
    const pasta = library.subsections['Dinner › Pasta']?.id ?? '';
    const { list } = await seedList('Shopping 9 Dec', []);
    await addSubsection(list.id, pasta);
    const bulkPut = vi.spyOn(db.listItems, 'bulkPut');
    const bulkAdd = vi.spyOn(db.listItems, 'bulkAdd');

    expect(await addSubsection(list.id, pasta)).toEqual({
      added: 0,
      merged: 2,
      subsectionName: 'Pasta',
    });
    expect(bulkPut).not.toHaveBeenCalled();
    expect(bulkAdd).not.toHaveBeenCalled();
  });

  it('a merge that adds a source still writes it', async () => {
    const library = await seedLibrary(LIBRARY_SEED);
    const { list } = await seedList('Shopping 9 Dec', []);
    await addSubsection(list.id, library.subsections['Dinner › Risotto']?.id ?? '');
    const bulkPut = vi.spyOn(db.listItems, 'bulkPut');

    await addSubsection(list.id, library.subsections['Dinner › Pasta']?.id ?? '');

    expect(bulkPut).toHaveBeenCalledTimes(1);
    const parmesan = (await getListItems(list.id)).find((item) => item.name === 'Parmesan');
    expect(parmesan?.sources).toEqual([RISOTTO, PASTA]);
  });
});

describe('equal orders after an undo (D15)', () => {
  beforeEach(() => {
    // Later records get smaller ids, so the old id-order tie-break would put them first.
    let next = 999;
    vi.spyOn(crypto, 'randomUUID').mockImplementation(
      () => `00000000-0000-4000-8000-000000000${String(next--).padStart(3, '0')}` as const,
    );
  });

  it('an archived list restored by undo comes back before a list created meanwhile', async () => {
    await seedList('Alpha', []);
    clock.advance(1000);
    const { list } = await seedList('Bravo', []);
    const snapshot = await archiveList(list.id);
    clock.advance(1000);
    const created = await createList();
    expect(created.order).toBe(list.order);

    await restoreSnapshot(snapshot);

    expect((await getActiveLists()).map((summary) => summary.name)).toEqual([
      'Alpha',
      'Bravo',
      created.name,
    ]);
  });

  it('a list item restored by undo comes back before an item added meanwhile', async () => {
    const { list, items } = await seedList('Shopping 9 Dec', [{ name: 'Rice' }, { name: 'Oats' }]);
    const snapshot = await deleteListItem(items[1]?.id ?? '');
    clock.advance(1000);
    valueOf(await addAdHocItem(list.id, 'Milk'));

    await restoreSnapshot(snapshot);

    expect((await getListItems(list.id)).map((item) => item.name)).toEqual([
      'Rice',
      'Oats',
      'Milk',
    ]);
  });
});

describe('archived lists are read-only (P22)', () => {
  it('reorderListItems throws and changes nothing', async () => {
    const { list, items } = await seedList('Shopping 9 Dec', [{ name: 'Rice' }, { name: 'Oats' }], {
      status: 'archived',
    });
    const before = await listTables();

    await expect(
      reorderListItems(list.id, [items[1]?.id ?? '', items[0]?.id ?? '']),
    ).rejects.toThrow('reorderListItems: list is archived');
    expect(await listTables()).toEqual(before);
  });

  it('deleteListItem returns the empty snapshot and changes nothing', async () => {
    const { items } = await seedList('Shopping 9 Dec', [{ name: 'Rice' }], { status: 'archived' });
    const before = await listTables();

    expect(await deleteListItem(items[0]?.id ?? '')).toEqual({ label: '', put: {} });
    expect(await listTables()).toEqual(before);
  });
});
