<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';

import AppBanner from '@/components/AppBanner.vue';
import AppButton from '@/components/AppButton.vue';
import BottomBar from '@/components/BottomBar.vue';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import { ARCHIVE_MENU_ITEMS, isArchiveMenuAction } from '@/components/lists/archiveMenu';
import ListItems from '@/components/lists/ListItems.vue';
import PageHeader from '@/components/PageHeader.vue';
import RowMenu from '@/components/RowMenu.vue';
import { focusPageHeading } from '@/composables/focusPageHeading';
import { useArchiveActions } from '@/composables/useArchiveActions';
import { useBreakpoints } from '@/composables/useBreakpoints';
import { useListView } from '@/composables/useListView';
import { copy } from '@/domain/copy';
import { formatDate, formatItemCount } from '@/domain/format';
import { groupListItems } from '@/domain/grouping';
import type { ListItem, SectionSummary, ShoppingList } from '@/domain/types';

interface Props {
  list: ShoppingList;
  items: ListItem[];
  sections: SectionSummary[];
}

const { list, items, sections } = defineProps<Props>();

const { isWide } = useBreakpoints();
const { listView } = useListView();
const actions = useArchiveActions();

const isDeleteOpen = ref(false);

const groups = computed(() => groupListItems(items, sections));
const archivedOn = computed(() => formatDate(list.archivedAt ?? list.updatedAt));

// The route stays; `ListBuildView` re-renders in build mode and moves focus to its heading (PLAN §7.8).
function handleRestore(): Promise<void> {
  return actions.restore(list);
}

async function handleDeleteMenu(): Promise<void> {
  if (items.length === 0) {
    await actions.removeAndLeave(list);
    await focusPageHeading();
    return;
  }
  // Let the menu close and give focus back to its ⋮ button first, so the dialog remembers it.
  await nextTick();
  await nextTick();
  isDeleteOpen.value = true;
}

async function handleConfirmDelete(): Promise<void> {
  await actions.removeAndLeave(list);
  await focusPageHeading();
}

function handleMenu(id: string): void {
  if (!isArchiveMenuAction(id)) {
    return;
  }
  const handlers = {
    duplicate: () => actions.duplicate(list),
    restore: handleRestore,
    delete: handleDeleteMenu,
  };
  void handlers[id]();
}

function handleDuplicate(): void {
  void actions.duplicate(list);
}
</script>

<template>
  <PageHeader
    :title="list.name"
    :meta="formatItemCount(items.length)"
    back-to="/archive"
    :back-label="copy.archiveBackLabel"
  >
    <template #actions>
      <AppButton v-if="isWide" variant="primary" @click="handleDuplicate">
        {{ copy.duplicateAsNew }}
      </AppButton>
      <RowMenu
        :label="copy.moreActionsFor(list.name)"
        :items="[...ARCHIVE_MENU_ITEMS]"
        @select="handleMenu"
      />
    </template>
  </PageHeader>

  <AppBanner :message="copy.archivedBanner(archivedOn)" :dismissible="false" />

  <ListItems v-if="items.length > 0" :view="listView" :items="items" :groups="groups" readonly />
  <ul v-else class="archived-list__empty">
    <li class="archived-list__empty-text">{{ formatItemCount(0) }}</li>
  </ul>

  <BottomBar>
    <AppButton variant="primary" size="lg" @click="handleDuplicate">
      {{ copy.duplicateAsNew }}
    </AppButton>
  </BottomBar>

  <ConfirmDialog
    v-model:open="isDeleteOpen"
    :title="copy.deleteListTitle"
    :message="copy.deleteListConfirm(list.name, items.length)"
    :confirm-label="copy.delete"
    danger
    @confirm="handleConfirmDelete"
  />
</template>

<style scoped>
.archived-list__empty {
  margin: 0;
  padding: var(--space-16);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
  list-style: none;
}

.archived-list__empty-text {
  color: var(--color-text-muted);
  font: var(--type-secondary);
}
</style>
