import '@/domain/zodSetup';
import { z } from 'zod';

import { copy } from '@/domain/copy';
import { nameKey } from '@/domain/normalize';
import { err, ok } from '@/domain/types';
import type { Result } from '@/domain/types';
import { MAX_NAME_LENGTH, MAX_NOTE_LENGTH, clampQuantity, truncate } from '@/domain/validation';

/** Most items one share payload may hold, counted before cleaning (PLAN §9.5, P5, P22). */
export const MAX_IMPORT_ITEMS = 2000;

/** A list item's source: a section, or a section and subsection (D1). */
export type SharedSource = [section: string] | [section: string, subsection: string];
export type SharedListItem = [name: string, qty: number, note?: string, sources?: SharedSource[]];
export type SharedLibItem = [name: string, note?: string];
export type SharedSubsection = { n: string; o?: string; i: SharedLibItem[] };
export type SharedSection = { n: string; o?: string; i: SharedLibItem[]; s: SharedSubsection[] };

/** The share payload, version 1 (PLAN §9.1). */
export type Envelope =
  | { v: 1; t: 'list'; d: { n: string; i: SharedListItem[] } }
  | { v: 1; t: 'section'; d: SharedSection }
  | { v: 1; t: 'subsection'; d: SharedSubsection };

export type ListEnvelope = Extract<Envelope, { t: 'list' }>;
export type SectionEnvelope = Extract<Envelope, { t: 'section' }>;
export type SubsectionEnvelope = Extract<Envelope, { t: 'subsection' }>;

// --- Schemas: the shape only; cleaning happens after parsing. Zod strips unknown object keys. ---

const sourceSchema = z.array(z.string());
const listItemSchema = z
  .tuple([
    z.string(),
    z.unknown().optional(),
    z.string().optional(),
    z.array(sourceSchema).optional(),
  ])
  .rest(z.unknown());
const libItemSchema = z.tuple([z.string(), z.string().optional()]).rest(z.unknown());
const subsectionSchema = z.object({
  n: z.string(),
  o: z.string().optional(),
  i: z.array(libItemSchema),
});
const sectionSchema = subsectionSchema.extend({ s: z.array(subsectionSchema) });
const envelopeSchema = z.discriminatedUnion('t', [
  z.object({
    v: z.literal(1),
    t: z.literal('list'),
    d: z.object({ n: z.string(), i: z.array(listItemSchema) }),
  }),
  z.object({ v: z.literal(1), t: z.literal('section'), d: sectionSchema }),
  z.object({ v: z.literal(1), t: z.literal('subsection'), d: subsectionSchema }),
]);

type ParsedEnvelope = z.infer<typeof envelopeSchema>;
type ParsedListItem = z.infer<typeof listItemSchema>;
type ParsedLibItem = z.infer<typeof libItemSchema>;
type ParsedSubsection = z.infer<typeof subsectionSchema>;

// --- Entry count (P22) ---

function lengthOfArray(value: unknown): number {
  return Array.isArray(value) ? value.length : 0;
}

function propertyOf(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

/** Raw item entries before any cleaning; anything missing or not an array counts as 0 (P22). */
function countRawEntries(json: unknown): number {
  const data = propertyOf(json, 'd');
  const direct = lengthOfArray(propertyOf(data, 'i'));
  const subsections = propertyOf(data, 's');
  if (propertyOf(json, 't') !== 'section' || !Array.isArray(subsections)) {
    return direct;
  }
  return subsections.reduce<number>(
    (sum, subsection) => sum + lengthOfArray(propertyOf(subsection, 'i')),
    direct,
  );
}

function isNewerVersion(json: unknown): boolean {
  const version = propertyOf(json, 'v');
  return typeof version === 'number' && version > 1;
}

// --- Cleaning ---

interface CleanListItem {
  name: string;
  quantity: number;
  note: string | undefined;
  sources: SharedSource[];
}
interface CleanLibItem {
  name: string;
  note: string | undefined;
}

function cleanNote(raw: string | undefined): string | undefined {
  const note = truncate(raw ?? '', MAX_NOTE_LENGTH);
  return note === '' ? undefined : note;
}

function cleanSource(raw: readonly string[]): SharedSource | null {
  const section = truncate(raw[0] ?? '', MAX_NAME_LENGTH);
  if (section === '') {
    return null;
  }
  const subsection = truncate(raw[1] ?? '', MAX_NAME_LENGTH);
  return subsection === '' ? [section] : [section, subsection];
}

function cleanListItem(raw: ParsedListItem): CleanListItem | null {
  const name = truncate(raw[0], MAX_NAME_LENGTH);
  if (name === '') {
    return null;
  }
  const sources: SharedSource[] = [];
  for (const rawSource of raw[3] ?? []) {
    const source = cleanSource(rawSource);
    if (source !== null) {
      sources.push(source);
    }
  }
  const quantity = clampQuantity(typeof raw[1] === 'number' ? raw[1] : Number.NaN);
  return { name, quantity, note: cleanNote(raw[2]), sources };
}

function cleanLibItem(raw: ParsedLibItem): CleanLibItem | null {
  const name = truncate(raw[0], MAX_NAME_LENGTH);
  return name === '' ? null : { name, note: cleanNote(raw[1]) };
}

function sameSource(a: SharedSource, b: SharedSource): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

// --- Duplicates (P6), mirroring PLAN §5.3 on tuples ---

function collapseListItems(items: readonly CleanListItem[]): CleanListItem[] {
  const byKey = new Map<string, CleanListItem>();
  for (const item of items) {
    const key = nameKey(item.name);
    let target = byKey.get(key);
    if (target === undefined) {
      target = { ...item, sources: [] };
      byKey.set(key, target);
    }
    // PLAN §5.3: the first quantity and note stay (an empty note is filled); sources are appended.
    target.note ??= item.note;
    for (const source of item.sources) {
      if (!target.sources.some((present) => sameSource(present, source))) {
        target.sources.push(source);
      }
    }
  }
  return [...byKey.values()];
}

function collapseLibItems(items: readonly CleanLibItem[]): CleanLibItem[] {
  const byKey = new Map<string, CleanLibItem>();
  for (const item of items) {
    const first = byKey.get(nameKey(item.name));
    if (first === undefined) {
      byKey.set(nameKey(item.name), { ...item });
    } else {
      first.note ??= item.note;
    }
  }
  return [...byKey.values()];
}

// --- Canonical output (PLAN §9.1) ---

function toListItem(item: CleanListItem): SharedListItem {
  if (item.sources.length > 0) {
    return [item.name, item.quantity, item.note ?? '', item.sources];
  }
  return item.note === undefined
    ? [item.name, item.quantity]
    : [item.name, item.quantity, item.note];
}

function toLibItem(item: CleanLibItem): SharedLibItem {
  return item.note === undefined ? [item.name] : [item.name, item.note];
}

interface CleanSubsection {
  name: string;
  note: string | undefined;
  items: CleanLibItem[];
}

function cleanSubsection(raw: ParsedSubsection): CleanSubsection | null {
  const name = truncate(raw.n, MAX_NAME_LENGTH);
  if (name === '') {
    return null;
  }
  return {
    name,
    note: cleanNote(raw.o),
    items: raw.i.flatMap((item) => cleanLibItem(item) ?? []),
  };
}

function mergeSubsections(subsections: readonly CleanSubsection[]): CleanSubsection[] {
  const byKey = new Map<string, CleanSubsection>();
  for (const subsection of subsections) {
    const first = byKey.get(nameKey(subsection.name));
    if (first === undefined) {
      byKey.set(nameKey(subsection.name), { ...subsection, items: [...subsection.items] });
    } else {
      first.note ??= subsection.note;
      first.items.push(...subsection.items);
    }
  }
  return [...byKey.values()];
}

function toSharedSubsection(subsection: CleanSubsection): SharedSubsection {
  return {
    n: subsection.name,
    ...(subsection.note === undefined ? {} : { o: subsection.note }),
    i: collapseLibItems(subsection.items).map(toLibItem),
  };
}

function cleanEnvelope(parsed: ParsedEnvelope): Envelope | null {
  if (parsed.t === 'list') {
    const name = truncate(parsed.d.n, MAX_NAME_LENGTH);
    if (name === '') {
      return null;
    }
    const items = parsed.d.i.flatMap((item) => cleanListItem(item) ?? []);
    return { v: 1, t: 'list', d: { n: name, i: collapseListItems(items).map(toListItem) } };
  }
  const own = cleanSubsection(parsed.d);
  if (own === null) {
    return null;
  }
  if (parsed.t === 'subsection') {
    return { v: 1, t: 'subsection', d: toSharedSubsection(own) };
  }
  const subsections = parsed.d.s.map(cleanSubsection);
  if (subsections.includes(null)) {
    return null;
  }
  const merged = mergeSubsections(subsections.flatMap((subsection) => subsection ?? []));
  return {
    v: 1,
    t: 'section',
    d: { ...toSharedSubsection(own), s: merged.map(toSharedSubsection) },
  };
}

/**
 * Checks untrusted parsed JSON against envelope v1 and returns it cleaned in the canonical
 * form (PLAN §9.5). Never throws; any unexpected shape is `unreadable`.
 */
export function validateEnvelope(json: unknown): Result<Envelope> {
  if (isNewerVersion(json)) {
    return err('newer_version', copy.importNewerVersion);
  }
  if (countRawEntries(json) > MAX_IMPORT_ITEMS) {
    return err('too_large', copy.importTooLarge);
  }
  const parsed = envelopeSchema.safeParse(json);
  const envelope = parsed.success ? cleanEnvelope(parsed.data) : null;
  return envelope === null ? err('unreadable', copy.importUnreadable) : ok(envelope);
}
