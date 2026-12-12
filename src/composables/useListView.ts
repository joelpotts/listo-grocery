import { computed } from 'vue';
import type { ComputedRef } from 'vue';

import { useLiveQuery } from '@/composables/useLiveQuery';
import { getMeta, setMeta } from '@/db/metaRepo';
import type { ListView } from '@/domain/types';

const DEFAULT_LIST_VIEW: ListView = 'grouped';

/**
 * The Grouped/Flat choice, live from `meta.listView` (PLAN §7.5.1): one global setting for
 * every list, in build mode and shopping mode. Grouped until the user picks otherwise.
 */
export function useListView(): {
  listView: Readonly<ComputedRef<ListView>>;
  setListView: (view: ListView) => Promise<void>;
} {
  const stored = useLiveQuery(() => getMeta('listView'));
  const listView = computed(() => stored.value ?? DEFAULT_LIST_VIEW);

  async function setListView(view: ListView): Promise<void> {
    await setMeta('listView', view);
  }

  return { listView, setListView };
}
