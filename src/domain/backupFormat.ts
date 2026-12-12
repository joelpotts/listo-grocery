import '@/domain/zodSetup';
import { z } from 'zod';

import { copy } from '@/domain/copy';
import { mergeIntoExisting, sourcesEqual } from '@/domain/merge';
import { nameKey } from '@/domain/normalize';
import { err, ok } from '@/domain/types';
import type {
  ID,
  ItemSource,
  LibraryItem,
  ListItem,
  Result,
  Section,
  ShoppingList,
  Subsection,
} from '@/domain/types';
import { MAX_NAME_LENGTH, MAX_NOTE_LENGTH, clampQuantity, truncate } from '@/domain/validation';

// The backup file format and its validation (PLAN §10.1). Pure (no Dexie, no `@/db`), so
// `src/sharing/decode.ts` can use it. Reading and writing the database is in `src/db/backup.ts`.

/** The records of the five data tables, with their ids (P16: no `meta`). */
export interface BackupData {
  sections: Section[];
  subsections: Subsection[];
  items: LibraryItem[];
  lists: ShoppingList[];
  listItems: ListItem[];
}

/** A backup file, version 1 (PLAN §10.1). */
export interface Backup {
  app: 'listo';
  kind: 'backup';
  v: 1;
  exportedAt: number;
  appVersion: string;
  data: BackupData;
}

// --- Schemas: the shape only; cleaning happens after parsing. Zod strips unknown keys. ---
// Zod 4's z.number() rejects NaN and ±Infinity, so every number below is finite.

const recordShape = {
  id: z.string(),
  name: z.string(),
  order: z.number(),
  createdAt: z.number(),
  updatedAt: z.number(),
};
const sectionSchema = z.object({ ...recordShape, note: z.string().optional() });
const subsectionSchema = sectionSchema.extend({ sectionId: z.string() });
const itemSchema = sectionSchema.extend({
  sectionId: z.string(),
  subsectionId: z.string().nullable().optional(),
});
const listSchema = z.object({
  ...recordShape,
  status: z.enum(['active', 'archived']),
  archivedAt: z.number().optional(),
});
const sourceSchema = z.object({ sectionName: z.string(), subsectionName: z.string().optional() });
const listItemSchema = sectionSchema.extend({
  listId: z.string(),
  checked: z.boolean(),
  checkedAt: z.number().optional(),
  quantity: z.unknown().optional(),
  sources: z.array(z.unknown()).optional(),
});
const backupSchema = z.object({
  exportedAt: z.number(),
  appVersion: z.string(),
  data: z.object({
    sections: z.array(z.unknown()),
    subsections: z.array(z.unknown()),
    items: z.array(z.unknown()),
    lists: z.array(z.unknown()),
    listItems: z.array(z.unknown()),
  }),
});

type ParsedSection = z.infer<typeof sectionSchema>;
type ParsedSubsection = z.infer<typeof subsectionSchema>;
type ParsedItem = z.infer<typeof itemSchema>;
type ParsedList = z.infer<typeof listSchema>;
type ParsedListItem = z.infer<typeof listItemSchema>;

// --- One record at a time (step 3–4): a record that fails is dropped ---

const noteField = (raw: string | undefined): { note?: string } => {
  const note = truncate(raw ?? '', MAX_NOTE_LENGTH);
  return note === '' ? {} : { note };
};

/** The fields every library record shares, cleaned; null when the name is empty (PLAN §5.3). */
function cleanSection(raw: ParsedSection): Section | null {
  const name = truncate(raw.name, MAX_NAME_LENGTH);
  if (name === '') {
    return null;
  }
  return {
    id: raw.id,
    name,
    ...noteField(raw.note),
    order: raw.order,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

function cleanSubsection(raw: ParsedSubsection): Subsection | null {
  const base = cleanSection(raw);
  return base === null ? null : { ...base, sectionId: raw.sectionId };
}

function cleanItem(raw: ParsedItem): LibraryItem | null {
  const base = cleanSection(raw);
  if (base === null) {
    return null;
  }
  return { ...base, sectionId: raw.sectionId, subsectionId: raw.subsectionId ?? null };
}

/** Lists have no note; an archived list needs `archivedAt`, an active one has none. */
function cleanList(raw: ParsedList): ShoppingList | null {
  const name = truncate(raw.name, MAX_NAME_LENGTH);
  if (name === '') {
    return null;
  }
  const list: ShoppingList = {
    id: raw.id,
    name,
    status: raw.status,
    order: raw.order,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
  return raw.status === 'archived'
    ? { ...list, archivedAt: raw.archivedAt ?? raw.updatedAt }
    : list;
}

/** Valid, trimmed sources without empty section names and without repeats. */
function cleanSources(raw: readonly unknown[]): ItemSource[] {
  const sources: ItemSource[] = [];
  for (const entry of raw) {
    const parsed = sourceSchema.safeParse(entry);
    if (!parsed.success) {
      continue;
    }
    const sectionName = truncate(parsed.data.sectionName, MAX_NAME_LENGTH);
    const subsectionName = truncate(parsed.data.subsectionName ?? '', MAX_NAME_LENGTH);
    const source = subsectionName === '' ? { sectionName } : { sectionName, subsectionName };
    if (sectionName !== '' && !sources.some((present) => sourcesEqual(present, source))) {
      sources.push(source);
    }
  }
  return sources;
}

/** `nameKey` is always recomputed; `checkedAt` exists exactly when the item is ticked. */
function cleanListItem(raw: ParsedListItem): ListItem | null {
  const name = truncate(raw.name, MAX_NAME_LENGTH);
  if (name === '') {
    return null;
  }
  return {
    id: raw.id,
    listId: raw.listId,
    name,
    nameKey: nameKey(name),
    ...noteField(raw.note),
    quantity: clampQuantity(typeof raw.quantity === 'number' ? raw.quantity : Number.NaN),
    checked: raw.checked,
    ...(raw.checked ? { checkedAt: raw.checkedAt ?? raw.updatedAt } : {}),
    sources: cleanSources(raw.sources ?? []),
    order: raw.order,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

/** Parses and cleans each entry on its own; failures are dropped, and of equal ids the first is kept. */
function cleanRecords<Parsed, Clean extends { id: ID }>(
  entries: readonly unknown[],
  schema: z.ZodType<Parsed>,
  clean: (parsed: Parsed) => Clean | null,
): Clean[] {
  const records: Clean[] = [];
  const ids = new Set<ID>();
  for (const entry of entries) {
    const parsed = schema.safeParse(entry);
    const record = parsed.success ? clean(parsed.data) : null;
    if (record !== null && !ids.has(record.id)) {
      ids.add(record.id);
      records.push(record);
    }
  }
  return records;
}

// --- Parents (step 5) ---

/** Drops records whose parent is missing; an item's subsection must belong to its own section. */
function dropOrphans(data: BackupData): BackupData {
  const sectionIds = new Set(data.sections.map((section) => section.id));
  const subsections = data.subsections.filter((subsection) => sectionIds.has(subsection.sectionId));
  const sectionOfSubsection = new Map(subsections.map((sub) => [sub.id, sub.sectionId]));
  const listIds = new Set(data.lists.map((list) => list.id));
  return {
    sections: data.sections,
    subsections,
    items: data.items.filter(
      (item) =>
        sectionIds.has(item.sectionId) &&
        (item.subsectionId === null ||
          sectionOfSubsection.get(item.subsectionId) === item.sectionId),
    ),
    lists: data.lists,
    listItems: data.listItems.filter((item) => listIds.has(item.listId)),
  };
}

// --- Duplicate names (step 6) ---

/**
 * Keeps the first record for each key, in file order, and maps the id of every later one to the
 * id of the record it folds into. A null key never folds (archived lists).
 */
function foldByKey<T extends { id: ID }>(
  records: readonly T[],
  keyOf: (record: T) => string | null,
): { kept: T[]; foldedInto: Map<ID, ID> } {
  const firstByKey = new Map<string, ID>();
  const kept: T[] = [];
  const foldedInto = new Map<ID, ID>();
  for (const record of records) {
    const key = keyOf(record);
    const firstId = key === null ? undefined : firstByKey.get(key);
    if (firstId !== undefined) {
      foldedInto.set(record.id, firstId);
      continue;
    }
    if (key !== null) {
      firstByKey.set(key, record.id);
    }
    kept.push(record);
  }
  return { kept, foldedInto };
}

const keyOf = (...parts: (string | null)[]): string => JSON.stringify(parts);
const movedId = (id: ID, foldedInto: ReadonlyMap<ID, ID>): ID => foldedInto.get(id) ?? id;

/** Folds sections, then subsections per section, then items per container (PLAN §5.3 uniqueness). */
function foldLibrary(data: BackupData): Pick<BackupData, 'sections' | 'subsections' | 'items'> {
  const sections = foldByKey(data.sections, (section) => nameKey(section.name));
  const movedSubsections = data.subsections.map((subsection) => ({
    ...subsection,
    sectionId: movedId(subsection.sectionId, sections.foldedInto),
  }));
  const subsections = foldByKey(movedSubsections, (subsection) =>
    keyOf(subsection.sectionId, nameKey(subsection.name)),
  );
  const movedItems = data.items.map((item) => ({
    ...item,
    sectionId: movedId(item.sectionId, sections.foldedInto),
    subsectionId:
      item.subsectionId === null ? null : movedId(item.subsectionId, subsections.foldedInto),
  }));
  const items = foldByKey(movedItems, (item) =>
    keyOf(item.sectionId, item.subsectionId, nameKey(item.name)),
  );
  return { sections: sections.kept, subsections: subsections.kept, items: items.kept };
}

/** Folds active lists by name, then list items per list by the list merge rules (PLAN §5.3). */
function foldLists(data: BackupData): Pick<BackupData, 'lists' | 'listItems'> {
  const lists = foldByKey(data.lists, (list) =>
    list.status === 'active' ? nameKey(list.name) : null,
  );
  const firstByKey = new Map<string, ListItem>();
  for (const raw of data.listItems) {
    const item = { ...raw, listId: movedId(raw.listId, lists.foldedInto) };
    const key = keyOf(item.listId, item.nameKey);
    const first = firstByKey.get(key);
    // Passing the first's own updatedAt keeps it: folding is cleaning, not an edit.
    firstByKey.set(
      key,
      first === undefined ? item : mergeIntoExisting(first, item, first.updatedAt),
    );
  }
  return { lists: lists.kept, listItems: [...firstByKey.values()] };
}

// --- Entry point ---

function propertyOf(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

/** True for an object with `app: 'listo'` and `kind: 'backup'`, whatever its version. */
export function isBackupLike(json: unknown): boolean {
  return propertyOf(json, 'app') === 'listo' && propertyOf(json, 'kind') === 'backup';
}

/** The validated data of a parsed backup: records cleaned, orphans dropped, duplicates folded. */
function cleanData(raw: z.infer<typeof backupSchema>['data']): BackupData {
  const cleaned = dropOrphans({
    sections: cleanRecords(raw.sections, sectionSchema, cleanSection),
    subsections: cleanRecords(raw.subsections, subsectionSchema, cleanSubsection),
    items: cleanRecords(raw.items, itemSchema, cleanItem),
    lists: cleanRecords(raw.lists, listSchema, cleanList),
    listItems: cleanRecords(raw.listItems, listItemSchema, cleanListItem),
  });
  return { ...foldLibrary(cleaned), ...foldLists(cleaned) };
}

/**
 * Checks untrusted parsed JSON against backup v1 and returns it cleaned (PLAN §10.1): bad records
 * are dropped, strings cut to the PLAN §5.3 limits, orphans dropped and duplicate names folded.
 * Never throws; the error codes are `unreadable` and `newer_version`.
 */
export function validateBackup(json: unknown): Result<Backup> {
  if (!isBackupLike(json)) {
    return err('unreadable', copy.importUnreadable);
  }
  const version = propertyOf(json, 'v');
  if (typeof version === 'number' && version > 1) {
    return err('newer_version', copy.importNewerVersion);
  }
  const parsed = backupSchema.safeParse(json);
  if (version !== 1 || !parsed.success) {
    return err('unreadable', copy.importUnreadable);
  }
  return ok({
    app: 'listo',
    kind: 'backup',
    v: 1,
    exportedAt: parsed.data.exportedAt,
    appVersion: parsed.data.appVersion,
    data: cleanData(parsed.data.data),
  });
}

/** How many records a backup holds, for the import preview (PLAN §10.3). */
export function countBackup(b: Backup): {
  sections: number;
  subsections: number;
  items: number;
  lists: number;
} {
  return {
    sections: b.data.sections.length,
    subsections: b.data.subsections.length,
    items: b.data.items.length,
    lists: b.data.lists.length,
  };
}
