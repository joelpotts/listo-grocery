import { describe, expect, it } from 'vitest';

import { mergeChangesItem, mergeIntoExisting, sourcesEqual } from '@/domain/merge';
import type { ItemSource, ListItem } from '@/domain/types';

const RISOTTO: ItemSource = { sectionName: 'Dinner', subsectionName: 'Risotto' };
const PASTA: ItemSource = { sectionName: 'Dinner', subsectionName: 'Pasta' };
const DINNER: ItemSource = { sectionName: 'Dinner' };

const CREATED = 1_000;
const NOW = 5_000;

function listItem(overrides: Partial<ListItem> = {}): ListItem {
  return {
    id: 'item-1',
    listId: 'list-1',
    name: 'Parmesan',
    nameKey: 'parmesan',
    quantity: 2,
    checked: true,
    checkedAt: 2_000,
    sources: [RISOTTO],
    order: 3,
    createdAt: CREATED,
    updatedAt: CREATED,
    ...overrides,
  };
}

describe('sourcesEqual', () => {
  it.each([
    [RISOTTO, { sectionName: 'Dinner', subsectionName: 'Risotto' }, true],
    [RISOTTO, PASTA, false],
    [RISOTTO, DINNER, false],
    [DINNER, { sectionName: 'Dinner' }, true],
    [DINNER, { sectionName: 'dinner' }, false],
  ])('%o and %o → %s', (a, b, expected) => {
    expect(sourcesEqual(a, b)).toBe(expected);
  });
});

describe('mergeIntoExisting', () => {
  it('keeps quantity, checked state, checkedAt, name, order, id and createdAt', () => {
    const existing = listItem();

    const merged = mergeIntoExisting(existing, { sources: [PASTA] }, NOW);

    expect(merged).toMatchObject({
      id: 'item-1',
      name: 'Parmesan',
      nameKey: 'parmesan',
      quantity: 2,
      checked: true,
      checkedAt: 2_000,
      order: 3,
      createdAt: CREATED,
    });
  });

  it('appends a new source and sets updatedAt to now', () => {
    const merged = mergeIntoExisting(listItem(), { sources: [PASTA] }, NOW);

    expect(merged.sources).toEqual([RISOTTO, PASTA]);
    expect(merged.updatedAt).toBe(NOW);
  });

  it('de-duplicates sources within one call', () => {
    const merged = mergeIntoExisting(listItem(), { sources: [PASTA, RISOTTO, PASTA] }, NOW);

    expect(merged.sources).toEqual([RISOTTO, PASTA]);
  });

  it('appends sources to an ad-hoc item', () => {
    const merged = mergeIntoExisting(listItem({ sources: [] }), { sources: [DINNER] }, NOW);

    expect(merged.sources).toEqual([DINNER]);
  });

  it('keeps an existing note', () => {
    const existing = listItem({ note: 'Arborio', sources: [PASTA] });

    const merged = mergeIntoExisting(existing, { note: 'Carnaroli', sources: [RISOTTO] }, NOW);

    expect(merged.note).toBe('Arborio');
  });

  it('fills an empty note with the incoming one', () => {
    const merged = mergeIntoExisting(listItem(), { note: 'Carnaroli' }, NOW);

    expect(merged.note).toBe('Carnaroli');
    expect(merged.updatedAt).toBe(NOW);
  });

  it('does not store an empty incoming note', () => {
    const merged = mergeIntoExisting(listItem(), { note: '', sources: [PASTA] }, NOW);

    expect(merged).not.toHaveProperty('note');
  });

  it.each([
    ['nothing', {}],
    ['sources already present', { sources: [RISOTTO, RISOTTO] }],
    ['an empty note', { note: '', sources: [] }],
  ])('returns the same object when %s comes in', (_case, incoming) => {
    const existing = listItem();

    expect(mergeIntoExisting(existing, incoming, NOW)).toBe(existing);
  });

  it('returns the same object when the note cannot fill', () => {
    const existing = listItem({ note: 'Arborio' });

    expect(mergeIntoExisting(existing, { note: 'Carnaroli', sources: [RISOTTO] }, NOW)).toBe(
      existing,
    );
  });

  it('does not change its arguments', () => {
    const existing = listItem();
    const incoming = { note: 'Carnaroli', sources: [PASTA, RISOTTO] };
    const existingBefore = structuredClone(existing);
    const incomingBefore = structuredClone(incoming);

    const merged = mergeIntoExisting(existing, incoming, NOW);
    merged.sources.push(DINNER);

    expect(existing).toEqual(existingBefore);
    expect(incoming).toEqual(incomingBefore);
  });
});

describe('mergeChangesItem', () => {
  it.each([
    ['{}', listItem(), {}, false],
    ['every source present', listItem(), { sources: [RISOTTO] }, false],
    [
      'every source present and the note cannot fill',
      listItem({ note: 'Arborio' }),
      { note: 'Carnaroli', sources: [RISOTTO] },
      false,
    ],
    ['an empty incoming note', listItem(), { note: '' }, false],
    ['a new source', listItem(), { sources: [PASTA] }, true],
    ['a note for an empty one', listItem(), { note: 'Carnaroli' }, true],
    ['a source with only a section', listItem(), { sources: [DINNER] }, true],
  ])('%s → %s', (_case, existing, incoming, expected) => {
    expect(mergeChangesItem(existing, incoming)).toBe(expected);
  });
});
