import { beforeEach, describe, expect, it } from 'vitest';

import { updateItem, updateSection, updateSubsection } from '@/db/libraryRepo';
import { decodeCode } from '@/sharing/decode';
import {
  buildShareLink,
  encodeEnvelope,
  listToEnvelope,
  sectionToEnvelope,
  shareFileName,
  shareMode,
  subsectionToEnvelope,
} from '@/sharing/encode';
import type { Envelope } from '@/sharing/envelope';

import { listCode, listEnvelope, listJson, sectionEnvelope } from '../../fixtures/share-codes';
import { seedLibrary, seedList } from '../helpers/builders';
import { resetDb } from '../helpers/db';

beforeEach(async () => {
  await resetDb();
});

function decoded(envelope: Envelope): Envelope {
  const result = decodeCode(encodeEnvelope(envelope));
  if (!result.ok) {
    throw new Error(`expected ok, got ${result.error.code}`);
  }
  return result.value;
}

describe('encodeEnvelope', () => {
  it('writes the PLAN §9.1 example list exactly and round-trips it', () => {
    const code = encodeEnvelope(listEnvelope);

    expect(JSON.stringify(listEnvelope)).toMatchInlineSnapshot(
      `"{"v":1,"t":"list","d":{"n":"Shopping 9 Dec","i":[["Milk",2],["Parmesan",1,"",[["Dinner","Risotto"],["Dinner","Pasta"]]]]}}"`,
    );
    expect(JSON.stringify(listEnvelope)).toBe(listJson);
    expect(code).toBe(listCode);
    expect(decodeCode(code)).toEqual({ ok: true, value: listEnvelope });
  });
});

describe('buildShareLink', () => {
  it('puts the code in the fragment of the given origin', () => {
    expect(buildShareLink('1.abc', 'https://listo.test')).toBe('https://listo.test/import#1.abc');
  });
});

describe('listToEnvelope', () => {
  async function seedExampleList(): Promise<string> {
    const { list } = await seedList('Shopping 9 Dec', [
      { name: 'Milk', quantity: 2 },
      {
        name: 'Parmesan',
        sources: [
          { sectionName: 'Dinner', subsectionName: 'Risotto' },
          { sectionName: 'Dinner', subsectionName: 'Pasta' },
        ],
      },
      { name: 'Rice', checked: true },
    ]);
    return list.id;
  }

  it('leaves ticked items out with onlyUnticked and gives the PLAN example', async () => {
    const listId = await seedExampleList();

    expect(await listToEnvelope(listId, { onlyUnticked: true })).toEqual(listEnvelope);
  });

  it('includes ticked items, unticked in the payload, when onlyUnticked is false', async () => {
    const listId = await seedExampleList();

    const envelope = await listToEnvelope(listId, { onlyUnticked: false });

    expect(envelope.t === 'list' && envelope.d.i.at(-1)).toEqual(['Rice', 1]);
  });

  it('writes a section-only source as [section] and keeps a note', async () => {
    const { list } = await seedList('L', [
      { name: 'Rice', note: 'Arborio', sources: [{ sectionName: 'Dinner' }] },
    ]);

    const envelope = await listToEnvelope(list.id, { onlyUnticked: false });

    expect(envelope.t === 'list' && envelope.d.i).toEqual([['Rice', 1, 'Arborio', [['Dinner']]]]);
  });

  it.each([
    ['listToEnvelope', () => listToEnvelope('missing', { onlyUnticked: false })],
    ['sectionToEnvelope', () => sectionToEnvelope('missing')],
    ['subsectionToEnvelope', () => subsectionToEnvelope('missing')],
  ])('%s throws for an unknown id', async (name, call) => {
    await expect(call()).rejects.toThrow(`${name}: not found`);
  });
});

describe('library envelopes', () => {
  it('builds the Dinner section with subsections and items by order', async () => {
    const library = await seedLibrary({
      Dinner: { Risotto: ['Rice', 'Chicken stock', 'Parmesan'], Pasta: ['Spaghetti', 'Parmesan'] },
    });

    const envelope = await sectionToEnvelope(library.sections['Dinner']!.id);

    expect(envelope).toEqual(sectionEnvelope);
  });

  it('builds a subsection envelope without its section name', async () => {
    const library = await seedLibrary({ Dinner: { Risotto: ['Rice'] } });

    const envelope = await subsectionToEnvelope(library.subsections['Dinner › Risotto']!.id);

    expect(envelope).toEqual({ v: 1, t: 'subsection', d: { n: 'Risotto', i: [['Rice']] } });
  });

  it('keeps notes on sections, subsections and items', async () => {
    const library = await seedLibrary({ Dinner: { Risotto: ['Rice'] } });
    const section = library.sections['Dinner']!;
    const subsection = library.subsections['Dinner › Risotto']!;
    await updateSection(section.id, { name: 'Dinner', note: 'Weeknights' });
    await updateSubsection(subsection.id, { name: 'Risotto', note: 'Slow' });
    await updateItem(library.items[0]!.id, { name: 'Rice', note: 'Arborio' });

    expect(await sectionToEnvelope(section.id)).toEqual({
      v: 1,
      t: 'section',
      d: {
        n: 'Dinner',
        o: 'Weeknights',
        i: [],
        s: [{ n: 'Risotto', o: 'Slow', i: [['Rice', 'Arborio']] }],
      },
    });
  });
});

describe('round trips', () => {
  const names = ['Crème fraîche', 'Jalapeño', '🍋 Lemons', 'Fruit/Veg', 'Pasta/Pizza'];

  it.each(names)('a list item named %s keeps its name, note and sources', (name) => {
    const envelope: Envelope = {
      v: 1,
      t: 'list',
      d: {
        n: name,
        i: [
          [name, 3, 'a note', [[name, name]]],
          [`${name} 2`, 1],
        ],
      },
    };

    expect(decoded(envelope)).toEqual(envelope);
  });

  it.each(names)('a section named %s keeps order and notes', (name) => {
    const envelope: Envelope = {
      v: 1,
      t: 'section',
      d: {
        n: name,
        o: 'Section note',
        i: [[name, 'Item note'], ['Plain']],
        s: [
          { n: `${name} b`, i: [['One'], ['Two', 'Note']] },
          { n: `${name} a`, o: 'Sub note', i: [] },
        ],
      },
    };

    expect(decoded(envelope)).toEqual(envelope);
  });

  it.each(names)('a subsection named %s round-trips', (name) => {
    const envelope: Envelope = { v: 1, t: 'subsection', d: { n: name, i: [[name], ['B', 'n']] } };

    expect(decoded(envelope)).toEqual(envelope);
  });

  it('keeps the section fixture through a code', () => {
    expect(decoded(sectionEnvelope)).toEqual(sectionEnvelope);
  });
});

describe('shareMode', () => {
  it.each([
    [0, 'all'],
    [1800, 'all'],
    [1801, 'noQr'],
    [30000, 'noQr'],
    [30001, 'fileOnly'],
  ] as const)('gives the right mode for a link of %i characters', (length, mode) => {
    expect(shareMode(length)).toBe(mode);
  });
});

describe('shareFileName', () => {
  it.each([
    ['Shopping 9 Dec', 'listo-shopping-9-dec.json'],
    ['Crème brûlée', 'listo-cr-me-br-l-e.json'],
    ['Dinner / Pasta', 'listo-dinner-pasta.json'],
    ['Pasta', 'listo-pasta.json'],
    ['ñ', 'listo.json'],
    ['', 'listo.json'],
  ])('turns "%s" into %s', (name, fileName) => {
    expect(shareFileName(name)).toBe(fileName);
  });
});
