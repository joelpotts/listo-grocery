import { describe, expect, it } from 'vitest';

import { db } from '@/db/schema';

const expectedStores: Record<string, { primKey: string; indexes: string[] }> = {
  sections: { primKey: 'id', indexes: ['order'] },
  subsections: { primKey: 'id', indexes: ['sectionId', '[sectionId+order]'] },
  items: { primKey: 'id', indexes: ['sectionId', 'subsectionId'] },
  lists: { primKey: 'id', indexes: ['status', 'order'] },
  listItems: { primKey: 'id', indexes: ['listId', '[listId+nameKey]'] },
  meta: { primKey: 'key', indexes: [] },
};

describe('db schema', () => {
  it('is the database "listo" at version 1', () => {
    expect(db.name).toBe('listo');
    expect(db.verno).toBe(1);
  });

  it('has exactly the PLAN §5.2 tables', () => {
    expect(db.tables.map((table) => table.name).sort()).toEqual(Object.keys(expectedStores).sort());
  });

  it.each(Object.entries(expectedStores))('table %s has the PLAN §5.2 keys', (name, expected) => {
    const schema = db.table(name).schema;

    expect(schema.primKey.keyPath).toBe(expected.primKey);
    expect(schema.indexes.map((index) => index.src).sort()).toEqual([...expected.indexes].sort());
  });
});
