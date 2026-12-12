import { getSectionTree, getSectionsWithCounts } from '@/db/libraryRepo';
import { getActiveLists } from '@/db/listsRepo';
import { assertNever } from '@/domain/assertNever';
import { firstFreeName } from '@/domain/naming';
import { nameKey } from '@/domain/normalize';
import type { ID } from '@/domain/types';
import type { Envelope } from '@/sharing/envelope';

const keysOf = (records: readonly { name: string }[]): Set<string> =>
  new Set(records.map((record) => nameKey(record.name)));

/**
 * The name "Keep both" would save the import under (PLAN §5.4): free among the active lists (D7),
 * all sections, or the target section's subsections.
 */
export async function keepBothName(e: Envelope, targetSectionId?: ID): Promise<string> {
  switch (e.t) {
    case 'list':
      return firstFreeName(e.d.n, keysOf(await getActiveLists()));
    case 'section':
      return firstFreeName(e.d.n, keysOf(await getSectionsWithCounts()));
    case 'subsection': {
      const section = targetSectionId === undefined ? null : await getSectionTree(targetSectionId);
      return firstFreeName(e.d.n, keysOf(section?.subsections ?? []));
    }
    default:
      return assertNever(e);
  }
}
