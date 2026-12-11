import { copy } from '@/domain/copy';
import { nameKey } from '@/domain/normalize';
import { MAX_NAME_LENGTH } from '@/domain/validation';

/** Fixed English month names, because `Intl` may print "Sept" (P3). */
export const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/** "Shopping 9 Dec": local date, day without a leading zero. */
export function defaultListName(date: Date): string {
  return copy.defaultListBase(date.getDate(), MONTHS[date.getMonth()] ?? '');
}

/** Returns `base` if free, else the first free "base (2)", "base (3)", … (PLAN §5.4). */
export function firstFreeName(base: string, takenNameKeys: ReadonlySet<string>): string {
  if (!takenNameKeys.has(nameKey(base))) {
    return base;
  }
  for (let number = 2; ; number++) {
    const candidate = withSuffix(base, ` (${number})`);
    if (!takenNameKeys.has(nameKey(candidate))) {
      return candidate;
    }
  }
}

/** Appends the suffix, cutting the base so the result is at most 80 characters. */
function withSuffix(base: string, suffix: string): string {
  if (base.length + suffix.length <= MAX_NAME_LENGTH) {
    return base + suffix;
  }
  return base.slice(0, MAX_NAME_LENGTH - suffix.length).trimEnd() + suffix;
}
