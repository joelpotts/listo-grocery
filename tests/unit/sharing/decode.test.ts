import { compressToEncodedURIComponent } from 'lz-string';
import { describe, expect, it } from 'vitest';

import { copy } from '@/domain/copy';
import {
  MAX_CODE_LENGTH,
  MAX_DECOMPRESSED_LENGTH,
  MAX_JSON_FILE_BYTES,
  decodeCode,
  extractCode,
  parseEnvelopeJson,
} from '@/sharing/decode';

import { codeFromJson, listCode, listEnvelope, listJson } from '../../fixtures/share-codes';

const C = listCode;

describe('extractCode', () => {
  it('uses a code that is long enough for the fixtures', () => {
    expect(C.length - 2).toBeGreaterThan(16);
  });

  it.each([
    ['a link', 'https://listo.test/import#1.abc', '1.abc'],
    ['a link with a path', 'https://listo.test/app/import#1.abc', '1.abc'],
    ['a bare code', C, C],
    ['a link in a message', `Here's my list: https://listo.test/import#${C} thanks`, C],
    ['a code after text', `Code: ${C}`, C],
    ['a code with whitespace around it', `  \n${C}\n `, C],
    [
      'a link after an earlier bare-looking token',
      `2.AAAAAAAAAAAAAAAAAAAA https://x.test/import#${C}`,
      C,
    ],
  ])('finds %s', (_label, input, expected) => {
    expect(extractCode(input)).toBe(expected);
  });

  it.each(['hello', '', 'x1.abc', '1.abc', 'Buy 2.5kg milk', 'v1.2'])(
    'returns null for %j',
    (input) => {
      expect(extractCode(input)).toBeNull();
    },
  );
});

describe('decodeCode', () => {
  it('decodes the fixture code', () => {
    expect(decodeCode(C)).toEqual({ ok: true, value: listEnvelope });
  });

  const nullCode = `1.${compressToEncodedURIComponent('')}`;

  it.each([
    ['a newer code prefix', '2.abc', 'newer_version', copy.importNewerVersion],
    [
      'a newer v in the JSON',
      codeFromJson('{"v":2,"t":"list","d":{"n":"A","i":[]}}'),
      'newer_version',
      copy.importNewerVersion,
    ],
    ['prefix 0', '0.abc', 'unreadable', copy.importUnreadable],
    ['no prefix', 'abc', 'unreadable', copy.importUnreadable],
    ['an empty string', '', 'unreadable', copy.importUnreadable],
    ['data that decompresses to null', '1.!!!!', 'unreadable', copy.importUnreadable],
    ['data that decompresses to an empty string', nullCode, 'unreadable', copy.importUnreadable],
    ['invalid JSON', codeFromJson('{not json'), 'unreadable', copy.importUnreadable],
    [
      'an unknown type',
      codeFromJson('{"v":1,"t":"recipe","d":{}}'),
      'unreadable',
      copy.importUnreadable,
    ],
    [
      'an empty list name',
      codeFromJson('{"v":1,"t":"list","d":{"n":"","i":[]}}'),
      'unreadable',
      copy.importUnreadable,
    ],
  ])('returns %s as %s', (_label, code, errorCode, message) => {
    expect(decodeCode(code)).toEqual({ ok: false, error: { code: errorCode, message } });
  });

  it.each([
    [MAX_CODE_LENGTH, true],
    [MAX_CODE_LENGTH + 1, false],
  ])('a code padded to %i characters ok=%s', (length, isOk) => {
    const result = decodeCode(C.padEnd(length, 'A'));

    expect(result.ok).toBe(isOk);
    if (result.ok) {
      expect(result.value).toEqual(listEnvelope);
    } else {
      expect(result.error).toEqual({ code: 'too_large', message: copy.importTooLarge });
    }
  });

  // Compressing 2,000,000 characters is slow when the whole suite runs in parallel: 30 s timeout.
  it.each([
    [MAX_DECOMPRESSED_LENGTH, 'unreadable'],
    [MAX_DECOMPRESSED_LENGTH + 1, 'too_large'],
  ])(
    'decompressed text of %i characters gives %s',
    (length, errorCode) => {
      const code = `1.${compressToEncodedURIComponent('a'.repeat(length))}`;

      const result = decodeCode(code);

      expect(result.ok).toBe(false);
      expect(!result.ok && result.error.code).toBe(errorCode);
    },
    30_000,
  );
});

describe('parseEnvelopeJson', () => {
  it('parses a pretty-printed envelope', () => {
    expect(parseEnvelopeJson(JSON.stringify(listEnvelope, null, 2))).toEqual({
      ok: true,
      value: listEnvelope,
    });
  });

  it('returns unreadable for invalid JSON', () => {
    expect(parseEnvelopeJson('{nope')).toMatchObject({ ok: false, error: { code: 'unreadable' } });
  });

  it('returns newer_version for a newer envelope', () => {
    expect(parseEnvelopeJson('{"v":3}')).toMatchObject({
      ok: false,
      error: { code: 'newer_version' },
    });
  });

  it.each([
    [MAX_JSON_FILE_BYTES, 'unreadable'],
    [MAX_JSON_FILE_BYTES + 1, 'too_large'],
  ])('text of %i UTF-8 bytes gives %s', (bytes, errorCode) => {
    // "é" is two bytes, so the text has fewer characters than bytes.
    const text = 'é'.repeat(Math.floor(bytes / 2)) + 'e'.repeat(bytes % 2);

    expect(new TextEncoder().encode(text).length).toBe(bytes);
    expect(parseEnvelopeJson(text)).toMatchObject({ ok: false, error: { code: errorCode } });
  });

  it('keeps the fixture JSON readable as a file', () => {
    expect(parseEnvelopeJson(listJson).ok).toBe(true);
  });
});
