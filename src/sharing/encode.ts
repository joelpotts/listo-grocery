import { compressToEncodedURIComponent } from 'lz-string';

import { getSectionTree, getSubsectionNode } from '@/db/libraryRepo';
import { getList, getListItems } from '@/db/listsRepo';
import type { ID, ItemSource, LibraryItem, ListItem } from '@/domain/types';
import type {
  Envelope,
  SharedLibItem,
  SharedListItem,
  SharedSource,
  SharedSubsection,
} from '@/sharing/envelope';

/** The link format version written before the compressed data (PLAN §9.2). */
const CODE_VERSION_PREFIX = '1.';

function toSharedSource(source: ItemSource): SharedSource {
  return source.subsectionName === undefined
    ? [source.sectionName]
    : [source.sectionName, source.subsectionName];
}

function toSharedListItem(item: ListItem): SharedListItem {
  if (item.sources.length > 0) {
    return [item.name, item.quantity, item.note ?? '', item.sources.map(toSharedSource)];
  }
  return item.note === undefined
    ? [item.name, item.quantity]
    : [item.name, item.quantity, item.note];
}

function toSharedLibItem(item: LibraryItem): SharedLibItem {
  return item.note === undefined ? [item.name] : [item.name, item.note];
}

function toSharedSubsection(node: {
  name: string;
  note?: string;
  items: readonly LibraryItem[];
}): SharedSubsection {
  return {
    n: node.name,
    ...(node.note === undefined ? {} : { o: node.note }),
    i: node.items.map(toSharedLibItem),
  };
}

/**
 * Builds the envelope for a list; items arrive unticked, so ticked ones are only kept
 * when `onlyUnticked` is false.
 * @throws Error when the list doesn't exist.
 */
export async function listToEnvelope(
  listId: ID,
  opts: { onlyUnticked: boolean },
): Promise<Envelope> {
  const list = await getList(listId);
  if (list === null) {
    throw new Error('listToEnvelope: not found');
  }
  const items = (await getListItems(listId)).filter((item) => !(opts.onlyUnticked && item.checked));
  return { v: 1, t: 'list', d: { n: list.name, i: items.map(toSharedListItem) } };
}

/**
 * Builds the envelope for a section with its subsections.
 * @throws Error when the section doesn't exist.
 */
export async function sectionToEnvelope(sectionId: ID): Promise<Envelope> {
  const tree = await getSectionTree(sectionId);
  if (tree === null) {
    throw new Error('sectionToEnvelope: not found');
  }
  return {
    v: 1,
    t: 'section',
    d: { ...toSharedSubsection(tree), s: tree.subsections.map(toSharedSubsection) },
  };
}

/**
 * Builds the envelope for one subsection.
 * @throws Error when the subsection doesn't exist.
 */
export async function subsectionToEnvelope(subsectionId: ID): Promise<Envelope> {
  const node = await getSubsectionNode(subsectionId);
  if (node === null) {
    throw new Error('subsectionToEnvelope: not found');
  }
  return { v: 1, t: 'subsection', d: toSharedSubsection(node) };
}

/** Turns an envelope into a share code: `1.` plus the compressed JSON (PLAN §9.2). */
export function encodeEnvelope(envelope: Envelope): string {
  return CODE_VERSION_PREFIX + compressToEncodedURIComponent(JSON.stringify(envelope));
}

/** The share link for a code; the data stays in the fragment. The origin is never hard-coded. */
export function buildShareLink(code: string, origin: string = window.location.origin): string {
  return `${origin}/import#${code}`;
}

/** Longest share link that still gets a QR code (PLAN §9.4). */
export const QR_MAX_LINK_LENGTH = 1800;

/** Longest share link that is offered at all; longer ones are file only (PLAN §9.4). */
export const LINK_MAX_LENGTH = 30000;

/** What the share sheet offers for a link: everything, no QR code, or only a file (PLAN §9.4). */
export type ShareMode = 'all' | 'noQr' | 'fileOnly';

/** Picks the share mode from the length of the whole link. */
export function shareMode(linkLength: number): ShareMode {
  if (linkLength > LINK_MAX_LENGTH) {
    return 'fileOnly';
  }
  return linkLength > QR_MAX_LINK_LENGTH ? 'noQr' : 'all';
}

/**
 * The file name for a saved share: `listo-<slug>.json`, or `listo.json` when the name has no
 * letters or digits (PLAN §9.4).
 */
export function shareFileName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug === '' ? 'listo.json' : `listo-${slug}.json`;
}
