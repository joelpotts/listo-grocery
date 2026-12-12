import { defineStore } from 'pinia';
import { shallowRef, watch } from 'vue';

import type { Snapshot } from '@/db/snapshots';
import { useToastStore } from '@/stores/toast';

/** The snapshot the visible undo toast would restore. */
export interface PendingUndo {
  toastId: number;
  snapshot: Snapshot;
}

/** Only the latest snapshot is kept (PLAN §7.10). Transient UI state only. */
export const useUndoStore = defineStore('undo', () => {
  const toasts = useToastStore();
  const pending = shallowRef<PendingUndo | null>(null);

  function set(entry: PendingUndo): void {
    pending.value = entry;
  }

  function clear(): void {
    pending.value = null;
  }

  // The snapshot is dropped as soon as its toast is replaced or times out.
  watch(
    () => toasts.current?.id,
    (currentId) => {
      if (pending.value !== null && pending.value.toastId !== currentId) {
        clear();
      }
    },
    { flush: 'sync' },
  );

  return { pending, set, clear };
});
