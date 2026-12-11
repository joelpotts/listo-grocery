import { describe, expect, it } from 'vitest';

import { copy } from '@/domain/copy';
import { MAX_IMPORT_ITEMS, validateEnvelope } from '@/sharing/envelope';
import type { Envelope } from '@/sharing/envelope';

import { listEnvelope, sectionEnvelope } from '../../fixtures/share-codes';

const list = (...items: unknown[]): unknown => ({ v: 1, t: 'list', d: { n: 'A', i: items } });
const section = (direct: unknown[], subs: unknown[]): unknown => ({
  v: 1,
  t: 'section',
  d: { n: 'Dinner', i: direct, s: subs },
});

function value(json: unknown): Envelope {
  const result = validateEnvelope(json);
  if (!result.ok) {
    throw new Error(`expected ok, got ${result.error.code}`);
  }
  return result.value;
}

function listItems(json: unknown): unknown[] {
  const envelope = value(json);
  return envelope.t === 'list' ? envelope.d.i : [];
}

describe('validateEnvelope', () => {
  it('accepts the fixture envelopes unchanged', () => {
    expect(value(listEnvelope)).toEqual(listEnvelope);
    expect(value(sectionEnvelope)).toEqual(sectionEnvelope);
  });

  it.each([
    ['null', null],
    ['a number', 42],
    ['a string', 'text'],
    ['an empty object', {}],
    ['no d', { v: 1, t: 'list' }],
    ['items not an array', { v: 1, t: 'list', d: { n: 'A', i: 'x' } }],
    ['a numeric item name', list([5, 1])],
    ['an item that is a string', list('Milk')],
    ['sources as a string', list(['Milk', 1, '', 'Dinner'])],
    ['a numeric note', list(['Milk', 1, 5])],
    ['an unknown type', { v: 1, t: 'recipe', d: {} }],
    ['an unknown version 0', { v: 0, t: 'list', d: { n: 'A', i: [] } }],
    ['a null subsection items', section([], [{ n: 'Risotto', i: null }])],
    ['an empty list name', { v: 1, t: 'list', d: { n: '  ', i: [] } }],
    ['an empty subsection name', section([], [{ n: '', i: [] }])],
  ])('returns unreadable for %s without throwing', (_label, json) => {
    const result = validateEnvelope(json);

    expect(result).toEqual({
      ok: false,
      error: { code: 'unreadable', message: copy.importUnreadable },
    });
  });

  it('returns newer_version for a v above 1', () => {
    expect(validateEnvelope({ v: 2, t: 'list' })).toEqual({
      ok: false,
      error: { code: 'newer_version', message: copy.importNewerVersion },
    });
  });

  describe('item limit (P5, P22)', () => {
    const items = (count: number): unknown[] => Array.from({ length: count }, (_, i) => [`I${i}`]);

    it.each([
      [MAX_IMPORT_ITEMS, true],
      [MAX_IMPORT_ITEMS + 1, false],
    ])('a list with %i items ok=%s', (count, isOk) => {
      expect(validateEnvelope(list(...items(count))).ok).toBe(isOk);
    });

    it.each([
      [1000, 1000, true],
      [1000, 1001, false],
    ])('a section with %i direct and %i subsection items ok=%s', (direct, nested, isOk) => {
      const result = validateEnvelope(section(items(direct), [{ n: 'Risotto', i: items(nested) }]));

      expect(result.ok).toBe(isOk);
      if (!result.ok) {
        expect(result.error).toEqual({ code: 'too_large', message: copy.importTooLarge });
      }
    });

    it('counts entries that are later dropped or collapsed', () => {
      const blanks = Array.from({ length: 2001 }, () => ['  ']);

      expect(validateEnvelope(list(...blanks))).toMatchObject({
        ok: false,
        error: { code: 'too_large' },
      });
    });
  });

  describe('truncation and stripping', () => {
    it.each([
      [80, 80],
      [81, 80],
    ])('a name of %i characters is kept at %i', (length, expected) => {
      const items = listItems(list(['x'.repeat(length), 1])) as [string][];

      expect(items[0]?.[0]).toHaveLength(expected);
    });

    it.each([
      [200, 200],
      [201, 200],
    ])('a note of %i characters is kept at %i', (length, expected) => {
      const items = listItems(list(['Milk', 1, 'n'.repeat(length)])) as [string, number, string][];

      expect(items[0]?.[2]).toHaveLength(expected);
    });

    it('drops an item whose name is blank', () => {
      expect(listItems(list(['   ', 1], ['Milk', 1]))).toEqual([['Milk', 1]]);
    });

    it('strips extra keys and extra tuple elements', () => {
      const json = {
        v: 1,
        t: 'section',
        x: 1,
        d: {
          n: 'Dinner',
          x: 1,
          i: [['Rice', 'note', 'extra']],
          s: [{ n: 'Risotto', x: 1, i: [] }],
        },
      };

      expect(value(json)).toEqual({
        v: 1,
        t: 'section',
        d: { n: 'Dinner', i: [['Rice', 'note']], s: [{ n: 'Risotto', i: [] }] },
      });
    });
  });

  describe('canonical form', () => {
    it.each([
      [
        'keeps the empty note when sources exist',
        ['Parmesan', 1, '', [['Dinner', 'Risotto']]],
        ['Parmesan', 1, '', [['Dinner', 'Risotto']]],
      ],
      ['drops empty sources', ['Milk', 2, '', []], ['Milk', 2]],
      ['drops a blank note', ['Milk', 2, '  '], ['Milk', 2]],
      ['drops a source without a section', ['Milk', 2, '', [['', 'Risotto']]], ['Milk', 2]],
      [
        'shortens a source with an empty subsection',
        ['Milk', 2, '', [['Dinner', '']]],
        ['Milk', 2, '', [['Dinner']]],
      ],
    ])('%s', (_label, item, expected) => {
      expect(listItems(list(item))).toEqual([expected]);
    });
  });

  describe('quantity', () => {
    it.each([
      [2.6, 3],
      [2.4, 2],
      [0, 1],
      [-3, 1],
      [150, 99],
      ['5', 1],
      [null, 1],
      [undefined, 1],
    ])('%j becomes %i', (qty, expected) => {
      expect(listItems(list(['Milk', qty]))).toEqual([['Milk', expected]]);
    });

    it('treats a missing quantity as 1', () => {
      expect(listItems(list(['Milk']))).toEqual([['Milk', 1]]);
    });
  });

  describe('duplicates (P6)', () => {
    it('collapses list items into the first by the list rule', () => {
      const items = listItems(
        list(
          ['Rice', 2, '', [['Dinner', 'Risotto']]],
          [
            'rice',
            5,
            'Arborio',
            [
              ['Dinner', 'Pasta'],
              ['Dinner', 'Risotto'],
            ],
          ],
        ),
      );

      expect(items).toEqual([
        [
          'Rice',
          2,
          'Arborio',
          [
            ['Dinner', 'Risotto'],
            ['Dinner', 'Pasta'],
          ],
        ],
      ]);
    });

    it('collapses library items, keeping the first note unless absent', () => {
      const envelope = value({
        v: 1,
        t: 'subsection',
        d: {
          n: 'Risotto',
          i: [
            ['Rice'],
            ['RICE', 'Arborio'],
            ['Rice', 'Other'],
            ['Parmesan', 'a'],
            ['parmesan', 'b'],
          ],
        },
      });

      expect(envelope).toEqual({
        v: 1,
        t: 'subsection',
        d: {
          n: 'Risotto',
          i: [
            ['Rice', 'Arborio'],
            ['Parmesan', 'a'],
          ],
        },
      });
    });

    it('merges subsections with the same name inside a section', () => {
      const envelope = value(
        section(
          [],
          [
            { n: 'Risotto', i: [['Rice']] },
            { n: 'risotto', o: 'Quick', i: [['RICE'], ['Parmesan']] },
          ],
        ),
      );

      expect(envelope).toEqual({
        v: 1,
        t: 'section',
        d: { n: 'Dinner', i: [], s: [{ n: 'Risotto', o: 'Quick', i: [['Rice'], ['Parmesan']] }] },
      });
    });
  });
});
