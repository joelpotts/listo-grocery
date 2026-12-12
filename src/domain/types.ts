/** A record ID, made with `crypto.randomUUID()` (PLAN §5.1). */
export type ID = string;

/** A top-level library group, e.g. "Dinner". */
export interface Section {
  id: ID;
  name: string;
  note?: string;
  order: number;
  createdAt: number;
  updatedAt: number;
}

/** The second and last library level, e.g. "Risotto" inside "Dinner". */
export interface Subsection {
  id: ID;
  sectionId: ID;
  name: string;
  note?: string;
  order: number;
  createdAt: number;
  updatedAt: number;
}

/** A reusable item in the library, directly in a section or in a subsection. */
export interface LibraryItem {
  id: ID;
  sectionId: ID;
  subsectionId: ID | null;
  name: string;
  note?: string;
  order: number;
  createdAt: number;
  updatedAt: number;
}

/** A named shopping list, active or archived. */
export interface ShoppingList {
  id: ID;
  name: string;
  status: 'active' | 'archived';
  order: number;
  createdAt: number;
  updatedAt: number;
  archivedAt?: number;
}

/** Snapshot of the names an item was added from. */
export interface ItemSource {
  sectionName: string;
  subsectionName?: string;
}

/** An item on a shopping list. */
export interface ListItem {
  id: ID;
  listId: ID;
  name: string;
  nameKey: string;
  note?: string;
  quantity: number;
  checked: boolean;
  checkedAt?: number;
  sources: ItemSource[];
  order: number;
  createdAt: number;
  updatedAt: number;
}

/** A section's direct items (`subsectionId` null) or one subsection (PLAN §6.2). */
export interface Container {
  sectionId: ID;
  subsectionId: ID | null;
}

/** A section with the number of items in it, direct and in subsections. */
export interface SectionSummary extends Section {
  itemCount: number;
}

/** A subsection with its items by order. */
export interface SubsectionNode extends Subsection {
  items: LibraryItem[];
}

/** A section with its direct items and its subsections. */
export interface SectionTree extends Section {
  items: LibraryItem[];
  subsections: SubsectionNode[];
}

/** A list with its item and ticked-item counts. */
export interface ListSummary extends ShoppingList {
  itemCount: number;
  checkedCount: number;
}

/** What a user-facing function returns instead of throwing (PLAN §4.3). */
export type Result<T, E = AppError> = { ok: true; value: T } | { ok: false; error: E };

/** An error with the exact text to show, and the field it belongs to. */
export interface AppError {
  code: AppErrorCode;
  message: string;
  field?: string;
}

export type AppErrorCode =
  | 'required'
  | 'too_long'
  | 'duplicate'
  | 'not_found'
  | 'unreadable'
  | 'newer_version'
  | 'too_large'
  | 'invalid';

/** Wraps a value in a successful `Result`. */
export const ok = <T>(value: T): Result<T> => ({ ok: true, value });

/** Builds a failed `Result`; `field` is left out when not given. */
export const err = (code: AppErrorCode, message: string, field?: string): Result<never> => ({
  ok: false,
  error: field === undefined ? { code, message } : { code, message, field },
});

export type Theme = 'system' | 'light' | 'dark';
export type ListView = 'grouped' | 'flat';

/** What the user chose for an import (PLAN §9.6): `new` without a name clash, the others with one. */
export type ImportChoice = 'new' | 'merge' | 'replace' | 'keepBoth';
