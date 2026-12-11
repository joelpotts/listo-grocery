import { describe, expect, it } from 'vitest';

import { copy } from '@/domain/copy';
import {
  clampQuantity,
  isValidQuantity,
  truncate,
  validateName,
  validateNote,
} from '@/domain/validation';

describe('validateName', () => {
  it.each(['', '   '])('rejects %j as required', (raw) => {
    expect(validateName(raw)).toEqual({
      ok: false,
      error: { code: 'required', message: 'Enter a name.', field: 'name' },
    });
  });

  it.each([1, 79, 80])('accepts %i characters', (length) => {
    expect(validateName('a'.repeat(length))).toEqual({ ok: true, value: 'a'.repeat(length) });
  });

  it('rejects 81 characters as too_long', () => {
    expect(validateName('a'.repeat(81))).toEqual({
      ok: false,
      error: { code: 'too_long', message: copy.nameTooLong, field: 'name' },
    });
    expect(copy.nameTooLong).toBe('Use 80 characters or fewer.');
  });

  it('trims the ends and keeps inner whitespace', () => {
    expect(validateName('  Rice  ')).toEqual({ ok: true, value: 'Rice' });
    expect(validateName('Chicken  stock')).toEqual({ ok: true, value: 'Chicken  stock' });
  });

  it('counts the trimmed length', () => {
    expect(validateName(`  ${'a'.repeat(80)}  `).ok).toBe(true);
  });
});

describe('validateNote', () => {
  it.each([undefined, '', '  '])('turns %j into undefined', (raw) => {
    expect(validateNote(raw)).toEqual({ ok: true, value: undefined });
  });

  it.each([199, 200])('accepts %i characters', (length) => {
    expect(validateNote('n'.repeat(length))).toEqual({ ok: true, value: 'n'.repeat(length) });
  });

  it('rejects 201 characters as too_long', () => {
    expect(validateNote('n'.repeat(201))).toEqual({
      ok: false,
      error: { code: 'too_long', message: 'Use 200 characters or fewer.', field: 'note' },
    });
  });

  it('trims the note', () => {
    expect(validateNote('  organic ')).toEqual({ ok: true, value: 'organic' });
  });
});

describe('isValidQuantity', () => {
  it.each([
    [0, false],
    [100, false],
    [1.5, false],
    [NaN, false],
    [1, true],
    [99, true],
  ])('%s is %s', (value, expected) => {
    expect(isValidQuantity(value)).toBe(expected);
  });
});

describe('clampQuantity', () => {
  it.each([
    [0, 1],
    [1, 1],
    [99, 99],
    [100, 99],
    [2.4, 2],
    [2.5, 3],
    [NaN, 1],
    [Infinity, 1],
    [-Infinity, 1],
  ])('%s becomes %s', (value, expected) => {
    expect(clampQuantity(value)).toBe(expected);
  });
});

describe('truncate', () => {
  it('trims then cuts to the maximum', () => {
    expect(truncate('  abcdef ', 3)).toBe('abc');
  });

  it('leaves short strings alone', () => {
    expect(truncate('abc', 5)).toBe('abc');
  });
});
