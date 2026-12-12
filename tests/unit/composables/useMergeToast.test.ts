import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';

import { useMergeToast } from '@/composables/useMergeToast';
import { addAdHocItem, getListItems } from '@/db/listsRepo';
import { copy } from '@/domain/copy';
import { TOAST_ACTION_MS, useToastStore } from '@/stores/toast';
import { seedList } from '../helpers/builders';
import { resetDb } from '../helpers/db';

beforeEach(async () => {
  await resetDb();
  setActivePinia(createPinia());
});

async function mergeInto(quantity: number, existingSourceLabel?: string) {
  const { list } = await seedList('Weekly', [{ name: 'Parmesan', quantity }]);
  const result = await addAdHocItem(list.id, 'parmesan');
  if (!result.ok || result.value.kind !== 'merged') {
    throw new Error('expected a merge');
  }
  const item = result.value.item;
  useMergeToast().showMergeToast(
    existingSourceLabel === undefined ? { item } : { item, existingSourceLabel },
  );
  return { list, item };
}

describe('useMergeToast', () => {
  it('names the existing item as saved, not as typed', async () => {
    await mergeInto(1);

    expect(useToastStore().current?.message).toBe('Parmesan is already on the list');
  });

  it('adds "(from Risotto)" only when the existing item has a source', async () => {
    await mergeInto(1, 'Risotto');

    expect(useToastStore().current?.message).toBe('Parmesan is already on the list (from Risotto)');
  });

  it('raises the quantity from 98 to 99 with +1', async () => {
    const { list } = await mergeInto(98);
    const action = useToastStore().current?.action;

    expect(action).toMatchObject({ label: copy.plusOne, disabled: false });
    await action?.run();

    expect((await getListItems(list.id))[0]?.quantity).toBe(99);
  });

  it('disables +1 at quantity 99', async () => {
    await mergeInto(99);

    expect(useToastStore().current?.action?.disabled).toBe(true);
  });

  it('lasts 5 seconds, the length of a toast with an action', () => {
    useMergeToast().showMergeToast({
      item: {
        id: 'item-1',
        listId: 'list-1',
        name: 'Milk',
        nameKey: 'milk',
        quantity: 1,
        checked: false,
        sources: [],
        order: 0,
        createdAt: 1,
        updatedAt: 1,
      },
    });

    expect(useToastStore().current?.durationMs).toBe(5000);
    expect(TOAST_ACTION_MS).toBe(5000);
  });
});
