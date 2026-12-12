<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';

import ConfirmDialog from '@/components/ConfirmDialog.vue';
import EmptyState from '@/components/EmptyState.vue';
import ArchiveRow from '@/components/lists/ArchiveRow.vue';
import type { ArchiveMenuAction } from '@/components/lists/archiveMenu';
import PageHeader from '@/components/PageHeader.vue';
import { focusPageHeading } from '@/composables/focusPageHeading';
import { useArchiveActions } from '@/composables/useArchiveActions';
import { useLiveQuery } from '@/composables/useLiveQuery';
import { getArchivedLists } from '@/db/listsRepo';
import { copy } from '@/domain/copy';
import type { ListSummary } from '@/domain/types';

const actions = useArchiveActions();
const lists = useLiveQuery(getArchivedLists);

const listToDelete = ref<ListSummary | null>(null);
const isDeleteOpen = ref(false);
// Where focus goes once the list changes after a restore, delete or Undo.
let nextFocusId: string | null | undefined;
let removedId: string | undefined;

function linkOf(id: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-archive-id="${id}"] a`);
}

watch(lists, async (current) => {
  await nextTick();
  if (nextFocusId !== undefined) {
    const target = nextFocusId === null ? null : linkOf(nextFocusId);
    if (target === null) {
      void focusPageHeading();
    } else {
      target.focus();
    }
    nextFocusId = undefined;
  }
  if (removedId !== undefined && current?.some((list) => list.id === removedId)) {
    linkOf(removedId)?.focus();
    removedId = undefined;
  }
});

/** The list whose link takes focus when `id` goes away: the next one, else the previous one. */
function neighbourOf(id: string): string | null {
  const ids = (lists.value ?? []).map((list) => list.id);
  const at = ids.indexOf(id);
  return ids[at + 1] ?? ids[at - 1] ?? null;
}

async function removeFromScreen(list: ListSummary, run: () => Promise<void>): Promise<void> {
  nextFocusId = neighbourOf(list.id);
  removedId = list.id;
  await run();
}

async function handleDelete(list: ListSummary): Promise<void> {
  if (list.itemCount === 0) {
    await removeFromScreen(list, () => actions.remove(list));
    return;
  }
  // Let the menu close and give focus back to its ⋮ button first, so the dialog remembers it.
  await nextTick();
  await nextTick();
  listToDelete.value = list;
  isDeleteOpen.value = true;
}

function handleConfirmDelete(): void {
  const list = listToDelete.value;
  if (list !== null) {
    void removeFromScreen(list, () => actions.remove(list));
  }
}

function handleAction(list: ListSummary, action: ArchiveMenuAction): void {
  const handlers: Record<ArchiveMenuAction, () => void> = {
    duplicate: () => void actions.duplicate(list),
    restore: () => void removeFromScreen(list, () => actions.restore(list)),
    delete: () => void handleDelete(list),
  };
  handlers[action]();
}
</script>

<template>
  <PageHeader :title="copy.archiveTitle" back-to="/" />

  <div v-if="lists !== undefined" class="archive-view">
    <ul v-if="lists.length > 0" class="archive-view__card">
      <li
        v-for="list in lists"
        :key="list.id"
        class="archive-view__item"
        :data-archive-id="list.id"
      >
        <ArchiveRow :list="list" @action="handleAction(list, $event)" />
      </li>
    </ul>
    <EmptyState v-else :message="copy.archiveEmpty" />

    <ConfirmDialog
      v-model:open="isDeleteOpen"
      :title="copy.deleteListTitle"
      :message="copy.deleteListConfirm(listToDelete?.name ?? '', listToDelete?.itemCount ?? 0)"
      :confirm-label="copy.delete"
      danger
      @confirm="handleConfirmDelete"
    />
  </div>
</template>

<style scoped>
.archive-view {
  display: flex;
  flex: 1;
  flex-direction: column;
  width: 100%;
  max-width: var(--content-max);
  margin: 0 auto;
}

.archive-view__card {
  margin: 0;
  padding: 0;
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
  list-style: none;
}

.archive-view__item + .archive-view__item {
  border-top: var(--border-width) solid var(--color-border);
}
</style>
