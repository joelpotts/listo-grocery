import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { resetClock } from '@/db/clock';
import { getMeta } from '@/db/metaRepo';
import { db } from '@/db/schema';

import { seedList } from './builders';
import { fixedClock, resetDb } from './db';

const START = 10_000;

beforeEach(async () => {
  await resetDb();
  fixedClock(START);
});
afterEach(resetClock);

describe('seedList', () => {
  it('writes an active list and its items with defaults, without noting first data', async () => {
    const { list, items } = await seedList('Shopping 9 Dec', [
      {
        name: 'Rice',
        quantity: 2,
        sources: [{ sectionName: 'Dinner', subsectionName: 'Risotto' }],
      },
      { name: 'Batteries', note: 'AA', checked: true },
    ]);

    expect(list).toEqual({
      id: expect.any(String) as string,
      name: 'Shopping 9 Dec',
      status: 'active',
      order: 0,
      createdAt: START,
      updatedAt: START,
    });
    expect(items.map((item) => ({ ...item, id: '' }))).toEqual([
      {
        id: '',
        listId: list.id,
        name: 'Rice',
        nameKey: 'rice',
        quantity: 2,
        checked: false,
        sources: [{ sectionName: 'Dinner', subsectionName: 'Risotto' }],
        order: 0,
        createdAt: START,
        updatedAt: START,
      },
      {
        id: '',
        listId: list.id,
        name: 'Batteries',
        nameKey: 'batteries',
        note: 'AA',
        quantity: 1,
        checked: true,
        checkedAt: START,
        sources: [],
        order: 1,
        createdAt: START,
        updatedAt: START,
      },
    ]);
    expect(await db.lists.toArray()).toEqual([list]);
    expect(await db.listItems.count()).toBe(2);
    expect(await getMeta('firstDataAt')).toBeUndefined();
  });

  it('numbers the order among lists with the same status and archives with archivedAt', async () => {
    await seedList('Alpha', []);
    await seedList('Bravo', []);

    const { list } = await seedList('Old', [], { status: 'archived' });

    expect(list).toMatchObject({ status: 'archived', order: 0, archivedAt: START });
  });

  it('throws on two items with the same nameKey and writes nothing', async () => {
    await expect(seedList('Shopping 9 Dec', [{ name: 'Rice' }, { name: ' rice' }])).rejects.toThrow(
      'seedList: duplicate item  rice',
    );
    expect(await db.lists.count()).toBe(0);
  });
});
