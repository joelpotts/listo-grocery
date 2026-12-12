import { useRouter } from 'vue-router';

import { useToast } from '@/composables/useToast';
import { useUndo } from '@/composables/useUndo';
import { deleteList, duplicateList, restoreList } from '@/db/listsRepo';
import { copy } from '@/domain/copy';
import type { ShoppingList } from '@/domain/types';

/** The id and name an archived list's actions need. */
type ArchivedListRef = Pick<ShoppingList, 'id' | 'name'>;

/** What the Archive screen and the read-only list do to an archived list (PLAN §7.7, §7.8). */
export function useArchiveActions(): {
  duplicate: (list: ArchivedListRef) => Promise<void>;
  restore: (list: ArchivedListRef) => Promise<void>;
  remove: (list: ArchivedListRef) => Promise<void>;
  removeAndLeave: (list: ArchivedListRef) => Promise<void>;
} {
  const router = useRouter();
  const toast = useToast();
  const undo = useUndo();

  // P12: the copy opens in build mode without the name field open.
  async function duplicate(list: ArchivedListRef): Promise<void> {
    const copied = await duplicateList(list.id);
    toast.show({ message: copy.duplicatedToast(list.name) });
    await router.push(`/lists/${copied.id}`);
  }

  async function restore(list: ArchivedListRef): Promise<void> {
    await restoreList(list.id);
    toast.show({ message: copy.restoredListToast(list.name) });
  }

  /** Deletes while staying on the Archive screen. */
  async function remove(list: ArchivedListRef): Promise<void> {
    undo.offer(await deleteList(list.id), copy.deletedToast(list.name));
  }

  // PLAN P24: leave the screen first, so the missing state never flashes.
  async function removeAndLeave(list: ArchivedListRef): Promise<void> {
    await router.replace('/archive');
    undo.offer(await deleteList(list.id), copy.deletedToast(list.name));
  }

  return { duplicate, restore, remove, removeAndLeave };
}
