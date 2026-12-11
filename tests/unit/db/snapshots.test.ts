import { beforeEach, describe, expect, it, vi } from 'vitest';

import { db } from '@/db/schema';
import { restoreSnapshot } from '@/db/snapshots';
import type { ListItem, Section, ShoppingList } from '@/domain/types';
import { resetDb } from '../helpers/db';

const section = (id: string, name: string, order: number): Section => ({
  id,
  name,
  order,
  createdAt: 1000 + order,
  updatedAt: 2000 + order,
});

const list = (id: string, name: string): ShoppingList => ({
  id,
  name,
  status: 'active',
  order: 0,
  createdAt: 1000,
  updatedAt: 1000,
});

const listItem = (id: string, listId: string, name: string): ListItem => ({
  id,
  listId,
  name,
  nameKey: name.toLowerCase(),
  note: 'organic',
  quantity: 3,
  checked: true,
  checkedAt: 1500,
  sources: [{ sectionName: 'Dinner', subsectionName: 'Risotto' }],
  order: 4,
  createdAt: 1000,
  updatedAt: 1200,
});

async function readAll(): Promise<unknown> {
  return {
    sections: await db.sections.toArray(),
    lists: await db.lists.toArray(),
    listItems: await db.listItems.toArray(),
  };
}

beforeEach(async () => {
  vi.restoreAllMocks();
  await resetDb();
});

describe('restoreSnapshot', () => {
  it('puts back deleted records identically across two tables', async () => {
    const dinner = section('s1', 'Dinner', 3);
    const shopping = list('l1', 'Shopping 9 Dec');
    const rice = listItem('li1', 'l1', 'Rice');

    await restoreSnapshot({
      label: 'Dinner',
      put: { sections: [dinner], lists: [shopping], listItems: [rice] },
    });

    expect(await db.sections.toArray()).toEqual([dinner]);
    expect(await db.lists.toArray()).toEqual([shopping]);
    expect(await db.listItems.toArray()).toEqual([rice]);
  });

  it('removes the records in remove and puts the rest back', async () => {
    await db.sections.bulkPut([section('s1', 'Dinner', 0), section('s2', 'Lunch', 1)]);
    await db.lists.put(list('l1', 'Shopping 9 Dec'));
    const original = section('s1', 'Dinner', 0);

    await db.sections.put({ ...original, name: 'Changed' });
    await restoreSnapshot({
      label: 'Dinner',
      put: { sections: [original] },
      remove: { sections: ['s2'], lists: ['l1'] },
    });

    expect(await db.sections.toArray()).toEqual([original]);
    expect(await db.lists.toArray()).toEqual([]);
  });

  it.each([
    ['no tables', { label: '', put: {} }],
    ['an empty table', { label: 'x', put: { sections: [] } }],
    ['empty remove lists', { label: 'x', put: {}, remove: { lists: [] } }],
  ])('does nothing for %s', async (_name, snapshot) => {
    await db.sections.put(section('s1', 'Dinner', 0));
    const before = await readAll();
    const transaction = vi.spyOn(db, 'transaction');

    await expect(restoreSnapshot(snapshot)).resolves.toBeUndefined();

    expect(transaction).not.toHaveBeenCalled();
    expect(await readAll()).toEqual(before);
  });

  it('opens one rw transaction over only the non-empty tables', async () => {
    const transaction = vi.spyOn(db, 'transaction');

    await restoreSnapshot({
      label: 'x',
      put: { sections: [section('s1', 'Dinner', 0)], lists: [] },
      remove: { listItems: ['li1'] },
    });

    expect(transaction).toHaveBeenCalledTimes(1);
    const [mode, tables] = transaction.mock.calls[0] as unknown as [string, { name: string }[]];
    expect(mode).toBe('rw');
    expect(tables.map((table) => table.name)).toEqual(['sections', 'listItems']);
  });

  it('deletes before it puts, in table order', async () => {
    const spies = {
      'sections.bulkDelete': vi.spyOn(db.sections, 'bulkDelete'),
      'lists.bulkDelete': vi.spyOn(db.lists, 'bulkDelete'),
      'sections.bulkPut': vi.spyOn(db.sections, 'bulkPut'),
      'lists.bulkPut': vi.spyOn(db.lists, 'bulkPut'),
    };

    await restoreSnapshot({
      label: 'x',
      put: { sections: [section('s1', 'Dinner', 0)], lists: [list('l1', 'A')] },
      remove: { sections: ['s2'], lists: ['l2'] },
    });

    const callOrder = Object.entries(spies)
      .map(([name, spy]) => ({ name, at: spy.mock.invocationCallOrder[0] ?? 0 }))
      .sort((a, b) => a.at - b.at)
      .map((call) => call.name);
    expect(callOrder).toEqual([
      'sections.bulkDelete',
      'lists.bulkDelete',
      'sections.bulkPut',
      'lists.bulkPut',
    ]);
  });

  it('rolls everything back and rejects when a write fails part-way', async () => {
    await db.sections.put(section('s0', 'Existing', 0));
    await db.lists.put(list('l0', 'Existing list'));
    const before = await readAll();
    vi.spyOn(db.lists, 'bulkPut').mockRejectedValueOnce(new Error('boom'));

    await expect(
      restoreSnapshot({
        label: 'x',
        put: { sections: [section('s1', 'Dinner', 1)], lists: [list('l1', 'Shopping')] },
      }),
    ).rejects.toThrow('boom');

    expect(await readAll()).toEqual(before);
  });
});
