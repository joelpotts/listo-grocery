import { describe, expect, it } from 'vitest';

import {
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
