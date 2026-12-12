import type { ID, ImportChoice } from '@/domain/types';

/**
 * The choice the importer really carried out, for the toast (PLAN §9.6). The importer re-checks the
 * clash inside its transaction and its results don't say which action ran, so it is worked out from
 * what came back. Merge counts only when the saved id is the clash's id; Replace only when a
 * snapshot came back; New and Keep both read the same in the toast already.
 */
export function effectiveChoice(
  tapped: ImportChoice,
  outcome: { clashId: ID | undefined; savedId: ID; hasSnapshot: boolean },
): ImportChoice {
  if (tapped === 'merge') {
    return outcome.savedId === outcome.clashId ? 'merge' : 'new';
  }
  if (tapped === 'replace') {
    return outcome.hasSnapshot ? 'replace' : 'new';
  }
  return tapped;
}
