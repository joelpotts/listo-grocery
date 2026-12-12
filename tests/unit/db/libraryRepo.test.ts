import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetClock } from '@/db/clock';
import {
  countSectionContents,
  createItem,
  createSection,
  createSubsection,
  deleteItem,
  deleteSection,
  deleteSubsection,
  findSectionByName,
  findSubsectionByName,
  getLibraryTree,
  getSectionTree,
  getSectionsWithCounts,
  getSubsectionNode,
  moveItem,
  reorderItems,
  reorderSections,
  reorderSubsections,
  sortItemsAZ,
  sortSectionItemsAZ,
  sortSectionsAZ,
  updateItem,
  updateSection,
  updateSubsection,
} from '@/db/libraryRepo';
import { getMeta } from '@/db/metaRepo';
import { db } from '@/db/schema';
import { restoreSnapshot } from '@/db/snapshots';
import type { AppError, Result } from '@/domain/types';

import { seedLibrary } from '../helpers/builders';
import { fixedClock, resetDb } from '../helpers/db';

const DINNER_SEED = {
  Breakfast: ['Oats'],
  Dinner: {
    Risotto: ['Rice', 'Chicken stock', 'Parmesan'],
    Pasta: ['Spaghetti', 'Parmesan'],
  },
};

const START = 10_000;

beforeEach(async () => {
  await resetDb();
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
    throw new Error(`expected ok, got ${result.error.message}`);
  }
  return result.value;
}

async function allTables(): Promise<unknown> {
  return {
    sections: await db.sections.toArray(),
    subsections: await db.subsections.toArray(),
    items: await db.items.toArray(),
  };
}

async function itemNames(containerId: string | null, sectionId?: string): Promise<string[]> {
  const items =
    containerId === null
      ? await db.items
          .where('sectionId')
          .equals(sectionId ?? '')
          .filter((i) => i.subsectionId === null)
          .toArray()
      : await db.items.where('subsectionId').equals(containerId).toArray();
  return items.sort((a, b) => a.order - b.order).map((item) => item.name);
}

describe('create and validation', () => {
  it('stores a trimmed section with order and timestamps, then appends the next', async () => {
    const clock = fixedClock(START);

    const first = valueOf(await createSection({ name: ' Dinner ' }));
    clock.advance(5);
    const second = valueOf(await createSection({ name: 'Lunch' }));

    expect(first).toEqual({
      id: first.id,
      name: 'Dinner',
      order: 0,
      createdAt: START,
      updatedAt: START,
    });
    expect(second.order).toBe(1);
    expect(await db.sections.get(first.id)).toEqual(first);
  });

  it.each([
    ['79 characters', 'a'.repeat(79), true],
    ['80 characters', 'a'.repeat(80), true],
    ['81 characters', 'a'.repeat(81), false],
  ])('name of %s', async (_label, name, isAccepted) => {
    const result = await createSection({ name });

    expect(result.ok).toBe(isAccepted);
    if (!result.ok) {
      expect(result.error).toMatchObject({ code: 'too_long', field: 'name' });
    }
  });

  it.each([[''], ['   ']])('rejects the empty name %j as required', async (name) => {
    expect(await createSection({ name })).toEqual({
      ok: false,
      error: { code: 'required', message: 'Enter a name.', field: 'name' },
    });
  });

  it.each([
    ['199 characters', 'x'.repeat(199), 'x'.repeat(199)],
    ['200 characters', 'x'.repeat(200), 'x'.repeat(200)],
    ['whitespace only', '  ', undefined],
  ])('note of %s', async (_label, note, expected) => {
    const section = valueOf(await createSection({ name: 'Dinner', note }));

    expect(section.note).toBe(expected);
    expect('note' in (await db.sections.get(section.id))!).toBe(expected !== undefined);
  });

  it('rejects a note of 201 characters with too_long on the note field', async () => {
    const error = errorOf(await createSection({ name: 'Dinner', note: 'x'.repeat(201) }));

    expect(error).toMatchObject({ code: 'too_long', field: 'note' });
  });

  it('checks existence, then name, then note, then duplicate', async () => {
    const { subsections } = await seedLibrary(DINNER_SEED);
    const risotto = subsections['Dinner › Risotto']!;
    const container = { sectionId: risotto.sectionId, subsectionId: risotto.id };

    expect(errorOf(await updateItem('unknown', { name: '' })).code).toBe('not_found');
    expect(errorOf(await createItem(container, { name: '', note: 'x'.repeat(201) }))).toMatchObject(
      {
        code: 'required',
        field: 'name',
      },
    );
    expect(
      errorOf(await createItem(container, { name: 'Rice', note: 'x'.repeat(201) })),
    ).toMatchObject({ code: 'too_long', field: 'note' });
  });

  it('does not save anything when validation fails', async () => {
    await createSection({ name: '' });

    expect(await db.sections.count()).toBe(0);
  });
});

describe('uniqueness', () => {
  it('rejects a section name taken by another section, ignoring case', async () => {
    await seedLibrary({ Dinner: [] });

    const error = errorOf(await createSection({ name: 'dinner' }));

    expect(error).toEqual({
      code: 'duplicate',
      message: 'There is already a section called Dinner.',
      field: 'name',
    });
  });

  it('names the taken section as stored when a rename clashes', async () => {
    const { sections } = await seedLibrary({ Dinner: [], Lunch: [] });

    const error = errorOf(await updateSection(sections.Lunch!.id, { name: 'DINNER' }));

    expect(error.message).toBe('There is already a section called Dinner.');
  });

  it('rejects a subsection name in the same section but allows it in another', async () => {
    const { sections } = await seedLibrary({ Dinner: { Risotto: [] }, Lunch: {} });

    const error = errorOf(await createSubsection(sections.Dinner!.id, { name: 'risotto' }));

    expect(error.message).toBe('There is already a subsection called Risotto here.');
    expect((await createSubsection(sections.Lunch!.id, { name: 'Risotto' })).ok).toBe(true);
  });

  it('rejects an item name in direct items and in a subsection, per container', async () => {
    const { sections, subsections } = await seedLibrary({
      Dinner: { '': ['Rice'], Risotto: ['Rice'] },
    });
    const dinner = sections.Dinner!;
    const risotto = subsections['Dinner › Risotto']!;

    const direct = await createItem(
      { sectionId: dinner.id, subsectionId: null },
      { name: ' rice ' },
    );
    const nested = await createItem(
      { sectionId: dinner.id, subsectionId: risotto.id },
      { name: 'RICE' },
    );

    // The message names the stored item, not the typed name.
    expect(errorOf(direct).message).toBe('Rice is already in this section.');
    expect(errorOf(nested).message).toBe('Rice is already in Risotto.');
  });

  it('allows the same item name in two subsections', async () => {
    const { subsections } = await seedLibrary({ Dinner: { Risotto: ['Rice'], Pasta: [] } });
    const pasta = subsections['Dinner › Pasta']!;

    const result = await createItem(
      { sectionId: pasta.sectionId, subsectionId: pasta.id },
      { name: 'Rice' },
    );

    expect(result.ok).toBe(true);
  });

  it('treats Crème and Creme as different names (D11)', async () => {
    await seedLibrary({ Crème: [] });

    expect((await createSection({ name: 'Creme' })).ok).toBe(true);
  });

  it('allows renaming a section to a case change of its own name', async () => {
    const { sections } = await seedLibrary({ Dinner: [] });

    const section = valueOf(await updateSection(sections.Dinner!.id, { name: 'DINNER' }));

    expect(section.name).toBe('DINNER');
  });

  it('rejects renaming a subsection and an item to a sibling name', async () => {
    const { subsections, items } = await seedLibrary({
      Dinner: { Risotto: ['Rice', 'Parmesan'], Pasta: [] },
    });
    const risotto = subsections['Dinner › Risotto']!;
    const pasta = subsections['Dinner › Pasta']!;

    const subsection = errorOf(await updateSubsection(pasta.id, { name: 'risotto' }));
    const item = errorOf(await updateItem(items[0]!.id, { name: 'parmesan' }));

    expect(subsection.message).toBe('There is already a subsection called Risotto here.');
    expect(item.message).toBe('Parmesan is already in Risotto.');
    expect(risotto.name).toBe('Risotto');
  });
});

describe('missing records', () => {
  it('returns not_found for unknown ids and containers, and for a mismatched subsection', async () => {
    const { sections, subsections, items } = await seedLibrary(DINNER_SEED);
    const risotto = subsections['Dinner › Risotto']!;
    const notFound = { ok: false, error: { code: 'not_found', message: '' } };

    expect(await updateSection('x', { name: 'A' })).toEqual(notFound);
    expect(await updateSubsection('x', { name: 'A' })).toEqual(notFound);
    expect(await updateItem('x', { name: 'A' })).toEqual(notFound);
    expect(await createSubsection('x', { name: 'A' })).toEqual(notFound);
    expect(await createItem({ sectionId: 'x', subsectionId: null }, { name: 'A' })).toEqual(
      notFound,
    );
    expect(await moveItem('x', { sectionId: sections.Dinner!.id, subsectionId: null })).toEqual(
      notFound,
    );
    expect(
      await moveItem(items[0]!.id, { sectionId: sections.Breakfast!.id, subsectionId: risotto.id }),
    ).toEqual(notFound);
  });

  it('returns the empty snapshot for deletes of unknown ids and changes nothing', async () => {
    await seedLibrary(DINNER_SEED);
    const before = await allTables();

    expect(await deleteSection('x')).toEqual({ label: '', put: {} });
    expect(await deleteSubsection('x')).toEqual({ label: '', put: {} });
    expect(await deleteItem('x')).toEqual({ label: '', put: {} });

    expect(await allTables()).toEqual(before);
    expect(await countSectionContents('x')).toEqual({ subsections: 0, items: 0 });
  });
});

describe('updates', () => {
  it('writes nothing when name and note are unchanged', async () => {
    const clock = fixedClock(START);
    const { sections } = await seedLibrary({ Dinner: [] });
    clock.advance(1000);

    const section = valueOf(await updateSection(sections.Dinner!.id, { name: 'Dinner' }));

    expect(section.updatedAt).toBe(START);
    expect((await db.sections.get(section.id))!.updatedAt).toBe(START);
  });

  it('updates the note, removes it when emptied, and bumps updatedAt', async () => {
    const clock = fixedClock(START);
    const { sections } = await seedLibrary({ Dinner: [] });
    const id = sections.Dinner!.id;
    clock.advance(1000);

    await updateSection(id, { name: 'Dinner', note: ' Hot ' });
    expect(await db.sections.get(id)).toMatchObject({ note: 'Hot', updatedAt: START + 1000 });

    await updateSection(id, { name: 'Dinner', note: '' });
    expect('note' in (await db.sections.get(id))!).toBe(false);
  });
});

describe('cascade deletes and undo', () => {
  it('deleteSection removes the section, 2 subsections and 5 items, leaves lists alone, and restores exactly', async () => {
    const { sections } = await seedLibrary(DINNER_SEED);
    await db.lists.add({
      id: 'l',
      name: 'Shopping',
      status: 'active',
      order: 0,
      createdAt: 1,
      updatedAt: 1,
    });
    const before = await allTables();

    const snapshot = await deleteSection(sections.Dinner!.id);

    expect(snapshot.label).toBe('Dinner');
    expect(await db.subsections.count()).toBe(0);
    expect(await db.items.count()).toBe(1);
    expect(await db.sections.count()).toBe(1);
    expect(await db.lists.count()).toBe(1);

    await restoreSnapshot(snapshot);

    expect(await allTables()).toEqual(before);
  });

  it('deleteSubsection removes its items and restores exactly', async () => {
    const { subsections } = await seedLibrary(DINNER_SEED);
    const before = await allTables();

    const snapshot = await deleteSubsection(subsections['Dinner › Risotto']!.id);

    expect(snapshot.label).toBe('Risotto');
    expect(await db.items.count()).toBe(3);
    await restoreSnapshot(snapshot);
    expect(await allTables()).toEqual(before);
  });

  it('deleteItem removes the item and restores exactly', async () => {
    const { items } = await seedLibrary(DINNER_SEED);
    const before = await allTables();

    const snapshot = await deleteItem(items[1]!.id);

    expect(snapshot.label).toBe('Rice');
    expect(await db.items.count()).toBe(5);
    await restoreSnapshot(snapshot);
    expect(await allTables()).toEqual(before);
  });

  it('leaves every table unchanged when deleteSection fails on its last call', async () => {
    const { sections } = await seedLibrary(DINNER_SEED);
    const before = await allTables();
    vi.spyOn(db.sections, 'delete').mockRejectedValueOnce(new Error('boom'));

    await expect(deleteSection(sections.Dinner!.id)).rejects.toThrow('boom');

    expect(await allTables()).toEqual(before);
  });
});

describe('moveItem', () => {
  it('without input to its own container writes nothing', async () => {
    const clock = fixedClock(START);
    const { subsections, items } = await seedLibrary(DINNER_SEED);
    const risotto = subsections['Dinner › Risotto']!;
    clock.advance(1000);
    const before = await allTables();

    const result = await moveItem(items[1]!.id, {
      sectionId: risotto.sectionId,
      subsectionId: risotto.id,
    });

    expect(valueOf(result)).toEqual({ label: 'Rice', put: {} });
    expect(await allTables()).toEqual(before);
  });

  it('renames in place with input, keeps order, and the snapshot restores the old name', async () => {
    const { subsections, items } = await seedLibrary(DINNER_SEED);
    const risotto = subsections['Dinner › Risotto']!;
    const rice = items[1]!;
    const before = await allTables();

    const snapshot = valueOf(
      await moveItem(
        rice.id,
        { sectionId: risotto.sectionId, subsectionId: risotto.id },
        { name: 'Arborio rice' },
      ),
    );

    expect(await db.items.get(rice.id)).toMatchObject({ name: 'Arborio rice', order: rice.order });
    await restoreSnapshot(snapshot);
    expect(await allTables()).toEqual(before);
  });

  it('rejects an in-place rename to a name already in the container', async () => {
    const { subsections, items } = await seedLibrary(DINNER_SEED);
    const risotto = subsections['Dinner › Risotto']!;

    const result = await moveItem(
      items[1]!.id,
      { sectionId: risotto.sectionId, subsectionId: risotto.id },
      { name: 'Parmesan' },
    );

    expect(errorOf(result)).toEqual({
      code: 'duplicate',
      message: 'Parmesan is already in Risotto.',
      field: 'name',
    });
  });

  it('saves neither move nor rename when the new name is taken in the target', async () => {
    const { subsections, items } = await seedLibrary(DINNER_SEED);
    const pasta = subsections['Dinner › Pasta']!;
    const before = await allTables();

    const result = await moveItem(
      items[1]!.id,
      { sectionId: pasta.sectionId, subsectionId: pasta.id },
      { name: 'Parmesan' },
    );

    expect(errorOf(result).code).toBe('duplicate');
    expect(await allTables()).toEqual(before);
  });

  it('saves nothing when the input name or note is invalid', async () => {
    const { subsections, items } = await seedLibrary(DINNER_SEED);
    const pasta = subsections['Dinner › Pasta']!;
    const target = { sectionId: pasta.sectionId, subsectionId: pasta.id };
    const before = await allTables();

    expect(errorOf(await moveItem(items[1]!.id, target, { name: ' ' })).code).toBe('required');
    expect(
      errorOf(await moveItem(items[1]!.id, target, { name: 'Rice', note: 'x'.repeat(201) })).field,
    ).toBe('note');
    expect(await allTables()).toEqual(before);
  });

  it('moves and renames in one write, and the snapshot restores name, note, container and order', async () => {
    const { subsections, items } = await seedLibrary(DINNER_SEED);
    const pasta = subsections['Dinner › Pasta']!;
    const before = await allTables();

    const snapshot = valueOf(
      await moveItem(
        items[1]!.id,
        { sectionId: pasta.sectionId, subsectionId: pasta.id },
        { name: 'Arborio rice', note: 'Carnaroli works' },
      ),
    );

    expect(await db.items.get(items[1]!.id)).toMatchObject({
      name: 'Arborio rice',
      note: 'Carnaroli works',
      subsectionId: pasta.id,
      order: 2,
    });
    await restoreSnapshot(snapshot);
    expect(await allTables()).toEqual(before);
  });

  it('appends at max order + 1 in the target and restores to the old order', async () => {
    const clock = fixedClock(START);
    const { subsections, items } = await seedLibrary(DINNER_SEED);
    const pasta = subsections['Dinner › Pasta']!;
    const rice = items[1]!;
    clock.advance(500);
    const before = await allTables();

    const snapshot = valueOf(
      await moveItem(rice.id, { sectionId: pasta.sectionId, subsectionId: pasta.id }),
    );

    expect(await db.items.get(rice.id)).toMatchObject({
      subsectionId: pasta.id,
      order: 2,
      updatedAt: START + 500,
    });
    expect(snapshot).toEqual({ label: 'Rice', put: { items: [rice] } });
    await restoreSnapshot(snapshot);
    expect(await allTables()).toEqual(before);
  });

  it('rejects moving into a subsection that has the name, with the typed name', async () => {
    const { subsections, items } = await seedLibrary(DINNER_SEED);
    const pasta = subsections['Dinner › Pasta']!;
    const before = await allTables();

    const result = await moveItem(items[3]!.id, {
      sectionId: pasta.sectionId,
      subsectionId: pasta.id,
    });

    expect(errorOf(result).message).toBe('Parmesan is already in Pasta.');
    expect(await allTables()).toEqual(before);
  });

  it('rejects moving into a section whose direct items have the name, with the section name', async () => {
    const { sections, items } = await seedLibrary({
      Breakfast: ['Rice'],
      Dinner: { Risotto: ['Rice'] },
    });

    const result = await moveItem(items[1]!.id, {
      sectionId: sections.Breakfast!.id,
      subsectionId: null,
    });

    expect(errorOf(result).message).toBe('Rice is already in Breakfast.');
  });
});

describe('reorder and sort', () => {
  it('reorderSections, reorderSubsections and reorderItems rewrite order 0…n−1', async () => {
    const { sections, subsections, items } = await seedLibrary(DINNER_SEED);
    const risotto = subsections['Dinner › Risotto']!;
    const pasta = subsections['Dinner › Pasta']!;
    const [rice, stock, parmesan] = items.slice(1, 4);

    await reorderSections([sections.Dinner!.id, sections.Breakfast!.id]);
    await reorderSubsections(sections.Dinner!.id, [pasta.id, risotto.id]);
    await reorderItems({ sectionId: risotto.sectionId, subsectionId: risotto.id }, [
      parmesan!.id,
      rice!.id,
      stock!.id,
    ]);

    expect((await db.sections.orderBy('order').toArray()).map((s) => [s.name, s.order])).toEqual([
      ['Dinner', 0],
      ['Breakfast', 1],
    ]);
    expect(await db.subsections.toArray()).toHaveLength(2);
    expect((await db.subsections.get(pasta.id))!.order).toBe(0);
    expect(await itemNames(risotto.id)).toEqual(['Parmesan', 'Rice', 'Chicken stock']);
  });

  it('throws RangeError and changes nothing for a wrong id set', async () => {
    const { sections, subsections } = await seedLibrary(DINNER_SEED);
    const risotto = subsections['Dinner › Risotto']!;
    const before = await allTables();

    await expect(reorderSections([sections.Dinner!.id])).rejects.toThrow(
      new RangeError('reorderSections: orderedIds must match the siblings'),
    );
    await expect(reorderSections([sections.Dinner!.id, sections.Dinner!.id])).rejects.toThrow(
      RangeError,
    );
    await expect(reorderSubsections(sections.Dinner!.id, [risotto.id, 'x'])).rejects.toThrow(
      'reorderSubsections: orderedIds must match the siblings',
    );
    await expect(
      reorderItems({ sectionId: risotto.sectionId, subsectionId: risotto.id }, []),
    ).rejects.toThrow('reorderItems: orderedIds must match the siblings');

    expect(await allTables()).toEqual(before);
  });

  it('sortSectionsAZ sorts naturally and case-insensitively without touching updatedAt', async () => {
    const clock = fixedClock(START);
    await seedLibrary({ dinner: [], Breakfast: [], 'item 10': [], 'item 2': [] });
    clock.advance(1000);

    await sortSectionsAZ();

    const sections = await db.sections.orderBy('order').toArray();
    expect(sections.map((s) => s.name)).toEqual(['Breakfast', 'dinner', 'item 2', 'item 10']);
    expect(sections.map((s) => s.order)).toEqual([0, 1, 2, 3]);
    expect(sections.every((s) => s.updatedAt === START)).toBe(true);
  });

  it('keeps ties in their current order', async () => {
    const { sections } = await seedLibrary({ Dinner: { '': ['Creme', 'b', 'Crème'] } });
    const container = { sectionId: sections.Dinner!.id, subsectionId: null };

    await sortItemsAZ(container);

    expect(await itemNames(null, sections.Dinner!.id)).toEqual(['b', 'Creme', 'Crème']);
  });

  it('sortSectionItemsAZ sorts direct items and each subsection but keeps subsection order', async () => {
    const clock = fixedClock(START);
    const { sections, subsections } = await seedLibrary({
      Dinner: { '': ['Salt', 'Bay'], Risotto: ['Rice', 'Cheese'], Pasta: ['Spaghetti', 'Basil'] },
    });
    const risotto = subsections['Dinner › Risotto']!;
    const pasta = subsections['Dinner › Pasta']!;
    clock.advance(1000);

    await sortSectionItemsAZ(sections.Dinner!.id);

    expect(await itemNames(null, sections.Dinner!.id)).toEqual(['Bay', 'Salt']);
    expect(await itemNames(risotto.id)).toEqual(['Cheese', 'Rice']);
    expect(await itemNames(pasta.id)).toEqual(['Basil', 'Spaghetti']);
    const subsectionOrder = (await db.subsections.toArray()).sort((a, b) => a.order - b.order);
    expect(subsectionOrder.map((s) => s.name)).toEqual(['Risotto', 'Pasta']);
    expect((await db.items.toArray()).every((i) => i.updatedAt === START)).toBe(true);
  });

  it('sortItemsAZ touches only its container', async () => {
    const { subsections } = await seedLibrary({
      Dinner: { Risotto: ['Rice', 'Cheese'], Pasta: ['Spaghetti', 'Basil'] },
    });
    const risotto = subsections['Dinner › Risotto']!;
    const pasta = subsections['Dinner › Pasta']!;

    await sortItemsAZ({ sectionId: risotto.sectionId, subsectionId: risotto.id });

    expect(await itemNames(risotto.id)).toEqual(['Cheese', 'Rice']);
    expect(await itemNames(pasta.id)).toEqual(['Spaghetti', 'Basil']);
  });
});

describe('reads', () => {
  it('getSectionsWithCounts lists sections by order with direct plus nested counts', async () => {
    await seedLibrary(DINNER_SEED);

    const summaries = await getSectionsWithCounts();

    expect(summaries.map((s) => [s.name, s.itemCount])).toEqual([
      ['Breakfast', 1],
      ['Dinner', 5],
    ]);
  });

  it('getSectionTree returns items and subsections by order, and null for an unknown id', async () => {
    const { sections } = await seedLibrary({
      Dinner: { '': ['Salt'], Risotto: ['Rice', 'Chicken stock'] },
    });

    const tree = (await getSectionTree(sections.Dinner!.id))!;

    expect(tree.items.map((i) => i.name)).toEqual(['Salt']);
    expect(tree.subsections.map((s) => [s.name, s.items.map((i) => i.name)])).toEqual([
      ['Risotto', ['Rice', 'Chicken stock']],
    ]);
    expect(await getSectionTree('x')).toBeNull();
  });

  it('getSubsectionNode returns the subsection with its items and section name, or null', async () => {
    const { subsections } = await seedLibrary(DINNER_SEED);

    const node = (await getSubsectionNode(subsections['Dinner › Risotto']!.id))!;

    expect(node.name).toBe('Risotto');
    expect(node.items.map((i) => i.name)).toEqual(['Rice', 'Chicken stock', 'Parmesan']);
    expect(node.sectionName).toBe('Dinner');
    expect(await getSubsectionNode('x')).toBeNull();
  });

  it('getLibraryTree returns every section as a tree', async () => {
    await seedLibrary(DINNER_SEED);

    const trees = await getLibraryTree();

    expect(trees.map((t) => [t.name, t.items.length, t.subsections.length])).toEqual([
      ['Breakfast', 1, 0],
      ['Dinner', 0, 2],
    ]);
  });

  it('finds sections and subsections by nameKey', async () => {
    const { sections } = await seedLibrary(DINNER_SEED);

    expect((await findSectionByName(' DINNER '))!.id).toBe(sections.Dinner!.id);
    expect(await findSectionByName('Dînner')).toBeNull();
    expect((await findSubsectionByName(sections.Dinner!.id, 'risotto'))!.name).toBe('Risotto');
    expect(await findSubsectionByName(sections.Breakfast!.id, 'risotto')).toBeNull();
  });

  it('countSectionContents counts subsections and all items', async () => {
    const { sections } = await seedLibrary(DINNER_SEED);

    expect(await countSectionContents(sections.Dinner!.id)).toEqual({ subsections: 2, items: 5 });
  });
});

describe('first data', () => {
  it('sets firstDataAt on the first create and keeps it on later creates', async () => {
    const clock = fixedClock(START);
    const section = valueOf(await createSection({ name: 'Dinner' }));
    clock.advance(1000);

    await createItem({ sectionId: section.id, subsectionId: null }, { name: 'Rice' });

    expect(await getMeta('firstDataAt')).toBe(START);
  });

  it('does not set firstDataAt when the create fails validation', async () => {
    fixedClock(START);

    await createSection({ name: '' });

    expect(await getMeta('firstDataAt')).toBeUndefined();
  });
});

describe('seedLibrary', () => {
  it('builds the example with names, containers and order', async () => {
    const seeded = await seedLibrary(DINNER_SEED);

    expect(Object.keys(seeded.sections)).toEqual(['Breakfast', 'Dinner']);
    expect(Object.keys(seeded.subsections)).toEqual(['Dinner › Risotto', 'Dinner › Pasta']);
    expect(seeded.items.map((i) => i.name)).toEqual([
      'Oats',
      'Rice',
      'Chicken stock',
      'Parmesan',
      'Spaghetti',
      'Parmesan',
    ]);
    expect(seeded.sections.Dinner!.order).toBe(1);
    expect(seeded.items[1]).toMatchObject({
      subsectionId: seeded.subsections['Dinner › Risotto']!.id,
      order: 0,
    });
    expect(seeded.items[3]!.order).toBe(2);
  });

  it('throws on a duplicate name', async () => {
    await expect(seedLibrary({ Dinner: ['Rice', 'rice'] })).rejects.toThrow(
      'seedLibrary: Rice is already in this section.',
    );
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

  it('a section restored by undo comes back before a section created meanwhile', async () => {
    const clock = fixedClock(new Date(2026, 11, 9, 12).getTime());
    valueOfSection(await createSection({ name: 'Breakfast' }));
    clock.advance(1000);
    const dinner = valueOfSection(await createSection({ name: 'Dinner' }));
    const snapshot = await deleteSection(dinner.id);
    clock.advance(1000);
    const lunch = valueOfSection(await createSection({ name: 'Lunch' }));
    expect(lunch.order).toBe(dinner.order);

    await restoreSnapshot(snapshot);

    expect((await getSectionsWithCounts()).map((section) => section.name)).toEqual([
      'Breakfast',
      'Dinner',
      'Lunch',
    ]);
  });
});

function valueOfSection<T>(result: Result<T>): T {
  if (!result.ok) {
    throw new Error(`expected ok, got ${result.error.code}`);
  }
  return result.value;
}
