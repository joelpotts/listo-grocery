import { computed, toValue } from 'vue';
import type { ComputedRef, MaybeRefOrGetter } from 'vue';

import { useLiveQuery } from '@/composables/useLiveQuery';
import { getSectionsWithCounts } from '@/db/libraryRepo';
import { getList, getListItems } from '@/db/listsRepo';
import type { ListItem, SectionSummary, ShoppingList } from '@/domain/types';

/** What build mode reads for one list (PLAN §6.1); `undefined` fields mean "still loading". */
export interface ListData {
  /** `null` when the id is unknown. */
  list: ComputedRef<ShoppingList | null | undefined>;
  items: ComputedRef<ListItem[] | undefined>;
  sections: ComputedRef<SectionSummary[] | undefined>;
}

/**
 * Live list, items and library sections for `listId`. Results that belong to a previous id are
 * hidden (reported as still loading), so switching lists never flashes the old one.
 */
export function useListData(listId: MaybeRefOrGetter<string>): ListData {
  const listResult = useLiveQuery(
    async () => {
      const id = toValue(listId);
      return { id, value: await getList(id) };
    },
    () => toValue(listId),
  );
  const itemsResult = useLiveQuery(
    async () => {
      const id = toValue(listId);
      return { id, value: await getListItems(id) };
    },
    () => toValue(listId),
  );
  const sections = useLiveQuery(getSectionsWithCounts);

  return {
    list: computed(() =>
      listResult.value?.id === toValue(listId) ? listResult.value.value : undefined,
    ),
    items: computed(() =>
      itemsResult.value?.id === toValue(listId) ? itemsResult.value.value : undefined,
    ),
    sections: computed(() => sections.value),
  };
}
