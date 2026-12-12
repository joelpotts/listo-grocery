import { decompressFromEncodedURIComponent } from 'lz-string';

import { isBackupLike, validateBackup } from '@/domain/backupFormat';
import type { Backup } from '@/domain/backupFormat';
import { copy } from '@/domain/copy';
import { err, ok } from '@/domain/types';
import type { Result } from '@/domain/types';
import { validateEnvelope } from '@/sharing/envelope';
import type { Envelope } from '@/sharing/envelope';

export const MAX_CODE_LENGTH = 100_000;
export const MAX_DECOMPRESSED_LENGTH = 2_000_000;
/** "10 MB" is 10,485,760 bytes of UTF-8 (PLAN P22). */
export const MAX_JSON_FILE_BYTES = 10 * 1024 * 1024;

const CODE_CHARACTERS = '[A-Za-z0-9+\\-$]';
/** A bare code or one inside a message must be at least this long after the dot, so "v1.2" isn't one. */
const MIN_PLAIN_CODE_LENGTH = 16;

const codeAfterHash = new RegExp(`#(\\d+)\\.(${CODE_CHARACTERS}+)`);
const codeAtStart = new RegExp(`^(\\d+)\\.(${CODE_CHARACTERS}{${MIN_PLAIN_CODE_LENGTH},})`);
const codeAfterSpace = new RegExp(`\\s(\\d+)\\.(${CODE_CHARACTERS}{${MIN_PLAIN_CODE_LENGTH},})`);

/**
 * Finds a share code in a full link, a bare `1.xxx` or a message containing either.
 * Prefers a code right after `#`, then one at the start, then one after whitespace.
 */
export function extractCode(input: string): string | null {
  const text = input.trim();
  for (const pattern of [codeAfterHash, codeAtStart, codeAfterSpace]) {
    const match = pattern.exec(text);
    if (match !== null) {
      return `${match[1]}.${match[2]}`;
    }
  }
  return null;
}

const unreadable = (): Result<never> => err('unreadable', copy.importUnreadable);
const tooLarge = (): Result<never> => err('too_large', copy.importTooLarge);

function parseJson(text: string): { ok: true; json: unknown } | { ok: false } {
  try {
    return { ok: true, json: JSON.parse(text) as unknown };
  } catch {
    return { ok: false };
  }
}

function validateJsonText(text: string): Result<Envelope> {
  const parsed = parseJson(text);
  return parsed.ok ? validateEnvelope(parsed.json) : unreadable();
}

/** The format version in front of the code, or null when the code has no `<digits>.` prefix. */
function codePrefixVersion(code: string): number | null {
  const match = /^(\d+)\./.exec(code);
  return match === null ? null : Number(match[1]);
}

/** lz-string returns null for most bad input but can throw on some; both mean unreadable. */
function decompress(compressed: string): string | null {
  try {
    return decompressFromEncodedURIComponent(compressed);
  } catch {
    return null;
  }
}

/** Decodes a share code (PLAN §9.3). Never throws. */
export function decodeCode(code: string): Result<Envelope> {
  if (code.length > MAX_CODE_LENGTH) {
    return tooLarge();
  }
  const version = codePrefixVersion(code);
  if (version === null) {
    return unreadable();
  }
  if (version > 1) {
    return err('newer_version', copy.importNewerVersion);
  }
  if (version !== 1) {
    return unreadable();
  }
  const text = decompress(code.slice(code.indexOf('.') + 1));
  if (text === null || text === '') {
    return unreadable();
  }
  return text.length > MAX_DECOMPRESSED_LENGTH ? tooLarge() : validateJsonText(text);
}

/** What a JSON file chosen on the Import page holds: a share envelope or a backup (PLAN §9.3). */
export type JsonFileContents =
  { kind: 'envelope'; envelope: Envelope } | { kind: 'backup'; backup: Backup };

const isTooLarge = (text: string): boolean =>
  new TextEncoder().encode(text).length > MAX_JSON_FILE_BYTES;

/** Parses the text of a share file (the uncompressed envelope JSON). Never throws. */
export function parseEnvelopeJson(text: string): Result<Envelope> {
  return isTooLarge(text) ? tooLarge() : validateJsonText(text);
}

/**
 * Parses a chosen JSON file (PLAN §9.3): over 10 MB → `too_large`; an object with
 * `app: 'listo'` and `kind: 'backup'` is validated as a backup, anything else as an envelope.
 * Never throws.
 */
export function parseJsonFile(text: string): Result<JsonFileContents> {
  if (isTooLarge(text)) {
    return tooLarge();
  }
  const parsed = parseJson(text);
  if (!parsed.ok) {
    return unreadable();
  }
  if (isBackupLike(parsed.json)) {
    const backup = validateBackup(parsed.json);
    return backup.ok ? ok({ kind: 'backup', backup: backup.value }) : backup;
  }
  const envelope = validateEnvelope(parsed.json);
  return envelope.ok ? ok({ kind: 'envelope', envelope: envelope.value }) : envelope;
}
