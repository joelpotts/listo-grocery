import type { Ref } from 'vue';

import { useLiveQuery } from '@/composables/useLiveQuery';
import { getMeta } from '@/db/metaRepo';
import type { MetaKey, MetaValue } from '@/db/metaRepo';

/**
 * Live settings: `undefined` while loading, then an object where a key that was never set is
 * `undefined`. Callers apply `META_DEFAULTS` themselves.
 */
export function useMeta<K extends MetaKey>(
  keys: readonly K[],
): Readonly<Ref<{ [P in K]?: MetaValue<P> } | undefined>> {
  return useLiveQuery(async () => {
    const entries = await Promise.all(keys.map(async (key) => [key, await getMeta(key)] as const));
    return Object.fromEntries(entries) as { [P in K]?: MetaValue<P> };
  });
}
