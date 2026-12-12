import { restoreSnapshot } from '@/db/snapshots';
import type { Snapshot } from '@/db/snapshots';
import { copy } from '@/domain/copy';
import { useToastStore } from '@/stores/toast';
import { useUndoStore } from '@/stores/undo';

/** Offers to undo a delete, archive, move or import Replace with a snapshot (PLAN §7.10, D2). */
export function useUndo(): { offer: (snapshot: Snapshot, message: string) => void } {
  const toasts = useToastStore();
  const undo = useUndoStore();

  async function undoSnapshot(snapshot: Snapshot): Promise<void> {
    undo.clear();
    try {
      await restoreSnapshot(snapshot);
      toasts.show({ message: copy.restored });
    } catch (error) {
      if (import.meta.env.DEV) {
        console.warn('undo failed', error);
      }
      toasts.show({ message: copy.undoFailed });
    }
  }

  function offer(snapshot: Snapshot, message: string): void {
    const toastId = toasts.show({
      message,
      action: { label: copy.undo, run: () => undoSnapshot(snapshot) },
    });
    undo.set({ toastId, snapshot });
  }

  return { offer };
}
