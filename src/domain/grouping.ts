import { copy } from '@/domain/copy';
import { nameKey } from '@/domain/normalize';
import type { ListItem, Section } from '@/domain/types';

/** One heading of the Grouped view and its items by `order` (PLAN §7.5.4). */
export interface ItemGroup {
  key: string;
  title: string;
  items: ListItem[];
}

/** Items split by the `nameKey` of their first source's section; ad-hoc items apart. */
interface Buckets {
  bySectionKey: Map<string, ListItem[]>;
  adHoc: ListItem[];
}

const byOrder = (a: { order: number }, b: { order: number }): number => a.order - b.order;

const compareTitles = (a: ItemGroup, b: ItemGroup): number =>
  a.title.localeCompare(b.title, 'en', { sensitivity: 'base', numeric: true });

/** Sorts the items by order and puts each under its first source's section (PLAN §7.5.4). */
function bucketItems(items: readonly ListItem[]): Buckets {
  const buckets: Buckets = { bySectionKey: new Map(), adHoc: [] };
  for (const item of [...items].sort(byOrder)) {
    const first = item.sources[0];
    if (first === undefined) {
      buckets.adHoc.push(item);
      continue;
    }
    const key = nameKey(first.sectionName);
    const bucket = buckets.bySectionKey.get(key) ?? [];
    bucket.push(item);
    buckets.bySectionKey.set(key, bucket);
  }
  return buckets;
}

/** Groups whose section is in the library, in library order, titled with its current name. */
function matchedGroups(
  bySectionKey: ReadonlyMap<string, ListItem[]>,
  sectionsInOrder: readonly Pick<Section, 'name'>[],
): ItemGroup[] {
  return sectionsInOrder.flatMap((section) => {
    const key = nameKey(section.name);
    const items = bySectionKey.get(key);
    return items === undefined ? [] : [{ key: `section:${key}`, title: section.name, items }];
  });
}

/** D3: groups whose section is no longer in the library, A–Z by their saved name. */
function orphanGroups(
  bySectionKey: ReadonlyMap<string, ListItem[]>,
  libraryKeys: ReadonlySet<string>,
): ItemGroup[] {
  const groups: ItemGroup[] = [];
  for (const [key, items] of bySectionKey) {
    if (!libraryKeys.has(key)) {
      // The saved name of the group's first item (by order) is the heading.
      const title = items[0]?.sources[0]?.sectionName ?? key;
      groups.push({ key: `orphan:${key}`, title, items });
    }
  }
  return groups.sort(compareTitles);
}

/**
 * Groups list items for the Grouped view (PLAN §7.5.4, D3, D11): current library sections in
 * library order, then orphan groups A–Z, then "Other" with the ad-hoc items. Items keep the
 * list's own order; empty groups are left out.
 */
export function groupListItems(
  items: ListItem[],
  sectionsInOrder: Pick<Section, 'name'>[],
): ItemGroup[] {
  const { bySectionKey, adHoc } = bucketItems(items);
  const libraryKeys = new Set(sectionsInOrder.map((section) => nameKey(section.name)));
  const groups = [
    ...matchedGroups(bySectionKey, sectionsInOrder),
    ...orphanGroups(bySectionKey, libraryKeys),
  ];
  if (adHoc.length > 0) {
    groups.push({ key: 'other', title: copy.otherGroup, items: adHoc });
  }
  return groups;
}
