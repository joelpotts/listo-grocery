import { copy } from '@/domain/copy';
import { MONTHS } from '@/domain/naming';
import type { ItemSource } from '@/domain/types';

export const META_SEPARATOR = ' · ';
export const LIST_SEPARATOR = ', ';
export const PATH_SEPARATOR = ' › ';

/** "9 Dec 2026" in local time, without `Intl` (P3). */
export function formatDate(epochMs: number): string {
  const date = new Date(epochMs);
  return `${date.getDate()} ${MONTHS[date.getMonth()] ?? ''} ${date.getFullYear()}`;
}

/** "No items", "1 item", "12 items". */
export function formatItemCount(count: number): string {
  return copy.itemCount(count);
}

/** "2 subsections · 14 items"; zero parts left out; "Empty" when both are 0 (PLAN §13.2). */
export function formatContents(counts: { subsections: number; items: number }): string {
  const parts: string[] = [];
  if (counts.subsections > 0) {
    parts.push(copy.subsectionCount(counts.subsections));
  }
  if (counts.items > 0) {
    parts.push(copy.itemCount(counts.items));
  }
  return parts.length === 0 ? copy.contentsEmpty : parts.join(META_SEPARATOR);
}

/** The subsection name, or the section name when there is none (PLAN §7.5.3). */
export function sourceLabel(source: ItemSource): string {
  return source.subsectionName ?? source.sectionName;
}

/** Unique source labels in order, joined with ", ". */
export function sourceLine(sources: readonly ItemSource[]): string {
  return [...new Set(sources.map(sourceLabel))].join(LIST_SEPARATOR);
}

/** "Dinner › Risotto", or "Dinner" without a subsection. */
export function sourcePath(source: ItemSource): string {
  return source.subsectionName === undefined
    ? source.sectionName
    : `${source.sectionName}${PATH_SEPARATOR}${source.subsectionName}`;
}

// --- Backup ---

const pluralise = (count: number, singular: string): string =>
  `${count} ${singular}${count === 1 ? '' : 's'}`;

/** "Backup from 9 Dec 2026: 8 sections, 3 subsections, 112 items, 5 lists." (PLAN §10.3). */
export function backupSummary(
  exportedAt: number,
  counts: { sections: number; subsections: number; items: number; lists: number },
): string {
  const parts = [
    pluralise(counts.sections, 'section'),
    pluralise(counts.subsections, 'subsection'),
    pluralise(counts.items, 'item'),
    pluralise(counts.lists, 'list'),
  ];
  return `Backup from ${formatDate(exportedAt)}: ${parts.join(LIST_SEPARATOR)}.`;
}
