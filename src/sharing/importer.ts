import { noteFirstData } from '@/db/firstData';
import { saveListImport, saveSectionImport, saveSubsectionImport } from '@/db/importRepo';
import type { ImportCount, SubsectionTarget } from '@/db/importRepo';
import { findSectionByName, findSubsectionByName } from '@/db/libraryRepo';
import { findActiveListByName } from '@/db/listsRepo';
import type { Snapshot } from '@/db/snapshots';
import { assertNever } from '@/domain/assertNever';
import type { ID, ImportChoice } from '@/domain/types';
import type {
  Envelope,
  ListEnvelope,
  SectionEnvelope,
  SubsectionEnvelope,
} from '@/sharing/envelope';

/** The record an import's name clashes with: its id and stored name. */
export interface ImportClash {
  id: ID;
  name: string;
}

/** What `importList` saved. `name` is the name as saved (PLAN §9.6). */
export interface ListImportResult {
  listId: ID;
  name: string;
  snapshot?: Snapshot;
}

/** What `importSection` saved. */
export interface SectionImportResult {
  sectionId: ID;
  name: string;
  snapshot?: Snapshot;
}

/** What `importSubsection` saved; `sectionName` is the section it ended up in. */
export interface SubsectionImportResult {
  sectionId: ID;
  subsectionId: ID;
  name: string;
  sectionName: string;
  snapshot?: Snapshot;
}

const asClash = (record: { id: ID; name: string } | null): ImportClash | null =>
  record === null ? null : { id: record.id, name: record.name };

/**
 * The record an envelope's name clashes with (PLAN §9.6): an active list (D7), a section, or a
 * subsection of `targetSectionId` with the same `nameKey`. Subsections without a known target: null.
 */
export async function findClash(e: Envelope, targetSectionId?: ID): Promise<ImportClash | null> {
  switch (e.t) {
    case 'list':
      return asClash(await findActiveListByName(e.d.n));
    case 'section':
      return asClash(await findSectionByName(e.d.n));
    case 'subsection':
      if (targetSectionId === undefined) {
        return null;
      }
      return asClash(await findSubsectionByName(targetSectionId, e.d.n));
    default:
      return assertNever(e);
  }
}

/** Throws unless the choice fits: `new` only without a clash, the others only with one. */
function checkChoice(functionName: string, choice: ImportChoice, hasClash: boolean): void {
  if (choice === 'new' && hasClash) {
    throw new Error(`${functionName}: choice new with a clash`);
  }
  if (choice !== 'new' && !hasClash) {
    throw new Error(`${functionName}: choice ${choice} needs a clash`);
  }
}

/** Drops the repo's `created` count, noting the first saved data when the import inserted any. */
async function finish<T extends ImportCount>(result: T): Promise<Omit<T, 'created'>> {
  const { created, ...saved } = result;
  if (created > 0) {
    await noteFirstData();
  }
  return saved;
}

/**
 * Saves a shared list as new, or merges, replaces or keeps both when an active list has its name.
 * @throws Error when the choice doesn't fit the clash (nothing is written).
 */
export async function importList(e: ListEnvelope, choice: ImportChoice): Promise<ListImportResult> {
  checkChoice('importList', choice, (await findClash(e)) !== null);
  return finish(await saveListImport(e.d, choice));
}

/**
 * Saves a shared section as new, or merges, replaces or keeps both when a section has its name.
 * @throws Error when the choice doesn't fit the clash (nothing is written).
 */
export async function importSection(
  e: SectionEnvelope,
  choice: ImportChoice,
): Promise<SectionImportResult> {
  checkChoice('importSection', choice, (await findClash(e)) !== null);
  return finish(await saveSectionImport(e.d, choice));
}

/**
 * Saves a shared subsection into a section, or into a new section made in the same write (D13).
 * @throws Error when the choice doesn't fit the clash, the section is unknown or the new section
 * name is invalid or taken (nothing is written).
 */
export async function importSubsection(
  e: SubsectionEnvelope,
  target: SubsectionTarget,
  choice: ImportChoice,
): Promise<SubsectionImportResult> {
  const clash = 'sectionId' in target ? await findClash(e, target.sectionId) : null;
  checkChoice('importSubsection', choice, clash !== null);
  return finish(await saveSubsectionImport(e.d, target, choice));
}
