import { describe, expect, it } from 'vitest';

import { copy } from '@/domain/copy';
import { MAX_JSON_FILE_BYTES, parseJsonFile } from '@/sharing/decode';

import fixtureJson from '../../fixtures/backup-v1.json';
import { listEnvelope, listJson } from '../../fixtures/share-codes';

const backupText = JSON.stringify(fixtureJson, null, 2);

/** The backup text padded with trailing spaces to exactly `bytes` UTF-8 bytes. */
const backupOfBytes = (bytes: number): string =>
  backupText + ' '.repeat(bytes - new TextEncoder().encode(backupText).length);

describe('parseJsonFile', () => {
  it('reads the backup fixture as a backup', () => {
    const result = parseJsonFile(backupText);

    expect(result).toEqual({ ok: true, value: { kind: 'backup', backup: fixtureJson } });
  });

  it('reads a share file as an envelope', () => {
    const result = parseJsonFile(listJson);

    expect(result).toEqual({ ok: true, value: { kind: 'envelope', envelope: listEnvelope } });
  });

  it.each([
    ['"{"', '{', 'unreadable', copy.importUnreadable],
    ['an empty file', '', 'unreadable', copy.importUnreadable],
    [
      'a backup with v: 2',
      JSON.stringify({ ...fixtureJson, v: 2 }),
      'newer_version',
      copy.importNewerVersion,
    ],
    [
      'a backup without data',
      JSON.stringify({ app: 'listo', kind: 'backup', v: 1 }),
      'unreadable',
      copy.importUnreadable,
    ],
    [
      'an envelope with v: 2',
      JSON.stringify({ ...listEnvelope, v: 2 }),
      'newer_version',
      copy.importNewerVersion,
    ],
    ['other JSON', '{"name":"Rice"}', 'unreadable', copy.importUnreadable],
  ])('%s → %s', (_name, text, code, message) => {
    expect(parseJsonFile(text)).toEqual({ ok: false, error: { code, message } });
  });

  it('accepts a file of exactly 10,485,760 UTF-8 bytes', () => {
    const text = backupOfBytes(MAX_JSON_FILE_BYTES);

    expect(MAX_JSON_FILE_BYTES).toBe(10_485_760);
    expect(parseJsonFile(text)).toMatchObject({ ok: true, value: { kind: 'backup' } });
  });

  it('rejects a file of 10,485,761 UTF-8 bytes as too_large', () => {
    const text = backupOfBytes(MAX_JSON_FILE_BYTES + 1);

    expect(parseJsonFile(text)).toEqual({
      ok: false,
      error: { code: 'too_large', message: copy.importTooLarge },
    });
  });

  it('counts UTF-8 bytes, not characters', () => {
    const text = `${backupText}${'é'.repeat((MAX_JSON_FILE_BYTES - backupText.length) / 2 + 1)}`;

    expect(text.length).toBeLessThan(MAX_JSON_FILE_BYTES);
    expect(parseJsonFile(text)).toMatchObject({ ok: false, error: { code: 'too_large' } });
  });
});
