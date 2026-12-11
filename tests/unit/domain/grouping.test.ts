import { describe, expect, it } from 'vitest';

import { copy } from '@/domain/copy';
import { groupListItems } from '@/domain/grouping';
import type { ItemGroup } from '@/domain/grouping';
import { nameKey } from '@/domain/normalize';
import type { ItemSource, ListItem } from '@/domain/types';

const LIBRARY = [{ name: 'Breakfast' }, { name: 'Dinner' }];
const RISOTTO: ItemSource = { sectionName: 'Dinner', subsectionName: 'Risotto' };

let nextOrder = 0;

function item(name: string, sources: ItemSource[], order = nextOrder++): ListItem {
  return {
    id: `id-${name}`,
    listId: 'list-1',
    name,
    nameKey: nameKey(name),
    quantity: 1,
    checked: false,
    sources,
    order,
    createdAt: 0,
    updatedAt: 0,
  };
}

function summary(groups: ItemGroup[]): Array<[string, string, string[]]> {
  return groups.map((group) => [group.key, group.title, group.items.map((i) => i.name)]);
}

describe('groupListItems', () => {
  it('orders library groups, then orphans A–Z, then Other', () => {
    const items = [
      item('Oats', [{ sectionName: 'Breakfast' }], 0),
      item('Rice', [RISOTTO], 1),
      item('Parmesan', [RISOTTO, { sectionName: 'Breakfast' }], 2),
      item('Lemons', [{ sectionName: 'Fruit/Veg' }], 3),
      item('Bread', [{ sectionName: 'Bakery' }], 4),
      item('Batteries', [], 5),
      item('Basil', [{ sectionName: 'dinner' }], 6),
    ];

    expect(summary(groupListItems(items, LIBRARY))).toEqual([
      ['section:breakfast', 'Breakfast', ['Oats']],
      ['section:dinner', 'Dinner', ['Rice', 'Parmesan', 'Basil']],
      ['orphan:bakery', 'Bakery', ['Bread']],
      ['orphan:fruit/veg', 'Fruit/Veg', ['Lemons']],
      ['other', 'Other', ['Batteries']],
    ]);
  });

  it('uses the library section’s current name as the title', () => {
    const groups = groupListItems([item('Rice', [{ sectionName: 'DINNER' }])], LIBRARY);

    expect(groups[0]?.title).toBe('Dinner');
  });

  it('titles an orphan group with the saved name of its first item by order', () => {
    const items = [
      item('Bread', [{ sectionName: 'bakery' }], 5),
      item('Rolls', [{ sectionName: 'Bakery' }], 1),
    ];

    expect(summary(groupListItems(items, LIBRARY))).toEqual([
      ['orphan:bakery', 'Bakery', ['Rolls', 'Bread']],
    ]);
  });

  it('sorts orphan groups ignoring case and with numbers in order', () => {
    const items = [
      item('A', [{ sectionName: 'zest' }], 0),
      item('B', [{ sectionName: 'Aisle 10' }], 1),
      item('C', [{ sectionName: 'Aisle 9' }], 2),
      item('D', [{ sectionName: 'bakery' }], 3),
    ];

    expect(groupListItems(items, LIBRARY).map((group) => group.title)).toEqual([
      'Aisle 9',
      'Aisle 10',
      'bakery',
      'zest',
    ]);
  });

  it('follows the list order inside a group after a Flat-view reorder (D11)', () => {
    const items = [
      item('Rice', [RISOTTO], 2),
      item('Parmesan', [RISOTTO], 0),
      item('Basil', [RISOTTO], 1),
    ];

    const groups = groupListItems(items, LIBRARY);

    expect(groups[0]?.items.map((i) => i.name)).toEqual(['Parmesan', 'Basil', 'Rice']);
  });

  it('leaves out empty groups', () => {
    const groups = groupListItems([item('Rice', [RISOTTO])], LIBRARY);

    expect(groups.map((group) => group.key)).toEqual(['section:dinner']);
  });

  it('returns no groups for no items', () => {
    expect(groupListItems([], LIBRARY)).toEqual([]);
  });

  it('returns Other on its own when every item is ad hoc', () => {
    const groups = groupListItems([item('Batteries', []), item('Milk', [])], LIBRARY);

    expect(summary(groups)).toEqual([['other', copy.otherGroup, ['Batteries', 'Milk']]]);
    expect(copy.otherGroup).toBe('Other');
  });

  it('puts every item in an orphan group when the library is empty', () => {
    const groups = groupListItems([item('Rice', [RISOTTO]), item('Batteries', [])], []);

    expect(summary(groups)).toEqual([
      ['orphan:dinner', 'Dinner', ['Rice']],
      ['other', 'Other', ['Batteries']],
    ]);
  });

  it('does not change the items array', () => {
    const items = [item('Rice', [RISOTTO], 1), item('Basil', [RISOTTO], 0)];
    const before = structuredClone(items);

    groupListItems(items, LIBRARY);

    expect(items).toEqual(before);
  });
});
