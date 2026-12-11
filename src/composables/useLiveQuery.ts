import { liveQuery } from 'dexie';
import { onScopeDispose, shallowRef, watch } from 'vue';
import type { Ref, WatchSource } from 'vue';

/**
 * Runs a Dexie live query and keeps the latest result in a ref (PLAN §6.1).
 * The ref is `initial` (or `undefined`) until the first result; a querier error keeps the last value.
 * Re-subscribes when `deps` change and unsubscribes when the scope is disposed.
 */
export function useLiveQuery<T>(
  querier: () => T | Promise<T>,
  deps: WatchSource[] | WatchSource = [],
  initial?: T,
): Readonly<Ref<T | undefined>> {
  const result = shallowRef<T | undefined>(initial) as Ref<T | undefined>;
  let unsubscribe: (() => void) | undefined;

  function subscribe(): void {
    unsubscribe?.();
    const subscription = liveQuery(querier).subscribe({
      next: (value) => {
        result.value = value;
      },
      error: (error: unknown) => {
        if (import.meta.env.DEV) {
          console.warn('useLiveQuery: the query failed', error);
        }
      },
    });
    unsubscribe = () => subscription.unsubscribe();
  }

  subscribe();
  watch(deps, subscribe);
  onScopeDispose(() => unsubscribe?.());

  return result;
}
