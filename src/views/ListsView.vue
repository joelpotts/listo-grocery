<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';

import AppButton from '@/components/AppButton.vue';
import BottomBar from '@/components/BottomBar.vue';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import DragList from '@/components/DragList.vue';
import EmptyState from '@/components/EmptyState.vue';
import ListCard from '@/components/lists/ListCard.vue';
import ListRow from '@/components/lists/ListRow.vue';
import type { ListMenuAction } from '@/components/lists/listMenu';
import PageHeader from '@/components/PageHeader.vue';
import ListsBanner from '@/components/settings/ListsBanner.vue';
import ShareSheet from '@/components/sharing/ShareSheet.vue';
import { useBreakpoints } from '@/composables/useBreakpoints';
import { useListActions } from '@/composables/useListActions';
import { useLiveQuery } from '@/composables/useLiveQuery';
import { useShareSheet } from '@/composables/useShareSheet';
import { getActiveLists, getArchivedLists } from '@/db/listsRepo';
import { copy } from '@/domain/copy';
import type { ListSummary } from '@/domain/types';

const { isWide } = useBreakpoints();
const actions = useListActions();
const shareSheet = useShareSheet();
const lists = useLiveQuery(getActiveLists);
const archivedLists = useLiveQuery(getArchivedLists);

const listToDelete = ref<ListSummary | null>(null);
const isDeleteOpen = ref(false);
const emptyNewListButton = useTemplateRef<InstanceType<typeof AppButton>>('emptyNewListButton');
// Where focus goes once the lists change after an archive or delete, and which list Undo may bring back.
let nextFocusId: string | null | undefined;
let removedId: string | undefined;

const hasLists = computed(() => (lists.value?.length ?? 0) > 0);
const archivedCount = computed(() => archivedLists.value?.length ?? 0);

function linkOf(id: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-item-id="${id}"] a`);
}

function focusAfterRemoval(): void {
  if (nextFocusId === undefined) {
    return;
  }
  const target = nextFocusId === null ? emptyNewListButton.value?.$el : linkOf(nextFocusId);
  (target as HTMLElement | null | undefined)?.focus();
  nextFocusId = undefined;
}

function focusRestored(current: readonly ListSummary[]): void {
  if (removedId === undefined || !current.some((list) => list.id === removedId)) {
    return;
  }
  linkOf(removedId)?.focus();
  removedId = undefined;
}

watch(lists, async (current) => {
  await nextTick();
  focusAfterRemoval();
  focusRestored(current ?? []);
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

function handleAction(list: ListSummary, action: ListMenuAction): void {
  const handlers: Record<ListMenuAction, () => void> = {
    share: () => void shareSheet.openFor({ kind: 'list', id: list.id }),
    duplicate: () => void actions.duplicate(list),
    archive: () => void removeFromScreen(list, () => actions.archive(list)),
    moveUp: () => void actions.move(lists.value ?? [], list.id, -1),
    moveDown: () => void actions.move(lists.value ?? [], list.id, 1),
    delete: () => void handleDelete(list),
  };
  handlers[action]();
}

function handleReorder(orderedIds: string[]): void {
  void actions.reorder(orderedIds);
}

function handleNewList(): void {
  void actions.createNewList();
}
</script>

<template>
  <PageHeader :title="copy.listsTitle">
    <template #actions>
      <template v-if="isWide && hasLists">
        <AppButton v-if="archivedCount > 0" variant="ghost" to="/archive">
          {{ copy.archiveLink(archivedCount) }}
        </AppButton>
        <AppButton variant="primary" @click="handleNewList">
          {{ copy.newList }}
        </AppButton>
      </template>
    </template>
  </PageHeader>

  <div v-if="lists !== undefined" class="lists-view">
    <ListsBanner />
    <template v-if="hasLists">
      <DragList
        v-if="isWide"
        class="lists-view__grid"
        layout="grid"
        :items="lists"
        :label="copy.listsTitle"
        :item-name="(list: ListSummary) => list.name"
        @reorder="handleReorder"
      >
        <template #item="{ item, handle, isFirst, isLast }">
          <ListCard
            :list="item"
            :handle="handle"
            :is-first="isFirst"
            :is-last="isLast"
            @action="handleAction(item, $event)"
          />
        </template>
      </DragList>
      <div v-else class="lists-view__card">
        <DragList
          :items="lists"
          :label="copy.listsTitle"
          :item-name="(list: ListSummary) => list.name"
          @reorder="handleReorder"
        >
          <template #item="{ item, handle, isFirst, isLast }">
            <ListRow
              :list="item"
              :handle="handle"
              :is-first="isFirst"
              :is-last="isLast"
              @action="handleAction(item, $event)"
            />
          </template>
        </DragList>
      </div>
      <AppButton
        v-if="!isWide && archivedCount > 0"
        class="lists-view__archive"
        variant="ghost"
        to="/archive"
      >
        {{ copy.archiveLink(archivedCount) }}
      </AppButton>
      <BottomBar>
        <AppButton variant="primary" size="lg" @click="handleNewList">
          {{ copy.newList }}
        </AppButton>
      </BottomBar>
    </template>
    <template v-else>
      <EmptyState :message="copy.listsEmpty">
        <template #action>
          <AppButton ref="emptyNewListButton" variant="primary" @click="handleNewList">
            {{ copy.newList }}
          </AppButton>
        </template>
      </EmptyState>
      <AppButton v-if="archivedCount > 0" class="lists-view__archive" variant="ghost" to="/archive">
        {{ copy.archiveLink(archivedCount) }}
      </AppButton>
    </template>
  </div>

  <ShareSheet v-model:open="shareSheet.isOpen.value" :target="shareSheet.target.value" />
  <ConfirmDialog
    v-model:open="isDeleteOpen"
    :title="copy.deleteListTitle"
    :message="copy.deleteListConfirm(listToDelete?.name ?? '', listToDelete?.itemCount ?? 0)"
    :confirm-label="copy.delete"
    danger
    @confirm="handleConfirmDelete"
  />
</template>

<style scoped>
.lists-view {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-12);
}

.lists-view__card {
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
}

.lists-view__card :deep(.drag-list__item + .drag-list__item) {
  border-top: var(--border-width) solid var(--color-border);
}

.lists-view :deep(.drag-list--grid) {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-16);
}

.lists-view__archive {
  align-self: flex-start;
}
</style>
