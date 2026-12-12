import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  backupFileName,
  buildBackup,
  countBackup,
  hasAnyData,
  mergeBackup,
  replaceAllData,
  serializeBackup,
  validateBackup,
} from '@/db/backup';
import type { Backup, BackupData } from '@/db/backup';
import { resetClock } from '@/db/clock';
import { getMeta, setMeta } from '@/db/metaRepo';
import { db } from '@/db/schema';
import { copy } from '@/domain/copy';
import type { ListItem, ShoppingList } from '@/domain/types';

import fixtureJson from '../../fixtures/backup-v1.json';
import { seedLibrary, seedList } from '../helpers/builders';
import { fixedClock, readDataTables, resetDb } from '../helpers/db';

const START = 1_797_000_000_000;
const LATER = 60_000;

let clock: ReturnType<typeof fixedClock>;

beforeEach(async () => {
  await resetDb();
  clock = fixedClock(START);
});
afterEach(() => {
  resetClock();
  vi.restoreAllMocks();
});

/** The fixture as loose JSON, for edits a valid `Backup` type wouldn't allow. */
type RawBackup = Record<string, unknown> & { data: Record<string, Record<string, unknown>[]> };

const rawFixture = (): RawBackup => structuredClone(fixtureJson) as RawBackup;

function unwrap(result: ReturnType<typeof validateBackup>): Backup {
  if (!result.ok) {
    throw new Error(`fixture: ${result.error.code}`);
  }
  return result.value;
}

const fixture = (): Backup => unwrap(validateBackup(rawFixture()));

const byId = <T extends { id: string }>(records: readonly T[]): T[] =>
  [...records].sort((a, b) => a.id.localeCompare(b.id));

function sortedData(data: BackupData): Record<string, unknown[]> {
  return {
    sections: byId(data.sections),
    subsections: byId(data.subsections),
    items: byId(data.items),
    lists: byId(data.lists),
    listItems: byId(data.listItems),
  };
}

/** Writes the fixture's records straight into the tables. */
async function seedFixture(): Promise<Backup> {
  const backup = fixture();
  await db.sections.bulkAdd(backup.data.sections);
  await db.subsections.bulkAdd(backup.data.subsections);
  await db.items.bulkAdd(backup.data.items);
  await db.lists.bulkAdd(backup.data.lists);
  await db.listItems.bulkAdd(backup.data.listItems);
  return backup;
}

const readMeta = (): Promise<unknown[]> => db.meta.toArray();

describe('buildBackup', () => {
  it('returns the five tables with ids, the format fields, the clock time and the app version', async () => {
    const seeded = await seedFixture();

    const backup = await buildBackup();

    expect(backup).toMatchObject({
      app: 'listo',
      kind: 'backup',
      v: 1,
      exportedAt: START,
      appVersion: '1.0.0',
    });
    expect(Object.keys(backup).sort()).toEqual(
      ['app', 'appVersion', 'data', 'exportedAt', 'kind', 'v'].sort(),
    );
    expect(sortedData(backup.data)).toEqual(sortedData(seeded.data));
  });

  it('leaves out meta (P16)', async () => {
    await setMeta('theme', 'dark');

    const backup = await buildBackup();

    expect(Object.keys(backup.data)).toEqual([
      'sections',
      'subsections',
      'items',
      'lists',
      'listItems',
    ]);
  });
});

describe('backupFileName', () => {
  it.each([
    [new Date(2026, 11, 9), 'listo-backup-2026-12-09.json'],
    [new Date(2027, 0, 5), 'listo-backup-2027-01-05.json'],
    [new Date(2026, 9, 31, 23, 59), 'listo-backup-2026-10-31.json'],
  ])('names the file for %s by its local date', (date, name) => {
    expect(backupFileName(date)).toBe(name);
  });
});

describe('serializeBackup', () => {
  it('pretty-prints with two spaces', () => {
    const backup = fixture();

    expect(serializeBackup(backup)).toBe(JSON.stringify(backup, null, 2));
  });
});

describe('round trip', () => {
  it('build → serialize → parse → validate → replaceAllData gives tables deep-equal to the seed', async () => {
    await seedFixture();
    const seeded = await readDataTables();

    const text = serializeBackup(await buildBackup());
    await resetDb();
    const restored = unwrap(validateBackup(JSON.parse(text)));
    const outcome = await replaceAllData(restored, () => Promise.resolve('saved'));

    expect(outcome).toBe('replaced');
    expect(await readDataTables()).toEqual(seeded);
  });

  it('validates the fixture to itself (it is in the canonical form)', () => {
    const backup = fixture();

    expect(backup).toEqual(fixtureJson);
  });
});

describe('countBackup', () => {
  it('counts sections, subsections, items and lists', () => {
    expect(countBackup(fixture())).toEqual({ sections: 3, subsections: 2, items: 7, lists: 2 });
  });
});

describe('hasAnyData', () => {
  it('is false for an empty database, even with meta', async () => {
    await setMeta('theme', 'dark');

    expect(await hasAnyData()).toBe(false);
  });

  it.each(['sections', 'lists'] as const)('is true with a record in %s', async (table) => {
    if (table === 'sections') {
      await seedLibrary({ Dinner: [] });
    } else {
      await seedList('Picnic', []);
    }

    expect(await hasAnyData()).toBe(true);
  });
});

describe('validateBackup: format', () => {
  it.each<[string, (raw: RawBackup) => unknown, 'unreadable' | 'newer_version']>([
    ['v: 2', (raw) => ({ ...raw, v: 2 }), 'newer_version'],
    ['v: 0', (raw) => ({ ...raw, v: 0 }), 'unreadable'],
    ['v: "1"', (raw) => ({ ...raw, v: '1' }), 'unreadable'],
    ['app: "other"', (raw) => ({ ...raw, app: 'other' }), 'unreadable'],
    ['app: "other" and v: 2', (raw) => ({ ...raw, app: 'other', v: 2 }), 'unreadable'],
    ['kind: "list"', (raw) => ({ ...raw, kind: 'list' }), 'unreadable'],
    ['no data', (raw) => ({ ...raw, data: undefined }), 'unreadable'],
    [
      'data without listItems',
      (raw) => ({ ...raw, data: { ...raw.data, listItems: undefined } }),
      'unreadable',
    ],
    ['exportedAt as text', (raw) => ({ ...raw, exportedAt: '9 Dec' }), 'unreadable'],
    ['appVersion missing', (raw) => ({ ...raw, appVersion: undefined }), 'unreadable'],
    ['an array', () => [], 'unreadable'],
    ['null', () => null, 'unreadable'],
  ])('%s → %s', (_name, edit, code) => {
    const result = validateBackup(edit(rawFixture()));

    expect(result).toEqual({
      ok: false,
      error: {
        code,
        message: code === 'newer_version' ? copy.importNewerVersion : copy.importUnreadable,
      },
    });
  });
});

/** Finds a record of the validated backup by id. */
function record(
  backup: Backup,
  table: keyof BackupData,
  id: string,
): Record<string, unknown> | undefined {
  const records: readonly { id: string }[] = backup.data[table];
  return records.find((entry) => entry.id === id) as Record<string, unknown> | undefined;
}

const ids = (backup: Backup, table: keyof BackupData): string[] =>
  backup.data[table].map((entry) => entry.id);

/** Sets fields on the record with `id` in `table` of the raw fixture. */
function patch(raw: RawBackup, table: string, id: string, fields: Record<string, unknown>): void {
  const target = raw.data[table]?.find((entry) => entry.id === id);
  if (target === undefined) {
    throw new Error(`patch: no ${id}`);
  }
  Object.assign(target, fields);
}

describe('validateBackup: records', () => {
  it.each<[string, (raw: RawBackup) => void, (backup: Backup) => void]>([
    [
      'drops a subsection whose section is missing, and its items',
      (raw) => patch(raw, 'subsections', 'sub-risotto', { sectionId: 'nope' }),
      (backup) => {
        expect(ids(backup, 'subsections')).toEqual(['sub-pasta']);
        expect(ids(backup, 'items')).not.toContain('item-rice');
      },
    ],
    [
      "drops an item whose subsectionId isn't a subsection",
      (raw) => patch(raw, 'items', 'item-oats', { subsectionId: 'nope' }),
      (backup) => expect(ids(backup, 'items')).not.toContain('item-oats'),
    ],
    [
      'drops an item whose subsection belongs to another section',
      (raw) => patch(raw, 'items', 'item-oats', { subsectionId: 'sub-risotto' }),
      (backup) => expect(ids(backup, 'items')).not.toContain('item-oats'),
    ],
    [
      'drops an item whose section is missing',
      (raw) => patch(raw, 'items', 'item-sponges', { sectionId: 'nope' }),
      (backup) => expect(ids(backup, 'items')).not.toContain('item-sponges'),
    ],
    [
      'drops a list item whose list is missing',
      (raw) => patch(raw, 'listItems', 'li-milk', { listId: 'nope' }),
      (backup) => expect(ids(backup, 'listItems')).not.toContain('li-milk'),
    ],
    [
      'cuts a 201-character note to 200',
      (raw) => patch(raw, 'sections', 'sec-breakfast', { note: 'n'.repeat(201) }),
      (backup) => expect(record(backup, 'sections', 'sec-breakfast')?.note).toBe('n'.repeat(200)),
    ],
    [
      'keeps a 200-character note',
      (raw) => patch(raw, 'listItems', 'li-batteries', { note: 'n'.repeat(200) }),
      (backup) => expect(record(backup, 'listItems', 'li-batteries')?.note).toBe('n'.repeat(200)),
    ],
    [
      'trims a note and removes an empty one',
      (raw) => {
        patch(raw, 'sections', 'sec-breakfast', { note: '   ' });
        patch(raw, 'listItems', 'li-batteries', { note: '  AAA  ' });
      },
      (backup) => {
        expect(record(backup, 'sections', 'sec-breakfast')).not.toHaveProperty('note');
        expect(record(backup, 'listItems', 'li-batteries')?.note).toBe('AAA');
      },
    ],
    [
      'cuts an 81-character name to 80 and keeps 80',
      (raw) => {
        patch(raw, 'items', 'item-oats', { name: 'o'.repeat(81) });
        patch(raw, 'items', 'item-sponges', { name: 's'.repeat(80) });
      },
      (backup) => {
        expect(record(backup, 'items', 'item-oats')?.name).toBe('o'.repeat(80));
        expect(record(backup, 'items', 'item-sponges')?.name).toBe('s'.repeat(80));
      },
    ],
    [
      'drops a record whose name is "  "',
      (raw) => {
        patch(raw, 'listItems', 'li-batteries', { name: '  ' });
        patch(raw, 'lists', 'list-dec-2', { name: '  ' });
      },
      (backup) => {
        expect(ids(backup, 'listItems')).toEqual(['li-rice']);
        expect(ids(backup, 'lists')).toEqual(['list-dec-9']);
      },
    ],
    [
      'clamps quantity 150 to 99, rounds 2.6 to 3 and makes "x", 0 and a missing one 1',
      (raw) => {
        patch(raw, 'listItems', 'li-rice', { quantity: 150 });
        patch(raw, 'listItems', 'li-batteries', { quantity: 'x' });
        patch(raw, 'listItems', 'li-milk', { quantity: 2.6 });
        patch(raw, 'listItems', 'li-bread', { quantity: 0 });
      },
      (backup) => {
        expect(backup.data.listItems.map((item) => item.quantity)).toEqual([99, 1, 3, 1]);
      },
    ],
    [
      'makes a missing quantity 1',
      (raw) => {
        delete raw.data.listItems?.[0]?.quantity;
      },
      (backup) => expect(record(backup, 'listItems', 'li-rice')?.quantity).toBe(1),
    ],
    [
      'recomputes a list item nameKey "WRONG"',
      (raw) => patch(raw, 'listItems', 'li-rice', { nameKey: 'WRONG', name: '  Basmati  Rice ' }),
      (backup) => {
        expect(record(backup, 'listItems', 'li-rice')).toMatchObject({
          name: 'Basmati  Rice',
          nameKey: 'basmati rice',
        });
      },
    ],
    [
      'gives an archived list without archivedAt its updatedAt',
      (raw) => patch(raw, 'lists', 'list-dec-2', { archivedAt: undefined }),
      (backup) => {
        const list = record(backup, 'lists', 'list-dec-2');
        expect(list?.archivedAt).toBe(list?.updatedAt);
      },
    ],
    [
      "removes an active list's archivedAt and a list's note",
      (raw) => patch(raw, 'lists', 'list-dec-9', { archivedAt: 5, note: 'Saturday' }),
      (backup) => {
        expect(record(backup, 'lists', 'list-dec-9')).not.toHaveProperty('archivedAt');
        expect(record(backup, 'lists', 'list-dec-9')).not.toHaveProperty('note');
      },
    ],
    [
      "removes an unticked list item's checkedAt",
      (raw) => patch(raw, 'listItems', 'li-batteries', { checkedAt: 5 }),
      (backup) =>
        expect(record(backup, 'listItems', 'li-batteries')).not.toHaveProperty('checkedAt'),
    ],
    [
      'gives a ticked list item without checkedAt its updatedAt',
      (raw) => patch(raw, 'listItems', 'li-milk', { checkedAt: undefined }),
      (backup) => {
        const item = record(backup, 'listItems', 'li-milk');
        expect(item?.checkedAt).toBe(item?.updatedAt);
      },
    ],
    [
      'gives an item without subsectionId null',
      (raw) => {
        delete raw.data.items?.[0]?.subsectionId;
      },
      (backup) => expect(record(backup, 'items', 'item-oats')?.subsectionId).toBeNull(),
    ],
    [
      'keeps two equal sources once, trims them, and drops bad or empty ones',
      (raw) =>
        patch(raw, 'listItems', 'li-rice', {
          sources: [
            { sectionName: 'Dinner', subsectionName: 'Risotto' },
            { sectionName: ' Dinner ', subsectionName: 'Risotto ' },
            { sectionName: '  ', subsectionName: 'Risotto' },
            { sectionName: 'Lunch', subsectionName: ' ' },
            { sectionName: 'x'.repeat(81) },
            { subsectionName: 'Risotto' },
            'Dinner',
          ],
        }),
      (backup) => {
        expect(record(backup, 'listItems', 'li-rice')?.sources).toEqual([
          { sectionName: 'Dinner', subsectionName: 'Risotto' },
          { sectionName: 'Lunch' },
          { sectionName: 'x'.repeat(80) },
        ]);
      },
    ],
    [
      'gives a list item without sources an empty array',
      (raw) => patch(raw, 'listItems', 'li-rice', { sources: undefined }),
      (backup) => expect(record(backup, 'listItems', 'li-rice')?.sources).toEqual([]),
    ],
    [
      'strips an unknown key "extra" at every level',
      (raw) => {
        raw.extra = 1;
        Object.assign(raw.data, { extra: [] });
        patch(raw, 'sections', 'sec-dinner', { extra: true });
        patch(raw, 'listItems', 'li-rice', {
          sources: [{ sectionName: 'Dinner', subsectionName: 'Risotto', extra: 1 }],
        });
      },
      (backup) => {
        expect(backup).not.toHaveProperty('extra');
        expect(backup.data).not.toHaveProperty('extra');
        expect(record(backup, 'sections', 'sec-dinner')).not.toHaveProperty('extra');
        expect(record(backup, 'listItems', 'li-rice')?.sources).toEqual([
          { sectionName: 'Dinner', subsectionName: 'Risotto' },
        ]);
      },
    ],
    [
      'drops a record with a wrong type and keeps the rest',
      (raw) => {
        patch(raw, 'items', 'item-oats', { order: '1' });
        patch(raw, 'lists', 'list-dec-2', { status: 'deleted' });
        patch(raw, 'listItems', 'li-rice', { checked: 'yes' });
        raw.data.sections?.push('Lunch' as unknown as Record<string, unknown>);
      },
      (backup) => {
        expect(ids(backup, 'items')).not.toContain('item-oats');
        expect(ids(backup, 'lists')).toEqual(['list-dec-9']);
        expect(ids(backup, 'listItems')).toEqual(['li-batteries']);
        expect(ids(backup, 'sections')).toEqual(['sec-breakfast', 'sec-dinner', 'sec-cleaning']);
      },
    ],
    [
      'keeps the first of two records with the same id',
      (raw) => raw.data.sections?.push({ ...raw.data.sections[0], name: 'Lunch' }),
      (backup) => {
        expect(backup.data.sections.map((section) => section.name)).toEqual([
          'Breakfast',
          'Dinner',
          'Cleaning',
        ]);
      },
    ],
  ])('%s', (_name, edit, check) => {
    const raw = rawFixture();
    edit(raw);

    check(unwrap(validateBackup(raw)));
  });
});

const TIME = { createdAt: 1, updatedAt: 1 };

describe('validateBackup: duplicate names', () => {
  it.each<[string, (raw: RawBackup) => void, (backup: Backup) => void]>([
    [
      'two sections "Dinner" and "dinner" → one "Dinner" with the subsections and items of both',
      (raw) => {
        raw.data.sections?.push({ id: 'sec-dinner-2', name: 'dinner', order: 9, ...TIME });
        raw.data.subsections?.push({
          id: 'sub-soup',
          sectionId: 'sec-dinner-2',
          name: 'Soup',
          order: 0,
          ...TIME,
        });
        raw.data.items?.push(
          {
            id: 'item-salt',
            sectionId: 'sec-dinner-2',
            subsectionId: null,
            name: 'Salt',
            order: 4,
            ...TIME,
          },
          {
            id: 'item-leeks',
            sectionId: 'sec-dinner-2',
            subsectionId: 'sub-soup',
            name: 'Leeks',
            order: 0,
            ...TIME,
          },
        );
      },
      (backup) => {
        expect(backup.data.sections.map((section) => section.name)).toEqual([
          'Breakfast',
          'Dinner',
          'Cleaning',
        ]);
        expect(record(backup, 'subsections', 'sub-soup')).toMatchObject({
          sectionId: 'sec-dinner',
          order: 0,
        });
        expect(record(backup, 'items', 'item-salt')).toMatchObject({
          sectionId: 'sec-dinner',
          subsectionId: null,
          order: 4,
        });
        expect(record(backup, 'items', 'item-leeks')).toMatchObject({
          sectionId: 'sec-dinner',
          subsectionId: 'sub-soup',
        });
      },
    ],
    [
      'a folded section whose subsection clashes too → one Risotto, items of both, no second Rice',
      (raw) => {
        raw.data.sections?.push({ id: 'sec-dinner-2', name: 'DINNER', order: 9, ...TIME });
        raw.data.subsections?.push({
          id: 'sub-risotto-2',
          sectionId: 'sec-dinner-2',
          name: 'risotto',
          order: 0,
          ...TIME,
        });
        raw.data.items?.push(
          {
            id: 'item-rice-2',
            sectionId: 'sec-dinner-2',
            subsectionId: 'sub-risotto-2',
            name: 'Rice',
            order: 0,
            ...TIME,
          },
          {
            id: 'item-saffron',
            sectionId: 'sec-dinner-2',
            subsectionId: 'sub-risotto-2',
            name: 'Saffron',
            order: 1,
            ...TIME,
          },
        );
      },
      (backup) => {
        expect(ids(backup, 'subsections')).toEqual(['sub-risotto', 'sub-pasta']);
        expect(ids(backup, 'items')).not.toContain('item-rice-2');
        expect(record(backup, 'items', 'item-saffron')).toMatchObject({
          sectionId: 'sec-dinner',
          subsectionId: 'sub-risotto',
        });
      },
    ],
    [
      'two "Risotto" subsections in one section → one, with the items of both',
      (raw) => {
        raw.data.subsections?.push({
          id: 'sub-risotto-2',
          sectionId: 'sec-dinner',
          name: 'Risotto',
          order: 2,
          ...TIME,
        });
        raw.data.items?.push({
          id: 'item-saffron',
          sectionId: 'sec-dinner',
          subsectionId: 'sub-risotto-2',
          name: 'Saffron',
          order: 0,
          ...TIME,
        });
      },
      (backup) => {
        expect(ids(backup, 'subsections')).toEqual(['sub-risotto', 'sub-pasta']);
        expect(record(backup, 'items', 'item-saffron')?.subsectionId).toBe('sub-risotto');
      },
    ],
    [
      'two "Rice" items in one container → the first',
      (raw) =>
        raw.data.items?.push({
          id: 'item-rice-2',
          sectionId: 'sec-dinner',
          subsectionId: 'sub-risotto',
          name: ' rice',
          note: 'Arborio',
          order: 5,
          ...TIME,
        }),
      (backup) => {
        expect(ids(backup, 'items')).not.toContain('item-rice-2');
        expect(record(backup, 'items', 'item-rice')).not.toHaveProperty('note');
      },
    ],
    [
      'the same item name in two containers → both kept',
      (raw) =>
        raw.data.items?.push({
          id: 'item-oats-2',
          sectionId: 'sec-cleaning',
          subsectionId: null,
          name: 'Oats',
          order: 1,
          ...TIME,
        }),
      (backup) => expect(ids(backup, 'items')).toContain('item-oats-2'),
    ],
    [
      'two active lists "Shopping 9 Dec" → one, with the items of both',
      (raw) => {
        raw.data.lists?.push({
          id: 'list-dec-9b',
          name: 'shopping 9 dec',
          status: 'active',
          order: 1,
          ...TIME,
        });
        raw.data.listItems?.push({
          id: 'li-eggs',
          listId: 'list-dec-9b',
          name: 'Eggs',
          quantity: 6,
          checked: false,
          sources: [],
          order: 0,
          ...TIME,
        });
      },
      (backup) => {
        expect(ids(backup, 'lists')).toEqual(['list-dec-9', 'list-dec-2']);
        expect(record(backup, 'listItems', 'li-eggs')?.listId).toBe('list-dec-9');
      },
    ],
    [
      'two "Rice" list items in one list → one, with the first quantity and the sources of both',
      (raw) => {
        raw.data.listItems?.push({
          id: 'li-rice-2',
          listId: 'list-dec-9',
          name: 'RICE',
          note: 'Brown',
          quantity: 5,
          checked: false,
          sources: [{ sectionName: 'Dinner', subsectionName: 'Risotto' }, { sectionName: 'Lunch' }],
          order: 7,
          ...TIME,
        });
      },
      (backup) => {
        const original = fixture().data.listItems[0];
        expect(ids(backup, 'listItems')).not.toContain('li-rice-2');
        expect(record(backup, 'listItems', 'li-rice')).toEqual({
          ...original,
          note: 'Brown',
          sources: [{ sectionName: 'Dinner', subsectionName: 'Risotto' }, { sectionName: 'Lunch' }],
        });
      },
    ],
    [
      'two "Rice" items on two lists of the same name → folded into the first list',
      (raw) => {
        raw.data.lists?.push({
          id: 'list-dec-9b',
          name: 'Shopping 9 Dec',
          status: 'active',
          order: 1,
          ...TIME,
        });
        raw.data.listItems?.push({
          id: 'li-rice-2',
          listId: 'list-dec-9b',
          name: 'Rice',
          quantity: 5,
          checked: false,
          sources: [],
          order: 0,
          ...TIME,
        });
      },
      (backup) => {
        expect(ids(backup, 'listItems')).toEqual([
          'li-rice',
          'li-batteries',
          'li-milk',
          'li-bread',
        ]);
        expect(record(backup, 'listItems', 'li-rice')?.quantity).toBe(2);
      },
    ],
    [
      'two archived lists "Shopping 2 Dec" → both kept',
      (raw) =>
        raw.data.lists?.push({
          id: 'list-dec-2b',
          name: 'Shopping 2 Dec',
          status: 'archived',
          order: 1,
          archivedAt: 1,
          ...TIME,
        }),
      (backup) => expect(ids(backup, 'lists')).toEqual(['list-dec-9', 'list-dec-2', 'list-dec-2b']),
    ],
    [
      'an archived list named like an active one → both kept',
      (raw) =>
        raw.data.lists?.push({
          id: 'list-dec-9-old',
          name: 'Shopping 9 Dec',
          status: 'archived',
          order: 1,
          archivedAt: 1,
          ...TIME,
        }),
      (backup) => expect(ids(backup, 'lists')).toContain('list-dec-9-old'),
    ],
  ])('%s', (_name, edit, check) => {
    const raw = rawFixture();
    edit(raw);

    check(unwrap(validateBackup(raw)));
  });
});

describe('replaceAllData', () => {
  it.each(['cancelled', 'failed'] as const)(
    "returns 'backupFailed' and changes nothing when the export is %s",
    async (exportOutcome) => {
      await seedLibrary({ Dinner: { Risotto: ['Rice'] } });
      await seedList('Picnic', [{ name: 'Bread' }]);
      const before = await readDataTables();
      const metaBefore = await readMeta();
      const exportCurrent = vi.fn(() => Promise.resolve(exportOutcome));

      const outcome = await replaceAllData(fixture(), exportCurrent);

      expect(outcome).toBe('backupFailed');
      expect(exportCurrent).toHaveBeenCalledOnce();
      expect(await readDataTables()).toEqual(before);
      expect(await readMeta()).toEqual(metaBefore);
    },
  );

  it("on an empty database doesn't call exportCurrent and sets firstDataAt to the clock time", async () => {
    const exportCurrent = vi.fn(() => Promise.resolve('saved' as const));

    const outcome = await replaceAllData(fixture(), exportCurrent);

    expect(outcome).toBe('replaced');
    expect(exportCurrent).not.toHaveBeenCalled();
    expect(sortedTables(await readDataTables())).toEqual(sortedData(fixture().data));
    expect(await getMeta('firstDataAt')).toBe(START);
  });

  it('with data calls exportCurrent once, then replaces everything and keeps meta', async () => {
    await seedLibrary({ Lunch: ['Bread'] });
    await seedList('Picnic', [{ name: 'Apples', checked: true }]);
    await setMeta('theme', 'dark');
    await setMeta('lastBackupAt', START - 1);
    clock.advance(LATER);
    const metaBefore = await readMeta();
    const exportCurrent = vi.fn(() => Promise.resolve('saved' as const));

    const outcome = await replaceAllData(fixture(), exportCurrent);

    expect(outcome).toBe('replaced');
    expect(exportCurrent).toHaveBeenCalledOnce();
    expect(sortedTables(await readDataTables())).toEqual(sortedData(fixture().data));
    expect(await readMeta()).toEqual(metaBefore);
    expect(await getMeta('firstDataAt')).toBe(START);
  });

  it('with an empty backup empties the tables and leaves firstDataAt unset', async () => {
    const empty: Backup = {
      ...fixture(),
      data: { sections: [], subsections: [], items: [], lists: [], listItems: [] },
    };

    expect(await replaceAllData(empty, () => Promise.resolve('saved'))).toBe('replaced');

    expect(await hasAnyData()).toBe(false);
    expect(await getMeta('firstDataAt')).toBeUndefined();
  });

  it('rolls the data back when the firstDataAt write fails (PLAN §10.4 step 3)', async () => {
    await seedList('Picnic', [{ name: 'Bread' }]);
    const before = await readDataTables();
    const metaBefore = await readMeta();
    vi.spyOn(db.meta, 'put').mockRejectedValueOnce(new Error('boom'));

    await expect(replaceAllData(fixture(), () => Promise.resolve('saved'))).rejects.toThrow('boom');

    expect(await readDataTables()).toEqual(before);
    expect(await readMeta()).toEqual(metaBefore);
    expect(await getMeta('firstDataAt')).toBeUndefined();
  });

  it('rejects and leaves all six tables unchanged when a write in the transaction fails', async () => {
    await seedLibrary({ Dinner: { Risotto: ['Rice'] } });
    await seedList('Picnic', [{ name: 'Bread' }]);
    await setMeta('theme', 'light');
    const before = await readDataTables();
    const metaBefore = await readMeta();
    vi.spyOn(db.listItems, 'bulkAdd').mockRejectedValueOnce(new Error('boom'));

    await expect(replaceAllData(fixture(), () => Promise.resolve('saved'))).rejects.toThrow('boom');

    expect(await readDataTables()).toEqual(before);
    expect(await readMeta()).toEqual(metaBefore);
  });
});

function sortedTables(tables: Record<string, unknown[]>): Record<string, unknown[]> {
  return Object.fromEntries(
    Object.entries(tables).map(([name, records]) => [name, byId(records as { id: string }[])]),
  );
}

const byOrder = <T extends { order: number }>(records: readonly T[]): T[] =>
  [...records].sort((a, b) => a.order - b.order);

async function sectionNamed(name: string): Promise<{ id: string; order: number; note?: string }> {
  const section = (await db.sections.toArray()).find((entry) => entry.name === name);
  if (section === undefined) {
    throw new Error(`no section ${name}`);
  }
  return section;
}

async function itemNamesIn(subsectionName: string): Promise<string[]> {
  const subsection = (await db.subsections.toArray()).find(
    (entry) => entry.name === subsectionName,
  );
  const items = await db.items
    .where('subsectionId')
    .equals(subsection?.id ?? '')
    .toArray();
  return byOrder(items).map((item) => item.name);
}

async function listItemsOf(list: ShoppingList): Promise<ListItem[]> {
  return byOrder(await db.listItems.where('listId').equals(list.id).toArray());
}

describe('mergeBackup', () => {
  it('merges sections and active lists by name and adds the archived list as it is', async () => {
    await seedLibrary({ Dinner: { Risotto: ['Rice'] } });
    const { list } = await seedList('Shopping 9 Dec', [
      { name: 'Rice', quantity: 1, checked: true },
    ]);
    clock.advance(LATER);

    await mergeBackup(fixture());

    const dinner = await sectionNamed('Dinner');
    const sections = byOrder(await db.sections.toArray());
    expect(sections.map((section) => section.name)).toEqual(['Dinner', 'Breakfast', 'Cleaning']);
    expect(sections.map((section) => section.id)).not.toContain('sec-breakfast');
    expect(sections.map((section) => section.id)).not.toContain('sec-cleaning');
    expect(await sectionNamed('Breakfast')).toMatchObject({
      note: 'Weekdays',
      createdAt: START + LATER,
    });
    const dinnerSubsections = byOrder(
      await db.subsections.where('sectionId').equals(dinner.id).toArray(),
    );
    expect(dinnerSubsections.map((subsection) => subsection.name)).toEqual(['Risotto', 'Pasta']);
    expect(await itemNamesIn('Risotto')).toEqual(['Rice', 'Chicken stock', 'Parmesan']);
    expect(await itemNamesIn('Pasta')).toEqual(['Spaghetti', 'Parmesan']);
    const breakfastItems = await db.items
      .where('sectionId')
      .equals((await sectionNamed('Breakfast')).id)
      .toArray();
    expect(breakfastItems.map((item) => item.name)).toEqual(['Oats']);

    const active = await db.lists.where('status').equals('active').toArray();
    expect(active).toEqual([list]);
    const items = await listItemsOf(list);
    expect(items.map((item) => [item.name, item.quantity, item.checked])).toEqual([
      ['Rice', 1, true],
      ['Batteries', 1, false],
    ]);
    expect(items[0]?.sources).toEqual([{ sectionName: 'Dinner', subsectionName: 'Risotto' }]);
    expect(items[1]).toMatchObject({ note: 'AA', sources: [] });

    const original = fixture().data;
    expect(await db.lists.get('list-dec-2')).toEqual(original.lists[1]);
    expect(await listItemsOf(original.lists[1]!)).toEqual(original.listItems.slice(2));
  });

  it('into an empty database adds the active list with new ids, keeps its ticks and sets firstDataAt', async () => {
    await mergeBackup(fixture());

    const active = await db.lists.where('status').equals('active').toArray();
    expect(active).toHaveLength(1);
    const [list] = active;
    expect(list).toMatchObject({
      name: 'Shopping 9 Dec',
      order: 0,
      createdAt: START,
      updatedAt: START,
    });
    expect(list?.id).not.toBe('list-dec-9');
    const items = await listItemsOf(list!);
    const [rice, batteries] = fixture().data.listItems;
    expect(items).toEqual([
      {
        ...rice,
        id: expect.any(String),
        listId: list?.id,
        order: 0,
        createdAt: START,
        updatedAt: START,
      },
      {
        ...batteries,
        id: expect.any(String),
        listId: list?.id,
        order: 1,
        createdAt: START,
        updatedAt: START,
      },
    ]);
    expect(items.map((item) => item.id)).not.toContain('li-rice');
    expect(await getMeta('firstDataAt')).toBe(START);
  });

  it('adds a new active list after the existing active lists', async () => {
    await seedList('Picnic', []);
    await seedList('Party', []);

    await mergeBackup(fixture());

    const added = (await db.lists.toArray()).find((entry) => entry.name === 'Shopping 9 Dec');
    expect(added?.order).toBe(2);
  });

  it.each([
    ['an empty database', async (): Promise<void> => {}],
    [
      'existing data',
      async (): Promise<void> => {
        await seedLibrary({ Dinner: { Risotto: ['Rice'] } });
        await seedList('Shopping 9 Dec', [{ name: 'Rice', checked: true }, { name: 'Milk' }]);
      },
    ],
  ])('a second merge of the same backup into %s changes nothing (P8)', async (_name, arrange) => {
    await arrange();
    await mergeBackup(fixture());
    const afterFirst = await readDataTables();
    const metaAfterFirst = await readMeta();
    clock.advance(LATER);

    await mergeBackup(fixture());

    expect(await readDataTables()).toEqual(afterFirst);
    expect(await readMeta()).toEqual(metaAfterFirst);
  });

  it('skips an archived list whose id exists, with its items', async () => {
    const backup = fixture();
    const archived = { ...backup.data.lists[1]!, name: 'Old name' };
    await db.lists.add(archived);

    await mergeBackup(backup);

    expect(await db.lists.get('list-dec-2')).toEqual(archived);
    expect(await db.listItems.where('listId').equals('list-dec-2').count()).toBe(0);
  });

  it('adds an archived list whose list item id exists, giving that item a new id', async () => {
    const { list, items } = await seedList('Picnic', [{ name: 'Apples' }]);
    const backup = fixture();
    const milk = { ...backup.data.listItems[2]!, id: items[0]!.id };
    backup.data.listItems[2] = milk;

    await mergeBackup(backup);

    expect(await db.listItems.get(items[0]!.id)).toEqual(items[0]);
    const added = await listItemsOf(backup.data.lists[1]!);
    expect(added).toEqual([{ ...milk, id: expect.any(String) }, backup.data.listItems[3]]);
    expect(added[0]?.id).not.toBe(items[0]!.id);
    expect(list.id).not.toBe('list-dec-2');
  });

  it('rolls the merge back when the firstDataAt write fails', async () => {
    await seedList('Shopping 9 Dec', [{ name: 'Rice' }]);
    const before = await readDataTables();
    vi.spyOn(db.meta, 'put').mockRejectedValueOnce(new Error('boom'));

    await expect(mergeBackup(fixture())).rejects.toThrow('boom');

    expect(await readDataTables()).toEqual(before);
    expect(await readMeta()).toEqual([]);
  });

  it('sets firstDataAt to the clock time when it merges into an empty database', async () => {
    clock.advance(LATER);

    await mergeBackup(fixture());

    expect(await getMeta('firstDataAt')).toBe(START + LATER);
  });

  it("doesn't set firstDataAt when the merge adds nothing", async () => {
    const empty: Backup = {
      ...fixture(),
      data: { sections: [], subsections: [], items: [], lists: [], listItems: [] },
    };

    await mergeBackup(empty);

    expect(await getMeta('firstDataAt')).toBeUndefined();
  });

  it('rejects and leaves all six tables unchanged when a write in the transaction fails', async () => {
    await seedLibrary({ Dinner: { Risotto: ['Rice'] } });
    await seedList('Shopping 9 Dec', [{ name: 'Rice' }]);
    const before = await readDataTables();
    const metaBefore = await readMeta();
    vi.spyOn(db.lists, 'add').mockRejectedValueOnce(new Error('boom'));

    await expect(mergeBackup(fixture())).rejects.toThrow('boom');

    expect(await readDataTables()).toEqual(before);
    expect(await readMeta()).toEqual(metaBefore);
  });
});
