import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetClock } from '@/db/clock';
import {
  mergeListItemsInto,
  mergeSectionInto,
  saveListImport,
  saveSectionImport,
  saveSubsectionImport,
} from '@/db/importRepo';
import { db } from '@/db/schema';
import type { ListEnvelope, SharedSection } from '@/sharing/envelope';

import { listEnvelope, sectionEnvelope, subsectionEnvelope } from '../../fixtures/share-codes';
import { seedLibrary, seedList } from '../helpers/builders';
import { fixedClock, readDataTables, resetDb } from '../helpers/db';

const START = 70_000;
const LATER = 1_000;

let clock: ReturnType<typeof fixedClock>;

beforeEach(async () => {
  await resetDb();
  clock = fixedClock(START);
});
afterEach(() => {
  resetClock();
  vi.restoreAllMocks();
});

const dinner = sectionEnvelope.d;
const shopping = listEnvelope.d;

/** Dinner with a new subsection and new items for an existing Dinner { Risotto: [Rice] }. */
const dinnerWithMore: SharedSection = {
  n: 'Dinner',
  i: [['Salt']],
  s: [
    { n: 'Risotto', i: [['Rice'], ['Saffron']] },
    { n: 'Soup', i: [['Leeks']] },
  ],
};

/** For an existing "Shopping 9 Dec" with Milk: one changed item (Milk gets a note) and one appended. */
const shoppingWithMore: ListEnvelope['d'] = {
  n: 'Shopping 9 Dec',
  i: [
    ['Milk', 1, 'Oat'],
    ['Lemons', 3],
  ],
};

describe('clash re-check inside the transaction', () => {
  it.each(['merge', 'replace'] as const)(
    'saveSectionImport %s with no Dinner saves a new Dinner without a snapshot',
    async (choice) => {
      const result = await saveSectionImport(dinner, choice);

      expect(result).toEqual({ sectionId: expect.any(String), name: 'Dinner', created: 8 });
      expect((await db.sections.toArray()).map((section) => section.name)).toEqual(['Dinner']);
    },
  );

  it('saveSectionImport new with Dinner present saves "Dinner (2)"', async () => {
    await seedLibrary({ Dinner: [] });

    const result = await saveSectionImport(dinner, 'new');

    expect(result.name).toBe('Dinner (2)');
    expect(await db.sections.count()).toBe(2);
  });

  it('saveListImport keepBoth with no clash saves the imported name', async () => {
    expect((await saveListImport(shopping, 'keepBoth')).name).toBe('Shopping 9 Dec');
  });

  it('saveSubsectionImport merge with no clash adds the subsection', async () => {
    const library = await seedLibrary({ Dinner: [] });

    const result = await saveSubsectionImport(
      subsectionEnvelope.d,
      { sectionId: library.sections.Dinner?.id ?? '' },
      'merge',
    );

    expect(result).toMatchObject({ name: 'Risotto', sectionName: 'Dinner', created: 4 });
    expect(result).not.toHaveProperty('snapshot');
  });
});

describe('saveSubsectionImport targets', () => {
  it('creates the new section and the subsection in one write', async () => {
    await seedLibrary({ Breakfast: [] });

    const result = await saveSubsectionImport(
      subsectionEnvelope.d,
      { newSectionName: ' Dinner ' },
      'new',
    );

    const section = await db.sections.get(result.sectionId);
    expect(result).toMatchObject({ name: 'Risotto', sectionName: 'Dinner', created: 5 });
    expect(section).toMatchObject({ name: 'Dinner', order: 1 });
    expect((await db.subsections.get(result.subsectionId))?.order).toBe(0);
  });

  it.each([
    ['an existing section name', 'dinner'],
    ['an empty name', '   '],
    ['a name over 80 characters', 'A'.repeat(81)],
  ])('throws for %s and writes nothing', async (_case, newSectionName) => {
    await seedLibrary({ Dinner: ['Rice'] });
    const before = await readDataTables();

    await expect(
      saveSubsectionImport(subsectionEnvelope.d, { newSectionName }, 'new'),
    ).rejects.toThrow('importSubsection: invalid newSectionName');

    expect(await readDataTables()).toEqual(before);
  });

  it('throws for an unknown section and writes nothing', async () => {
    await seedLibrary({ Dinner: ['Rice'] });
    const before = await readDataTables();

    await expect(
      saveSubsectionImport(subsectionEnvelope.d, { sectionId: 'no-such-section' }, 'new'),
    ).rejects.toThrow('importSubsection: not found');

    expect(await readDataTables()).toEqual(before);
  });
});

describe('merging twice', () => {
  it('writes nothing for the same section the second time', async () => {
    await seedLibrary({ Dinner: { Risotto: ['Rice'] } });
    await saveSectionImport(dinnerWithMore, 'merge');
    const before = await readDataTables();
    clock.advance(LATER);

    const result = await saveSectionImport(dinnerWithMore, 'merge');

    expect(result.created).toBe(0);
    expect(await readDataTables()).toEqual(before);
  });

  it('writes nothing for the same list the second time', async () => {
    await seedList('Shopping 9 Dec', [{ name: 'Milk', checked: true }]);
    await saveListImport(shoppingWithMore, 'merge');
    const before = await readDataTables();
    clock.advance(LATER);

    const result = await saveListImport(shoppingWithMore, 'merge');

    expect(result.created).toBe(0);
    expect(await readDataTables()).toEqual(before);
  });
});

describe('merge helpers', () => {
  it('mergeListItemsInto needs a transaction', async () => {
    const { list } = await seedList('Weekly', []);

    await expect(mergeListItemsInto(list.id, [])).rejects.toThrow(
      'mergeListItemsInto: needs a transaction',
    );
  });

  it('mergeSectionInto needs a transaction', async () => {
    const library = await seedLibrary({ Dinner: [] });

    await expect(mergeSectionInto(library.sections.Dinner?.id ?? '', dinner)).rejects.toThrow(
      'mergeSectionInto: needs a transaction',
    );
  });

  it('mergeListItemsInto throws for an unknown list', async () => {
    await expect(
      db.transaction('rw', [db.lists, db.listItems], () => mergeListItemsInto('nope', [])),
    ).rejects.toThrow('mergeListItemsInto: not found');
  });

  it('mergeSectionInto throws for an unknown section', async () => {
    await expect(
      db.transaction('rw', [db.sections, db.subsections, db.items], () =>
        mergeSectionInto('nope', dinner),
      ),
    ).rejects.toThrow('mergeSectionInto: not found');
  });

  it('mergeListItemsInto appends unticked items and merges duplicates into the first', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Milk', checked: true }]);

    const counts = await db.transaction('rw', [db.lists, db.listItems], () =>
      mergeListItemsInto(list.id, [
        { name: 'Milk', quantity: 5, note: 'Oat', sources: [] },
        { name: 'Eggs', quantity: 2, sources: [] },
        { name: 'eggs', quantity: 9, note: 'Free range', sources: [{ sectionName: 'Breakfast' }] },
      ]),
    );

    expect(counts).toEqual({ added: 1, changed: 1 });
    const items = (await db.listItems.toArray()).sort((a, b) => a.order - b.order);
    expect(items.map(({ name, quantity, checked }) => [name, quantity, checked])).toEqual([
      ['Milk', 1, true],
      ['Eggs', 2, false],
    ]);
    expect(items[1]).toMatchObject({ note: 'Free range', sources: [{ sectionName: 'Breakfast' }] });
    expect(items[1]).not.toHaveProperty('checkedAt');
  });

  it('mergeSectionInto adds direct items and returns the number of inserted records', async () => {
    const library = await seedLibrary({ Dinner: { Risotto: ['Rice'] } });

    const result = await db.transaction('rw', [db.sections, db.subsections, db.items], () =>
      mergeSectionInto(library.sections.Dinner?.id ?? '', dinnerWithMore),
    );

    expect(result).toEqual({ created: 4 });
    const salt = await db.items.filter((item) => item.name === 'Salt').first();
    expect(salt).toMatchObject({ subsectionId: null, order: 0 });
  });
});

describe('failure part-way', () => {
  async function seedForFailures(): Promise<void> {
    await seedLibrary({ Breakfast: ['Oats'], Dinner: { Risotto: ['Rice'] } });
    await seedList('Shopping 9 Dec', [{ name: 'Milk', checked: true }]);
  }

  it.each<[string, () => Promise<unknown>, () => void]>([
    [
      'section new',
      () => saveSectionImport({ ...dinner, n: 'Lunch' }, 'new'),
      () => vi.spyOn(db.items, 'bulkAdd').mockRejectedValueOnce(new Error('boom')),
    ],
    [
      'section keepBoth',
      () => saveSectionImport(dinner, 'keepBoth'),
      () => vi.spyOn(db.items, 'bulkAdd').mockRejectedValueOnce(new Error('boom')),
    ],
    [
      'section replace',
      () => saveSectionImport(dinner, 'replace'),
      () => vi.spyOn(db.items, 'bulkAdd').mockRejectedValueOnce(new Error('boom')),
    ],
    [
      'section merge',
      () => saveSectionImport(dinnerWithMore, 'merge'),
      () => vi.spyOn(db.items, 'bulkAdd').mockRejectedValueOnce(new Error('boom')),
    ],
    [
      'list new',
      () => saveListImport({ ...shopping, n: 'Picnic' }, 'new'),
      () => vi.spyOn(db.listItems, 'bulkAdd').mockRejectedValueOnce(new Error('boom')),
    ],
    [
      'list keepBoth',
      () => saveListImport(shopping, 'keepBoth'),
      () => vi.spyOn(db.listItems, 'bulkAdd').mockRejectedValueOnce(new Error('boom')),
    ],
    [
      'list replace',
      () => saveListImport(shopping, 'replace'),
      () => vi.spyOn(db.listItems, 'bulkAdd').mockRejectedValueOnce(new Error('boom')),
    ],
    [
      'list merge (after bulkPut)',
      () => saveListImport(shoppingWithMore, 'merge'),
      () => vi.spyOn(db.listItems, 'bulkAdd').mockRejectedValueOnce(new Error('boom')),
    ],
    [
      'subsection new with newSectionName',
      () => saveSubsectionImport(subsectionEnvelope.d, { newSectionName: 'Lunch' }, 'new'),
      () => vi.spyOn(db.items, 'bulkAdd').mockRejectedValueOnce(new Error('boom')),
    ],
  ])('%s leaves every table unchanged', async (_case, run, stub) => {
    await seedForFailures();
    const before = await readDataTables();
    stub();

    await expect(run()).rejects.toThrow('boom');

    expect(await readDataTables()).toEqual(before);
  });

  it('list merge writes the changed item before the appended ones', async () => {
    await seedForFailures();
    const putSpy = vi.spyOn(db.listItems, 'bulkPut');
    const addSpy = vi.spyOn(db.listItems, 'bulkAdd');

    await saveListImport(shoppingWithMore, 'merge');

    expect(putSpy).toHaveBeenCalledTimes(1);
    expect(addSpy).toHaveBeenCalledTimes(1);
    expect(putSpy.mock.invocationCallOrder[0]).toBeLessThan(
      addSpy.mock.invocationCallOrder[0] ?? 0,
    );
  });
});
