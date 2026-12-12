import { readFileSync } from 'node:fs';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetClock } from '@/db/clock';
import { updateItem } from '@/db/libraryRepo';
import { getMeta } from '@/db/metaRepo';
import { db } from '@/db/schema';
import { restoreSnapshot } from '@/db/snapshots';
import type { Snapshot } from '@/db/snapshots';
import type { ImportChoice } from '@/domain/types';
import type { ListEnvelope, SectionEnvelope } from '@/sharing/envelope';
import { findClash, importList, importSection, importSubsection } from '@/sharing/importer';

import { listEnvelope, sectionEnvelope, subsectionEnvelope } from '../../fixtures/share-codes';
import { seedLibrary, seedList } from '../helpers/builders';
import { fixedClock, readDataTables, resetDb } from '../helpers/db';

const START = 50_000;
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

const listOf = (name: string, items: ListEnvelope['d']['i']): ListEnvelope => ({
  v: 1,
  t: 'list',
  d: { n: name, i: items },
});
const sectionOf = (d: SectionEnvelope['d']): SectionEnvelope => ({ v: 1, t: 'section', d });

function snapshotOf(result: { snapshot?: Snapshot }): Snapshot {
  if (result.snapshot === undefined) {
    throw new Error('expected a snapshot');
  }
  return result.snapshot;
}

async function sectionsByOrder(): Promise<{ name: string; order: number }[]> {
  const sections = await db.sections.orderBy('order').toArray();
  return sections.map(({ name, order }) => ({ name, order }));
}

describe('findClash', () => {
  it('finds an active list with the same nameKey and returns its stored name', async () => {
    const { list } = await seedList('shopping 9 dec', []);

    expect(await findClash(listEnvelope)).toEqual({ id: list.id, name: 'shopping 9 dec' });
  });

  it('ignores archived lists (D7)', async () => {
    await seedList('Shopping 9 Dec', [], { status: 'archived' });

    expect(await findClash(listEnvelope)).toBeNull();
  });

  it('finds a section with the same nameKey', async () => {
    const library = await seedLibrary({ DINNER: [] });

    expect(await findClash(sectionEnvelope)).toEqual({
      id: library.sections.DINNER?.id,
      name: 'DINNER',
    });
  });

  it('finds a subsection only in the target section that has it', async () => {
    const library = await seedLibrary({ Dinner: { Risotto: [] }, Lunch: { Soup: [] } });
    const dinner = library.sections.Dinner?.id ?? '';
    const lunch = library.sections.Lunch?.id ?? '';

    expect(await findClash(subsectionEnvelope, dinner)).toEqual({
      id: library.subsections['Dinner › Risotto']?.id,
      name: 'Risotto',
    });
    expect(await findClash(subsectionEnvelope, lunch)).toBeNull();
  });

  it.each([
    ['no target section', undefined],
    ['an unknown target section', 'no-such-section'],
  ])('returns null for a subsection with %s', async (_case, targetSectionId) => {
    await seedLibrary({ Dinner: { Risotto: [] } });

    expect(await findClash(subsectionEnvelope, targetSectionId)).toBeNull();
  });

  it('keeps accents apart: "Crème" does not clash with "Creme" (D11)', async () => {
    await seedLibrary({ Creme: [] });

    expect(await findClash(sectionOf({ n: 'Crème', i: [], s: [] }))).toBeNull();
  });
});

describe('import as new', () => {
  it('adds the Dinner fixture with children in envelope order and notes the first data', async () => {
    const result = await importSection(sectionEnvelope, 'new');

    expect(result).toEqual({ sectionId: expect.any(String), name: 'Dinner' });
    expect(await db.sections.count()).toBe(1);
    const subsections = (await db.subsections.toArray()).sort((a, b) => a.order - b.order);
    expect(subsections.map(({ name, order }) => ({ name, order }))).toEqual([
      { name: 'Risotto', order: 0 },
      { name: 'Pasta', order: 1 },
    ]);
    const items = await db.items.toArray();
    expect(items).toHaveLength(5);
    const risotto = items
      .filter((item) => item.subsectionId === subsections[0]?.id)
      .sort((a, b) => a.order - b.order);
    expect(risotto.map(({ name, order }) => ({ name, order }))).toEqual([
      { name: 'Rice', order: 0 },
      { name: 'Chicken stock', order: 1 },
      { name: 'Parmesan', order: 2 },
    ]);
    expect(items.every((item) => item.createdAt === START && item.updatedAt === START)).toBe(true);
    expect(await getMeta('firstDataAt')).toBe(START);
  });

  it('adds a list at the end of the active lists with unticked items, quantities and sources', async () => {
    await seedList('Weekly', []);
    await seedList('Party', []);
    await seedList('Old', [], { status: 'archived' });
    await db.lists.filter((list) => list.name === 'Old').modify({ order: 9 });

    const result = await importList(listEnvelope, 'new');

    const list = await db.lists.get(result.listId);
    expect(result).toEqual({ listId: expect.any(String), name: 'Shopping 9 Dec' });
    expect(list).toMatchObject({ name: 'Shopping 9 Dec', status: 'active', order: 2 });
    const items = (await db.listItems.where('listId').equals(result.listId).toArray()).sort(
      (a, b) => a.order - b.order,
    );
    expect(items).toEqual([
      {
        id: expect.any(String),
        listId: result.listId,
        name: 'Milk',
        nameKey: 'milk',
        quantity: 2,
        checked: false,
        sources: [],
        order: 0,
        createdAt: START,
        updatedAt: START,
      },
      {
        id: expect.any(String),
        listId: result.listId,
        name: 'Parmesan',
        nameKey: 'parmesan',
        quantity: 1,
        checked: false,
        sources: [
          { sectionName: 'Dinner', subsectionName: 'Risotto' },
          { sectionName: 'Dinner', subsectionName: 'Pasta' },
        ],
        order: 1,
        createdAt: START,
        updatedAt: START,
      },
    ]);
  });

  it('maps a one-name source to a section-only source', async () => {
    const result = await importList(listOf('Picnic', [['Bread', 1, '', [['Bakery']]]]), 'new');

    const [bread] = await db.listItems.where('listId').equals(result.listId).toArray();
    expect(bread?.sources).toEqual([{ sectionName: 'Bakery' }]);
    expect(bread).not.toHaveProperty('note');
  });

  it('adds a subsection at the end of the target section', async () => {
    const library = await seedLibrary({ Dinner: { Pasta: ['Spaghetti'], Soup: [] } });
    const dinner = library.sections.Dinner?.id ?? '';

    const result = await importSubsection(subsectionEnvelope, { sectionId: dinner }, 'new');

    expect(result).toEqual({
      sectionId: dinner,
      subsectionId: expect.any(String),
      name: 'Risotto',
      sectionName: 'Dinner',
    });
    expect((await db.subsections.get(result.subsectionId))?.order).toBe(2);
    expect(await db.items.where('subsectionId').equals(result.subsectionId).count()).toBe(3);
  });
});

describe('import with merge', () => {
  it('merges a list by the list rules and keeps the list as it was', async () => {
    const { list } = await seedList('Shopping 9 Dec', [
      { name: 'Milk' },
      {
        name: 'Parmesan',
        quantity: 2,
        checked: true,
        sources: [{ sectionName: 'Dinner', subsectionName: 'Risotto' }],
      },
    ]);
    const [milk, parmesan] = (await db.listItems.toArray()).sort((a, b) => a.order - b.order);
    clock.advance(LATER);

    const result = await importList(
      listOf('shopping 9 dec', [
        ['Parmesan', 1, 'Grated', [['Dinner', 'Pasta']]],
        ['Lemons', 3],
      ]),
      'merge',
    );

    expect(result).toEqual({ listId: list.id, name: 'Shopping 9 Dec' });
    expect(await db.lists.get(list.id)).toEqual(list);
    expect(await db.listItems.get(milk?.id ?? '')).toEqual(milk);
    expect(await db.listItems.get(parmesan?.id ?? '')).toEqual({
      ...parmesan,
      note: 'Grated',
      sources: [
        { sectionName: 'Dinner', subsectionName: 'Risotto' },
        { sectionName: 'Dinner', subsectionName: 'Pasta' },
      ],
      updatedAt: START + LATER,
    });
    const lemons = await db.listItems.where('[listId+nameKey]').equals([list.id, 'lemons']).first();
    expect(lemons).toMatchObject({ quantity: 3, order: 2, checked: false });
    expect(lemons).not.toHaveProperty('checkedAt');
  });

  it('merges a section without writing existing records (P7)', async () => {
    const library = await seedLibrary({ Dinner: { Risotto: ['Rice'] } });
    const rice = library.items[0];
    await updateItem(rice?.id ?? '', { name: 'Rice', note: 'Arborio' });
    const before = await readDataTables();
    clock.advance(LATER);

    const result = await importSection(
      sectionOf({
        n: 'Dinner',
        i: [],
        s: [
          { n: 'Risotto', i: [['Rice', 'Carnaroli'], ['Saffron']] },
          { n: 'Soup', i: [['Leeks']] },
        ],
      }),
      'merge',
    );

    const after = await readDataTables();
    expect(result).toEqual({ sectionId: library.sections.Dinner?.id, name: 'Dinner' });
    expect(after.sections).toEqual(before.sections);
    for (const record of [...(before.subsections ?? []), ...(before.items ?? [])]) {
      expect([...(after.subsections ?? []), ...(after.items ?? [])]).toContainEqual(record);
    }
    const risotto = library.subsections['Dinner › Risotto'];
    const saffron = await db.items.filter((item) => item.name === 'Saffron').first();
    expect(saffron).toMatchObject({
      subsectionId: risotto?.id,
      order: 1,
      createdAt: START + LATER,
    });
    const soup = await db.subsections.filter((subsection) => subsection.name === 'Soup').first();
    expect(soup?.order).toBe(1);
    expect(
      await db.items
        .where('subsectionId')
        .equals(soup?.id ?? '')
        .count(),
    ).toBe(1);
  });

  it('numbers appended items by appended records only (Saffron 3, Butter 4)', async () => {
    const library = await seedLibrary({
      Dinner: { Risotto: ['Rice', 'Chicken stock', 'Parmesan'] },
    });
    const risotto = library.subsections['Dinner › Risotto'];

    await importSection(
      sectionOf({
        n: 'Dinner',
        i: [],
        s: [{ n: 'Risotto', i: [['Rice'], ['Saffron'], ['Butter']] }],
      }),
      'merge',
    );

    const items = await db.items
      .where('subsectionId')
      .equals(risotto?.id ?? '')
      .toArray();
    expect(items.sort((a, b) => a.order - b.order).map(({ name, order }) => [name, order])).toEqual(
      [
        ['Rice', 0],
        ['Chicken stock', 1],
        ['Parmesan', 2],
        ['Saffron', 3],
        ['Butter', 4],
      ],
    );
  });

  it('merges a subsection into the target section’s clashing subsection', async () => {
    const library = await seedLibrary({ Dinner: { Risotto: ['Rice'] } });
    const dinner = library.sections.Dinner?.id ?? '';
    const risotto = library.subsections['Dinner › Risotto'];

    const result = await importSubsection(subsectionEnvelope, { sectionId: dinner }, 'merge');

    expect(result).toEqual({
      sectionId: dinner,
      subsectionId: risotto?.id,
      name: 'Risotto',
      sectionName: 'Dinner',
    });
    expect(await db.subsections.get(risotto?.id ?? '')).toEqual(risotto);
    const items = await db.items
      .where('subsectionId')
      .equals(risotto?.id ?? '')
      .toArray();
    expect(items.sort((a, b) => a.order - b.order).map((item) => item.name)).toEqual([
      'Rice',
      'Chicken stock',
      'Parmesan',
    ]);
  });
});

describe('import with replace', () => {
  it('replaces a section at its position and undo restores the library', async () => {
    await seedLibrary({
      Breakfast: ['Oats'],
      Dinner: { Risotto: ['Rice'], Pasta: ['Spaghetti'] },
      Lunch: ['Bread'],
    });
    await updateItem((await db.items.filter((i) => i.name === 'Rice').first())?.id ?? '', {
      name: 'Rice',
      note: 'Arborio',
    });
    const before = await readDataTables();
    const oldDinner = (await db.sections.filter((s) => s.name === 'Dinner').first())?.id;
    clock.advance(LATER);

    const result = await importSection(sectionEnvelope, 'replace');

    expect(result.sectionId).not.toBe(oldDinner);
    expect(await sectionsByOrder()).toEqual([
      { name: 'Breakfast', order: 0 },
      { name: 'Dinner', order: 1 },
      { name: 'Lunch', order: 2 },
    ]);
    const snapshot = snapshotOf(result);
    expect(snapshot.label).toBe('Dinner');
    expect(snapshot.put.sections?.map((s) => s.id)).toEqual([oldDinner]);
    expect(snapshot.put.subsections).toHaveLength(2);
    expect(snapshot.put.items?.map((item) => item.name).sort()).toEqual(['Rice', 'Spaghetti']);
    expect(snapshot.remove?.sections).toEqual([result.sectionId]);
    expect(snapshot.remove?.subsections).toHaveLength(2);
    expect(snapshot.remove?.items).toHaveLength(5);
    expect(await db.items.where('sectionId').equals(result.sectionId).count()).toBe(5);

    await restoreSnapshot(snapshot);

    expect(await readDataTables()).toEqual(before);
  });

  it('replaces a list at its order and undo restores it with its ticks', async () => {
    await seedList('Weekly', [{ name: 'Eggs' }]);
    const { list } = await seedList('Shopping 9 Dec', [
      { name: 'Milk', checked: true, quantity: 4 },
      { name: 'Tea', note: 'Green' },
    ]);
    await seedList('Party', []);
    const before = await readDataTables();
    clock.advance(LATER);

    const result = await importList(listEnvelope, 'replace');

    expect(result.name).toBe('Shopping 9 Dec');
    expect(await db.lists.get(list.id)).toBeUndefined();
    expect(await db.lists.get(result.listId)).toMatchObject({ status: 'active', order: 1 });
    expect(snapshotOf(result).label).toBe('Shopping 9 Dec');

    await restoreSnapshot(snapshotOf(result));

    expect(await readDataTables()).toEqual(before);
  });

  it('replaces a subsection at its position in its section and undo restores it', async () => {
    const library = await seedLibrary({
      Dinner: { Pasta: ['Spaghetti'], Risotto: ['Rice', 'Butter'], Soup: ['Leeks'] },
    });
    const dinner = library.sections.Dinner?.id ?? '';
    const before = await readDataTables();

    const result = await importSubsection(subsectionEnvelope, { sectionId: dinner }, 'replace');

    expect(result).toMatchObject({ sectionId: dinner, name: 'Risotto', sectionName: 'Dinner' });
    expect((await db.subsections.get(result.subsectionId))?.order).toBe(1);
    expect(snapshotOf(result).label).toBe('Risotto');

    await restoreSnapshot(snapshotOf(result));

    expect(await readDataTables()).toEqual(before);
  });
});

describe('import with keep both', () => {
  it('saves a section under the first free name', async () => {
    await seedLibrary({ Dinner: [] });

    expect((await importSection(sectionEnvelope, 'keepBoth')).name).toBe('Dinner (2)');
    expect((await importSection(sectionEnvelope, 'keepBoth')).name).toBe('Dinner (3)');
    expect((await db.sections.filter((s) => s.name === 'Dinner (3)').first())?.order).toBe(2);
  });

  it('cuts an 80-character name so " (2)" fits', async () => {
    const long = 'A'.repeat(80);
    await seedLibrary({ [long]: [] });

    const { name } = await importSection(sectionOf({ n: long, i: [], s: [] }), 'keepBoth');

    expect(name).toBe(`${'A'.repeat(76)} (2)`);
  });

  it('saves a list under the first free name among active lists', async () => {
    await seedList('Shopping 9 Dec', []);

    expect((await importList(listEnvelope, 'keepBoth')).name).toBe('Shopping 9 Dec (2)');
  });

  it('saves a subsection under the first free name in its section', async () => {
    const library = await seedLibrary({ Dinner: { Risotto: [] } });
    const dinner = library.sections.Dinner?.id ?? '';

    const result = await importSubsection(subsectionEnvelope, { sectionId: dinner }, 'keepBoth');

    expect(result).toMatchObject({ name: 'Risotto (2)', sectionName: 'Dinner' });
  });
});

describe('choice checks', () => {
  it.each<[string, ImportChoice, boolean, () => Promise<unknown>]>([
    ['importSection', 'new', true, () => importSection(sectionEnvelope, 'new')],
    ['importSection', 'merge', false, () => importSection(sectionEnvelope, 'merge')],
    ['importList', 'new', true, () => importList(listEnvelope, 'new')],
    ['importList', 'replace', false, () => importList(listEnvelope, 'replace')],
  ])('%s with %s (clash: %s) throws and writes nothing', async (name, choice, hasClash, run) => {
    if (hasClash) {
      await seedLibrary({ Dinner: ['Rice'] });
      await seedList('Shopping 9 Dec', [{ name: 'Milk' }]);
    }
    const before = await readDataTables();
    const message =
      choice === 'new'
        ? `${name}: choice new with a clash`
        : `${name}: choice ${choice} needs a clash`;

    await expect(run()).rejects.toThrow(message);

    expect(await readDataTables()).toEqual(before);
  });

  it('importSubsection with a new section and merge throws and writes nothing', async () => {
    await expect(
      importSubsection(subsectionEnvelope, { newSectionName: 'Dinner' }, 'merge'),
    ).rejects.toThrow('importSubsection: choice merge needs a clash');

    expect(await db.sections.count()).toBe(0);
  });

  it('does not note first data for a merge that creates nothing', async () => {
    await seedList('Shopping 9 Dec', [{ name: 'Milk', quantity: 2 }]);

    await importList(listOf('Shopping 9 Dec', [['Milk', 2]]), 'merge');

    expect(await getMeta('firstDataAt')).toBeUndefined();
  });
});

describe('importer module boundaries', () => {
  it('imports nothing from dexie or @/db/schema', () => {
    const text = readFileSync('src/sharing/importer.ts', 'utf8');
    const sources = [...text.matchAll(/^import[^;]*?from\s+'([^']+)'/gms)].map((m) => m[1]);

    expect(sources.length).toBeGreaterThan(0);
    expect(sources.filter((s) => s === 'dexie' || s === '@/db/schema')).toEqual([]);
  });
});
