import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { countData, deleteAllData } from '@/db/maintenance';
import { setMeta } from '@/db/metaRepo';
import { db } from '@/db/schema';

import { seedLibrary, seedList } from '../helpers/builders';
import { readDataTables, resetDb } from '../helpers/db';

beforeEach(resetDb);
afterEach(() => vi.restoreAllMocks());

async function readAllTables(): Promise<Record<string, unknown[]>> {
  return { ...(await readDataTables()), meta: await db.meta.toArray() };
}

describe('countData', () => {
  it('is zero on an empty database', async () => {
    expect(await countData()).toEqual({ sections: 0, lists: 0 });
  });

  it('counts all sections and all lists, active and archived', async () => {
    await seedLibrary({ Dinner: ['Rice'], Lunch: [] });
    await seedList('Shopping', []);
    await seedList('Old', [], { status: 'archived' });

    expect(await countData()).toEqual({ sections: 2, lists: 2 });
  });
});

describe('deleteAllData', () => {
  it('clears all six tables', async () => {
    await seedLibrary({ Dinner: ['Rice'] });
    await seedList('Shopping', [{ name: 'Milk' }]);
    await setMeta('theme', 'dark');

    await deleteAllData();

    for (const rows of Object.values(await readAllTables())) {
      expect(rows).toEqual([]);
    }
  });

  it('rejects and leaves every table unchanged when one clear fails', async () => {
    await seedLibrary({ Dinner: ['Rice'] });
    await seedList('Shopping', [{ name: 'Milk' }]);
    await setMeta('theme', 'dark');
    const before = await readAllTables();
    vi.spyOn(db.meta, 'clear').mockRejectedValue(new Error('refused'));

    await expect(deleteAllData()).rejects.toThrow();

    expect(await readAllTables()).toEqual(before);
  });
});
