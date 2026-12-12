import { useRouter } from 'vue-router';

import { archiveList, createList, deleteList, duplicateList, reorderLists } from '@/db/listsRepo';
import { useToast } from '@/composables/useToast';
import { useUndo } from '@/composables/useUndo';
import { copy } from '@/domain/copy';
import type { ListSummary } from '@/domain/types';

/** What the Lists screen does to lists: create, duplicate, archive, delete and reorder (PLAN §7.4). */
export function useListActions(): {
  createNewList: () => Promise<void>;
  duplicate: (list: ListSummary) => Promise<void>;
  archive: (list: ListSummary) => Promise<void>;
  remove: (list: ListSummary) => Promise<void>;
  move: (lists: readonly ListSummary[], id: string, delta: -1 | 1) => Promise<void>;
  reorder: (orderedIds: string[]) => Promise<void>;
} {
  const router = useRouter();
  const toast = useToast();
  const undo = useUndo();

  /** Opens a new list's build mode with its name field ready to edit (LST-13 reads `editName`). */
  async function openWithNameField(id: string): Promise<void> {
    await router.push({ path: `/lists/${id}`, state: { editName: true } });
  }

  async function createNewList(): Promise<void> {
    const list = await createList();
    await openWithNameField(list.id);
  }

  async function duplicate(list: ListSummary): Promise<void> {
    const copied = await duplicateList(list.id);
    toast.show({ message: copy.duplicatedToast(list.name) });
    await openWithNameField(copied.id);
  }

  async function archive(list: ListSummary): Promise<void> {
    undo.offer(await archiveList(list.id), copy.listArchived);
  }

  async function remove(list: ListSummary): Promise<void> {
    undo.offer(await deleteList(list.id), copy.deletedToast(list.name));
  }

  async function reorder(orderedIds: string[]): Promise<void> {
    await reorderLists(orderedIds);
  }

  async function move(lists: readonly ListSummary[], id: string, delta: -1 | 1): Promise<void> {
    const ids = lists.map((list) => list.id);
    const from = ids.indexOf(id);
    const to = from + delta;
    if (from === -1 || to < 0 || to >= ids.length) {
      return;
    }
    ids.splice(from, 1);
    ids.splice(to, 0, id);
    await reorderLists(ids);
  }

  return { createNewList, duplicate, archive, remove, move, reorder };
}
