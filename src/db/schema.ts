import Dexie from 'dexie';
import type { EntityTable } from 'dexie';

import type { LibraryItem, ListItem, Section, ShoppingList, Subsection } from '@/domain/types';

/** A `meta` row: a setting or flag (PLAN §5.2, §6.4). */
export interface MetaRow {
  key: string;
  value: unknown;
}

/** The IndexedDB database, PLAN §5.2 version 1. Only files in `src/db` import this. */
export class ListoDb extends Dexie {
  sections!: EntityTable<Section, 'id'>;
  subsections!: EntityTable<Subsection, 'id'>;
  items!: EntityTable<LibraryItem, 'id'>;
  lists!: EntityTable<ShoppingList, 'id'>;
  listItems!: EntityTable<ListItem, 'id'>;
  meta!: EntityTable<MetaRow, 'key'>;

  constructor() {
    super('listo');
    this.version(1).stores({
      sections: 'id, order',
      subsections: 'id, sectionId, [sectionId+order]',
      items: 'id, sectionId, subsectionId',
      lists: 'id, status, order',
      listItems: 'id, listId, [listId+nameKey]',
      meta: 'key',
    });
  }
}

export const db = new ListoDb();

/** The tables holding user data, in delete and restore order (everything except `meta`). */
export const DATA_TABLES = ['sections', 'subsections', 'items', 'lists', 'listItems'] as const;

export type DataTableName = (typeof DATA_TABLES)[number];
