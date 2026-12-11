import { now } from '@/db/clock';
import { createItem, createSection, createSubsection } from '@/db/libraryRepo';
import { db } from '@/db/schema';
import { PATH_SEPARATOR } from '@/domain/format';
import { nameKey } from '@/domain/normalize';
import type {
  ItemSource,
  LibraryItem,
  ListItem,
  Result,
  Section,
  ShoppingList,
  Subsection,
} from '@/domain/types';

/** A string[] is a section's direct items; an object maps subsection names to items ('' = direct). */
export type LibrarySeed = Record<string, string[] | Record<string, string[]>>;

/** What `seedLibrary` created: sections by name, subsections by "Section › Subsection", items in creation order. */
export interface SeededLibrary {
  sections: Record<string, Section>;
  subsections: Record<string, Subsection>;
  items: LibraryItem[];
}

function unwrap<T>(result: Result<T>): T {
  if (!result.ok) {
    throw new Error(`seedLibrary: ${result.error.message}`);
  }
  return result.value;
}

/** Builds a library through the repo, in object order. Throws when the repo rejects a name. */
export async function seedLibrary(seed: LibrarySeed): Promise<SeededLibrary> {
  const library: SeededLibrary = { sections: {}, subsections: {}, items: [] };

  for (const [sectionName, contents] of Object.entries(seed)) {
    const section = unwrap(await createSection({ name: sectionName }));
    library.sections[sectionName] = section;
    const groups = Array.isArray(contents) ? { '': contents } : contents;

    for (const [subsectionName, itemNames] of Object.entries(groups)) {
      let subsectionId: string | null = null;
      if (subsectionName !== '') {
        const subsection = unwrap(await createSubsection(section.id, { name: subsectionName }));
        library.subsections[`${sectionName}${PATH_SEPARATOR}${subsectionName}`] = subsection;
        subsectionId = subsection.id;
      }
      for (const name of itemNames) {
        const container = { sectionId: section.id, subsectionId };
        library.items.push(unwrap(await createItem(container, { name })));
      }
    }
  }
  return library;
}

/** One list item for `seedList`; omitted fields get the repo defaults. */
export interface ListItemSeed {
  name: string;
  note?: string;
  quantity?: number;
  checked?: boolean;
  sources?: ItemSource[];
}

/**
 * Writes a list and its items straight to the database in one transaction, so tests can make
 * archived lists and ticked items. Does not call `noteFirstData`. Throws on a duplicate item name.
 */
export async function seedList(
  name: string,
  items: ListItemSeed[],
  opts: { status?: 'active' | 'archived' } = {},
): Promise<{ list: ShoppingList; items: ListItem[] }> {
  const status = opts.status ?? 'active';
  const time = now();
  return db.transaction('rw', [db.lists, db.listItems], async () => {
    const siblings = await db.lists.where('status').equals(status).toArray();
    const list: ShoppingList = {
      id: crypto.randomUUID(),
      name,
      status,
      order: siblings.reduce((max, sibling) => Math.max(max, sibling.order), -1) + 1,
      createdAt: time,
      updatedAt: time,
      ...(status === 'archived' ? { archivedAt: time } : {}),
    };
    const listItems = items.map((seed, order) => seededItem(list.id, seed, order, time));
    const keys = new Set<string>();
    for (const item of listItems) {
      if (keys.has(item.nameKey)) {
        throw new Error(`seedList: duplicate item ${item.name}`);
      }
      keys.add(item.nameKey);
    }
    await db.lists.add(list);
    await db.listItems.bulkAdd(listItems);
    return { list, items: listItems };
  });
}

function seededItem(listId: string, seed: ListItemSeed, order: number, time: number): ListItem {
  const isChecked = seed.checked ?? false;
  return {
    id: crypto.randomUUID(),
    listId,
    name: seed.name,
    nameKey: nameKey(seed.name),
    ...(seed.note === undefined ? {} : { note: seed.note }),
    quantity: seed.quantity ?? 1,
    checked: isChecked,
    ...(isChecked ? { checkedAt: time } : {}),
    sources: seed.sources ?? [],
    order,
    createdAt: time,
    updatedAt: time,
  };
}
