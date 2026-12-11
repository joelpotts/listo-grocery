import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetClock } from '@/db/clock';
import {
  archiveList,
  createList,
  deleteList,
  duplicateList,
  findActiveListByName,
  getActiveLists,
  getArchivedLists,
  getList,
  getListItems,
  renameList,
  reorderLists,
  restoreList,
} from '@/db/listsRepo';
import { getMeta } from '@/db/metaRepo';
import { db } from '@/db/schema';
import { restoreSnapshot } from '@/db/snapshots';
import type { AppError, ItemSource, Result } from '@/domain/types';

import { seedList } from '../helpers/builders';
import { fixedClock, resetDb } from '../helpers/db';

/** 9 Dec 2026, noon local time. */
const DEC_9_NOON = new Date(2026, 11, 9, 12).getTime();
const RISOTTO: ItemSource = { sectionName: 'Dinner', subsectionName: 'Risotto' };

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
