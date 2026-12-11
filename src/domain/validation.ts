import { copy } from '@/domain/copy';
import { err, ok } from '@/domain/types';
import type { Result } from '@/domain/types';

export const MAX_NAME_LENGTH = 80;
export const MAX_NOTE_LENGTH = 200;
export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 99;

/** Trims a name; 'required' when empty, 'too_long' over 80 (PLAN §5.3). Errors carry `field: 'name'`. */
export function validateName(raw: string): Result<string> {
  const name = raw.trim();
  if (name === '') {
    return err('required', copy.enterName, 'name');
  }
  if (name.length > MAX_NAME_LENGTH) {
    return err('too_long', copy.nameTooLong, 'name');
  }
  return ok(name);
}

/** Trims a note; empty becomes `undefined`, 'too_long' over 200. Errors carry `field: 'note'`. */
export function validateNote(raw: string | undefined): Result<string | undefined> {
  const note = raw?.trim() ?? '';
  if (note === '') {
    return ok(undefined);
  }
  if (note.length > MAX_NOTE_LENGTH) {
    return err('too_long', copy.noteTooLong, 'note');
  }
  return ok(note);
}

/** True for an integer from 1 to 99. */
export function isValidQuantity(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_QUANTITY && value <= MAX_QUANTITY;
}

/** Rounds, then clamps to 1–99; non-finite numbers become 1 (import, PLAN §9.5). */
export function clampQuantity(value: number): number {
  if (!Number.isFinite(value)) {
    return MIN_QUANTITY;
  }
  return Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, Math.round(value)));
}

/** Cuts a trimmed string to at most `max` characters (import truncation, PLAN §9.5). */
export function truncate(value: string, max: number): string {
  return value.trim().slice(0, max);
}
