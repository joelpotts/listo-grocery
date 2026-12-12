import { describe, expect, it } from 'vitest';

import {
  backupSummary,
  formatContents,
  formatDate,
  formatItemCount,
  sourceLabel,
  sourceLine,
  sourcePath,
} from '@/domain/format';

describe('formatDate', () => {
  it.each([
    [new Date(2026, 11, 9, 12), '9 Dec 2026'],
    [new Date(2027, 0, 31, 23, 30), '31 Jan 2027'],
  ])('formats %s as %s', (date, expected) => {
    expect(formatDate(date.getTime())).toBe(expected);
  });
});

describe('formatItemCount', () => {
  it.each([
    [0, 'No items'],
    [1, '1 item'],
    [12, '12 items'],
  ])('%i gives %s', (count, expected) => {
    expect(formatItemCount(count)).toBe(expected);
  });
});

describe('formatContents', () => {
  it.each([
    [0, 0, 'Empty'],
    [0, 3, '3 items'],
    [1, 0, '1 subsection'],
    [2, 14, '2 subsections · 14 items'],
    [1, 1, '1 subsection · 1 item'],
  ])('%i subsections and %i items gives %s', (subsections, items, expected) => {
    expect(formatContents({ subsections, items })).toBe(expected);
  });
});

describe('sources', () => {
  const risotto = { sectionName: 'Dinner', subsectionName: 'Risotto' };
  const pasta = { sectionName: 'Dinner', subsectionName: 'Pasta' };
  const direct = { sectionName: 'Lunch' };

  it('labels with the subsection name, else the section name', () => {
    expect(sourceLabel(risotto)).toBe('Risotto');
    expect(sourceLabel(direct)).toBe('Lunch');
  });

  it('de-duplicates labels and keeps order', () => {
    expect(sourceLine([risotto, pasta, risotto])).toBe('Risotto, Pasta');
    expect(sourceLine([])).toBe('');
  });

  it('builds a path with and without a subsection', () => {
    expect(sourcePath(risotto)).toBe('Dinner › Risotto');
    expect(sourcePath({ sectionName: 'Dinner' })).toBe('Dinner');
  });
});

describe('backupSummary', () => {
  const NOON_9_DEC_2026 = new Date('2026-12-09T12:00:00').getTime();
  const counts = { sections: 8, subsections: 3, items: 112, lists: 5 };

  it('words the PLAN example with the date', () => {
    expect(backupSummary(NOON_9_DEC_2026, counts)).toBe(
      'Backup from 9 Dec 2026: 8 sections, 3 subsections, 112 items, 5 lists.',
    );
  });

  it.each([
    [0, '0 sections, 0 subsections, 0 items, 0 lists'],
    [1, '1 section, 1 subsection, 1 item, 1 list'],
    [2, '2 sections, 2 subsections, 2 items, 2 lists'],
  ])('puts %i of each part in the right number', (count, expected) => {
    const all = { sections: count, subsections: count, items: count, lists: count };

    expect(backupSummary(NOON_9_DEC_2026, all)).toBe(`Backup from 9 Dec 2026: ${expected}.`);
  });
});
