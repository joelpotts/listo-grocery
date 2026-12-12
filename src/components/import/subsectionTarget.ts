import { copy } from '@/domain/copy';
import { nameKey } from '@/domain/normalize';
import { validateName } from '@/domain/validation';

/** The select value of "New section…"; section ids are UUIDs, so it can't clash. */
export const NEW_SECTION_VALUE = 'new-section';

/** The error to show under the Name field of "New section…", or undefined when the name is fine (D13). */
export function newSectionNameError(
  raw: string,
  existingNames: readonly string[],
): string | undefined {
  const checked = validateName(raw);
  if (!checked.ok) {
    return checked.error.message;
  }
  const taken = existingNames.find((name) => nameKey(name) === nameKey(checked.value));
  return taken === undefined ? undefined : copy.duplicateSection(taken);
}
