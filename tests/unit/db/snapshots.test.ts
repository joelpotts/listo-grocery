import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createItem,
  createSection,
  createSubsection,
  deleteItem,
  deleteSection,
  deleteSubsection,
  moveItem,
} from '@/db/libraryRepo';
import { addAdHocItem, archiveList, deleteListItem } from '@/db/listsRepo';
import { db } from '@/db/schema';
import { restoreSnapshot, UndoConflictError } from '@/db/snapshots';
import type { Snapshot } from '@/db/snapshots';
import type { ListItem, Section, ShoppingList } from '@/domain/types';
import { seedLibrary, seedList } from '../helpers/builders';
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
    subsections: await db.subsections.toArray(),
    items: await db.items.toArray(),
    lists: await db.lists.toArray(),
    listItems: await db.listItems.toArray(),
  };
}

function unwrapValue<T>(result: { ok: true; value: T } | { ok: false }): T {
  if (!result.ok) {
    throw new Error('unexpected repo error');
  }
  return result.value;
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

describe('restoreSnapshot name clashes (PLAN D15)', () => {
  const clashes: [string, () => Promise<Snapshot>, string][] = [
    [
      'a list item name added again',
      async () => {
        const { list, items } = await seedList('Shopping', [{ name: 'Rice' }]);
        const snapshot = await deleteListItem(items[0]?.id ?? '');
        await addAdHocItem(list.id, 'rice');
        return snapshot;
      },
      'listItems',
    ],
    [
      'a library item name created again in its container',
      async () => {
        const library = await seedLibrary({ Dinner: { Risotto: ['Rice'] } });
        const snapshot = await deleteItem(library.items[0]?.id ?? '');
        await createItem(
          {
            sectionId: library.sections.Dinner?.id ?? '',
            subsectionId: library.subsections['Dinner › Risotto']?.id ?? null,
          },
          { name: 'Rice' },
        );
        return snapshot;
      },
      'items',
    ],
    [
      'a section name created again with another case',
      async () => {
        const library = await seedLibrary({ Dinner: ['Rice'] });
        const snapshot = await deleteSection(library.sections.Dinner?.id ?? '');
        await createSection({ name: 'dinner' });
        return snapshot;
      },
      'sections',
    ],
    [
      'a subsection name created again in its section',
      async () => {
        const library = await seedLibrary({ Dinner: { Risotto: ['Rice'] } });
        const dinner = library.sections.Dinner?.id ?? '';
        const snapshot = await deleteSubsection(library.subsections['Dinner › Risotto']?.id ?? '');
        await createSubsection(dinner, { name: 'Risotto' });
        return snapshot;
      },
      'subsections',
    ],
    [
      'a moved item whose old container got the same name',
      async () => {
        const library = await seedLibrary({ Dinner: { Risotto: ['Rice'], Pasta: ['Spaghetti'] } });
        const dinner = library.sections.Dinner?.id ?? '';
        const risotto = library.subsections['Dinner › Risotto']?.id ?? null;
        const pasta = library.subsections['Dinner › Pasta']?.id ?? null;
        const snapshot = unwrapValue(
          await moveItem(library.items[0]?.id ?? '', { sectionId: dinner, subsectionId: pasta }),
        );
        await createItem({ sectionId: dinner, subsectionId: risotto }, { name: 'Rice' });
        return snapshot;
      },
      'items',
    ],
  ];

  it.each(clashes)('refuses %s and writes nothing', async (_name, arrange, table) => {
    const snapshot = await arrange();
    const before = await readAll();

    const attempt = restoreSnapshot(snapshot);

    await expect(attempt).rejects.toBeInstanceOf(UndoConflictError);
    await expect(attempt).rejects.toMatchObject({
      name: 'UndoConflictError',
      message: `restoreSnapshot: ${table} name taken`,
    });
    expect(await readAll()).toEqual(before);
  });

  it('restores an archive snapshot (the list record itself)', async () => {
    const { list } = await seedList('Shopping', [{ name: 'Rice' }]);
    const before = await readAll();
    const snapshot = await archiveList(list.id);

    await restoreSnapshot(snapshot);

    expect(await readAll()).toEqual(before);
  });

  it('restores a move snapshot when nothing with that name was created meanwhile', async () => {
    const library = await seedLibrary({ Dinner: { Risotto: ['Rice'], Pasta: ['Spaghetti'] } });
    const dinner = library.sections.Dinner?.id ?? '';
    const pasta = library.subsections['Dinner › Pasta']?.id ?? null;
    const before = await readAll();
    const snapshot = unwrapValue(
      await moveItem(library.items[0]?.id ?? '', { sectionId: dinner, subsectionId: pasta }),
    );

    await restoreSnapshot(snapshot);

    expect(await readAll()).toEqual(before);
  });

  it('restores a deleted section with its subsections and items', async () => {
    const library = await seedLibrary({
      Dinner: { Risotto: ['Rice', 'Stock'], Pasta: ['Spaghetti'] },
    });
    const before = await readAll();
    const snapshot = await deleteSection(library.sections.Dinner?.id ?? '');

    await restoreSnapshot(snapshot);

    expect(await readAll()).toEqual(before);
  });

  it('restores when remove deletes the clashing record (import Replace shape)', async () => {
    const { list, items } = await seedList('Shopping', [{ name: 'Rice' }]);
    const original = items[0];
    const before = await readAll();
    const clashing = unwrapValue(await addAdHocItem(list.id, 'Basmati')).item;
    await db.listItems.update(clashing.id, { name: 'rice', nameKey: 'rice' });
    await db.listItems.delete(original?.id ?? '');

    await restoreSnapshot({
      label: 'Replace',
      put: { listItems: original ? [original] : [] },
      remove: { listItems: [clashing.id] },
    });

    expect(await readAll()).toEqual(before);
  });
});
