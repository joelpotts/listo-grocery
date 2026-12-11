import { describe, expect, it } from 'vitest';

import { nameKey, searchKey } from '@/domain/normalize';

describe('nameKey', () => {
  it('trims, collapses inner whitespace and lower-cases', () => {
    expect(nameKey('  Chicken \t  STOCK ')).toBe('chicken stock');
  });

  it('keeps accents', () => {
    expect(nameKey('Crème')).not.toBe(nameKey('Creme'));
  });
});

describe('searchKey', () => {
  it('ignores accents and case', () => {
    expect(searchKey('Crème fraîche')).toBe(searchKey('creme fraiche'));
  });
});
