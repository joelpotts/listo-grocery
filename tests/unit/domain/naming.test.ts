import { describe, expect, it } from 'vitest';

import { MONTHS, defaultListName, firstFreeName } from '@/domain/naming';
import { nameKey } from '@/domain/normalize';

const keys = (...names: string[]): Set<string> => new Set(names.map(nameKey));

describe('defaultListName', () => {
  const cases = MONTHS.flatMap((month, monthIndex) =>
    [1, 10].map((day) => [monthIndex, day, `Shopping ${day} ${month}`] as const),
  );

  it.each(cases)('month %i day %i gives %s', (monthIndex, day, expected) => {
    expect(defaultListName(new Date(2026, monthIndex, day, 12))).toBe(expected);
  });

  it('uses Sep, not Sept', () => {
    expect(defaultListName(new Date(2026, 8, 1, 12))).toBe('Shopping 1 Sep');
  });

  it('has no leading zero on the day', () => {
    expect(defaultListName(new Date(2026, 11, 9, 12))).toBe('Shopping 9 Dec');
  });
});

describe('firstFreeName', () => {
  it('returns the base when it is free', () => {
    expect(firstFreeName('Shopping 9 Dec', keys())).toBe('Shopping 9 Dec');
  });

  it('adds (2) when the base is taken', () => {
    expect(firstFreeName('Shopping 9 Dec', keys('Shopping 9 Dec'))).toBe('Shopping 9 Dec (2)');
  });

  it('adds (3) when (2) is also taken', () => {
    const taken = keys('Shopping 9 Dec', 'Shopping 9 Dec (2)');
    expect(firstFreeName('Shopping 9 Dec', taken)).toBe('Shopping 9 Dec (3)');
  });

  it('compares case-insensitively', () => {
    expect(firstFreeName('Shopping 9 Dec', keys('shopping 9 dec'))).toBe('Shopping 9 Dec (2)');
  });

  it('cuts an 80-character base so the result is 80 characters ending in (2)', () => {
    const base = 'a'.repeat(80);
    const result = firstFreeName(base, keys(base));

    expect(result).toHaveLength(80);
    expect(result.endsWith(' (2)')).toBe(true);
    expect(result).toBe(`${'a'.repeat(76)} (2)`);
  });

  it('keeps a 78-character base within 80 characters', () => {
    const base = 'b'.repeat(78);
    const result = firstFreeName(base, keys(base));

    expect(result.length).toBeLessThanOrEqual(80);
    expect(result.endsWith(' (2)')).toBe(true);
  });

  it('does not leave a space before the suffix after cutting', () => {
    const base = `${'c'.repeat(75)} ${'d'.repeat(4)}`;
    const result = firstFreeName(base, keys(base));

    expect(result).toBe(`${'c'.repeat(75)} (2)`);
  });

  it('never exceeds 80 characters across many suffixes', () => {
    const base = 'e'.repeat(80);
    const taken = keys(base);
    for (let number = 2; number <= 12; number++) {
      const name = firstFreeName(base, taken);
      expect(name.length).toBeLessThanOrEqual(80);
      taken.add(nameKey(name));
    }
  });
});
