import type { ItemSource, ListItem } from '@/domain/types';

/** What an add brings to an item that is already on the list (PLAN §5.3). */
export interface MergeInput {
  note?: string;
  sources?: readonly ItemSource[];
}

/** True when both sources name the same section and subsection (exact strings). */
export function sourcesEqual(a: ItemSource, b: ItemSource): boolean {
  return a.sectionName === b.sectionName && a.subsectionName === b.subsectionName;
}

/** `existing` plus each incoming source that isn't there yet, in order, without duplicates. */
function mergedSources(
  existing: readonly ItemSource[],
  incoming: readonly ItemSource[],
): ItemSource[] {
  const sources = [...existing];
  for (const source of incoming) {
    if (!sources.some((present) => sourcesEqual(present, source))) {
      sources.push({ ...source });
    }
  }
  return sources;
}

/** PLAN §5.3: the existing note is kept; an empty one takes a non-empty incoming note. */
function mergedNote(existing: ListItem, incoming: MergeInput): string | undefined {
  if (existing.note !== undefined) {
    return existing.note;
  }
  return incoming.note === '' ? undefined : incoming.note;
}

/** True when `mergeIntoExisting` would change anything other than `updatedAt` (P21). */
export function mergeChangesItem(existing: ListItem, incoming: MergeInput): boolean {
  const sources = mergedSources(existing.sources, incoming.sources ?? []);
  return (
    sources.length !== existing.sources.length || mergedNote(existing, incoming) !== existing.note
  );
}

/**
 * Merges an add into the item already on the list (PLAN §5.3, P21): quantity, checked state,
 * name and order never change; new sources are appended; an empty note is filled. Returns
 * `existing` itself when nothing changes, so callers can skip the write. Never mutates its arguments.
 */
export function mergeIntoExisting(existing: ListItem, incoming: MergeInput, now: number): ListItem {
  if (!mergeChangesItem(existing, incoming)) {
    return existing;
  }
  const note = mergedNote(existing, incoming);
  return {
    ...existing,
    ...(note === undefined ? {} : { note }),
    sources: mergedSources(existing.sources, incoming.sources ?? []),
    updatedAt: now,
  };
}
