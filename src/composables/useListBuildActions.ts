import { useRouter } from 'vue-router';

import { useToast } from '@/composables/useToast';
import { useUndo } from '@/composables/useUndo';
import { archiveList, deleteList, duplicateList } from '@/db/listsRepo';
import { copy } from '@/domain/copy';
import type { ShoppingList } from '@/domain/types';

/** What the build mode menu does to the list on screen: duplicate, archive, delete (PLAN §7.5.1). */
export function useListBuildActions(): {
  duplicate: (list: ShoppingList) => Promise<void>;
  archive: (list: ShoppingList) => Promise<void>;
  remove: (list: ShoppingList) => Promise<void>;
} {
  const router = useRouter();
  const toast = useToast();
  const undo = useUndo();

  async function duplicate(list: ShoppingList): Promise<void> {
    const copied = await duplicateList(list.id);
    toast.show({ message: copy.duplicatedToast(list.name) });
    await router.push({ path: `/lists/${copied.id}`, state: { editName: true } });
  }

  // PLAN P24: leave the screen first, then write, then offer Undo.
  async function archive(list: ShoppingList): Promise<void> {
    await router.replace('/');
    undo.offer(await archiveList(list.id), copy.listArchived);
  }

  async function remove(list: ShoppingList): Promise<void> {
    await router.replace('/');
    undo.offer(await deleteList(list.id), copy.deletedToast(list.name));
  }

  return { duplicate, archive, remove };
}
