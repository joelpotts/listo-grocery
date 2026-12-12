<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue';
import { useRoute } from 'vue-router';

import AddItemInput from '@/components/AddItemInput.vue';
import AppButton from '@/components/AppButton.vue';
import AppIcon from '@/components/AppIcon.vue';
import BottomBar from '@/components/BottomBar.vue';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import EmptyState from '@/components/EmptyState.vue';
import ArchivedList from '@/components/lists/ArchivedList.vue';
import LibraryPicker from '@/components/lists/LibraryPicker.vue';
import ListItemEditSheet from '@/components/lists/ListItemEditSheet.vue';
import ListItems from '@/components/lists/ListItems.vue';
import { isListBuildMenuAction, LIST_BUILD_MENU_ITEMS } from '@/components/lists/listBuildMenu';
import type { ListBuildMenuAction } from '@/components/lists/listBuildMenu';
import MissingState from '@/components/MissingState.vue';
import PageHeader from '@/components/PageHeader.vue';
import RowMenu from '@/components/RowMenu.vue';
import SegmentedControl from '@/components/SegmentedControl.vue';
import ShareSheet from '@/components/sharing/ShareSheet.vue';
import { focusPageHeading } from '@/composables/focusPageHeading';
import { useBreakpoints } from '@/composables/useBreakpoints';
import { useListBuildActions } from '@/composables/useListBuildActions';
import { useListData } from '@/composables/useListData';
import { useListView } from '@/composables/useListView';
import { useMediaQuery } from '@/composables/useMediaQuery';
import { useMergeToast } from '@/composables/useMergeToast';
import { useShareSheet } from '@/composables/useShareSheet';
import { useUndo } from '@/composables/useUndo';
import { addAdHocItem, changeQuantity, renameList, reorderListItems } from '@/db/listsRepo';
import type { Snapshot } from '@/db/snapshots';
import { copy } from '@/domain/copy';
import { groupListItems } from '@/domain/grouping';
import type { ListItem, ListView } from '@/domain/types';
import { usePickerStore } from '@/stores/picker';

/** Below this width the Add from library button shows its label only (PLAN §8.6 #2). */
const LABEL_ONLY_BELOW_PX = 390;

const route = useRoute();
const { isWide } = useBreakpoints();
const listId = computed(() => String(route.params.id));
const { list, items, sections } = useListData(listId);
const { listView, setListView } = useListView();
const actions = useListBuildActions();
const { showMergeToast } = useMergeToast();
const undo = useUndo();
const picker = usePickerStore();
const shareSheet = useShareSheet();
const showsButtonIcon = useMediaQuery(`(min-width: ${LABEL_ONLY_BELOW_PX}px)`);

const isEditingName = ref(false);
const nameError = ref<string | undefined>(undefined);
const quickAddError = ref<string | undefined>(undefined);
const isDeleteOpen = ref(false);
const isSheetOpen = ref(false);
const sheetItemId = ref<string | undefined>(undefined);
const quickAdd = useTemplateRef<InstanceType<typeof AddItemInput>>('quickAdd');
const libraryButton = useTemplateRef<InstanceType<typeof AppButton>>('libraryButton');
const libraryPicker = useTemplateRef<InstanceType<typeof LibraryPicker>>('libraryPicker');
// Where focus goes once the items change after a delete or an Undo (PLAN §8.5).
let focusAfterRemovalId: string | null | undefined;
let removedItemId: string | undefined;

const activeList = computed(() => (list.value?.status === 'active' ? list.value : null));
const listItems = computed(() => items.value ?? []);
const checkedCount = computed(() => listItems.value.filter((item) => item.checked).length);
const groups = computed(() => groupListItems(listItems.value, sections.value ?? []));
const sheetItem = computed(
  () => listItems.value.find((item) => item.id === sheetItemId.value) ?? null,
);
/** The items in the order they appear on screen. */
const visualItems = computed(() =>
  listView.value === 'grouped' ? groups.value.flatMap((group) => group.items) : listItems.value,
);
const viewOptions: { value: ListView; label: string }[] = [
  { value: 'grouped', label: copy.viewGrouped },
  { value: 'flat', label: copy.viewFlat },
];
const viewModel = computed<ListView>({
  get: () => listView.value,
  set: (view) => void setListView(view),
});

function hasEditNameFlag(): boolean {
  const state: unknown = history.state;
  return (
    typeof state === 'object' && state !== null && 'editName' in state && state.editName === true
  );
}

// New list and Duplicate arrive with the name field open; clear the flag so a reload doesn't reopen it.
watch(
  () => activeList.value?.id,
  (id) => {
    isEditingName.value = false;
    if (id !== undefined && hasEditNameFlag()) {
      isEditingName.value = true;
      history.replaceState({ ...(history.state as object), editName: false }, '');
    }
  },
  { immediate: true },
);

// Restoring an archived list turns this page into build mode; focus follows to the new heading.
watch(
  () => list.value?.status,
  (status, previous) => {
    if (previous === 'archived' && status === 'active') {
      void focusPageHeading();
    }
  },
);

watch(isEditingName, (isEditing) => {
  if (!isEditing) {
    nameError.value = undefined;
  }
});

// PLAN §7.5.5: a route change closes the sheet; widening turns an open sheet into the column.
watch(
  () => route.fullPath,
  () => {
    picker.isSheetOpen = false;
  },
);

watch(isWide, (isNowWide) => {
  if (isNowWide && picker.isSheetOpen) {
    picker.isSheetOpen = false;
    picker.isColumnOpen = true;
  }
});

onBeforeUnmount(() => {
  picker.isSheetOpen = false;
});

async function focusLibrarySearch(): Promise<void> {
  await nextTick();
  libraryPicker.value?.focusSearch();
}

/** The header button: opens the sheet, or shows and hides the column (pressed while open). */
function handleLibraryButton(): void {
  if (!isWide.value) {
    picker.open();
    return;
  }
  picker.toggle();
  if (picker.isColumnOpen) {
    void focusLibrarySearch();
  }
}

/** The empty state's button: opens the picker, or moves to the search box of the open column. */
function handleEmptyStateButton(): void {
  picker.open();
  if (isWide.value) {
    void focusLibrarySearch();
  }
}

async function handleColumnDismiss(): Promise<void> {
  picker.close();
  await nextTick();
  (libraryButton.value?.$el as HTMLElement | undefined)?.focus();
}

function rowButton(id: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-list-item-button="${id}"]`);
}

watch(items, async (current) => {
  await nextTick();
  if (focusAfterRemovalId !== undefined) {
    const target = focusAfterRemovalId === null ? null : rowButton(focusAfterRemovalId);
    (target ?? quickAdd.value)?.focus();
    focusAfterRemovalId = undefined;
  }
  if (removedItemId !== undefined && current?.some((item) => item.id === removedItemId)) {
    rowButton(removedItemId)?.focus();
    removedItemId = undefined;
  }
});

async function handleRename(name: string): Promise<void> {
  const result = await renameList(listId.value, name);
  if (result.ok) {
    nameError.value = undefined;
    isEditingName.value = false;
  } else {
    nameError.value = result.error.message;
  }
}

async function handleQuickAdd(name: string): Promise<void> {
  const result = await addAdHocItem(listId.value, name);
  if (!result.ok) {
    quickAddError.value = result.error.message;
    return;
  }
  // Adding is async: keep anything typed since Enter.
  quickAdd.value?.clear(name);
  if (result.value.kind === 'merged') {
    showMergeToast(result.value);
  }
}

/** Runs after the menu has closed and given focus back to its ⋮ button, so the next focus sticks. */
function afterMenuCloses(run: () => void): void {
  void nextTick(() => nextTick(run));
}

function handleDeleteMenu(): void {
  const current = activeList.value;
  if (current === null) {
    return;
  }
  if (listItems.value.length === 0) {
    void actions.remove(current);
    return;
  }
  afterMenuCloses(() => (isDeleteOpen.value = true));
}

function handleShareButton(): void {
  if (activeList.value !== null) {
    void shareSheet.openFor({ kind: 'list', id: activeList.value.id });
  }
}

function handleMenu(id: string): void {
  const current = activeList.value;
  if (current === null || !isListBuildMenuAction(id)) {
    return;
  }
  const handlers: Record<ListBuildMenuAction, () => void> = {
    rename: () => afterMenuCloses(() => (isEditingName.value = true)),
    duplicate: () => void actions.duplicate(current),
    share: () => void shareSheet.openFor({ kind: 'list', id: current.id }),
    archive: () => void actions.archive(current),
    delete: handleDeleteMenu,
  };
  handlers[id]();
}

function handleConfirmDelete(): void {
  if (activeList.value !== null) {
    void actions.remove(activeList.value);
  }
}

function handleEdit(item: ListItem): void {
  sheetItemId.value = item.id;
  isSheetOpen.value = true;
}

function handleItemDeleted(snapshot: Snapshot, name: string): void {
  const order = visualItems.value;
  const at = order.findIndex((item) => item.id === sheetItemId.value);
  focusAfterRemovalId = order[at + 1]?.id ?? order[at - 1]?.id ?? null;
  removedItemId = sheetItemId.value;
  undo.offer(snapshot, copy.removedToast(name));
}

async function handleChangeQuantity(item: ListItem, delta: 1 | -1): Promise<void> {
  await changeQuantity(item.id, delta);
}

async function handleReorder(orderedIds: string[]): Promise<void> {
  await reorderListItems(listId.value, orderedIds);
}
</script>

<template>
  <div class="list-build">
    <div class="list-build__list" data-toast-anchor>
      <MissingState
        v-if="list === null"
        :message="copy.listMissing"
        :action-label="copy.goToLists"
        to="/"
      />
      <template v-else-if="list !== undefined && list.status === 'archived'">
        <ArchivedList
          v-if="items !== undefined && sections !== undefined"
          :list="list"
          :items="items"
          :sections="sections"
        />
        <PageHeader
          v-else
          :title="list.name"
          back-to="/archive"
          :back-label="copy.archiveBackLabel"
        />
      </template>
      <template v-else-if="activeList !== null && items !== undefined && sections !== undefined">
        <PageHeader
          v-model:editing="isEditingName"
          :title="activeList.name"
          :meta="copy.listMeta(items.length, checkedCount)"
          back-to="/"
          :back-label="copy.navLists"
          editable
          :edit-label="copy.listNameLabel"
          :edit-error="nameError"
          @rename="handleRename"
        >
          <template #actions>
            <AppButton
              v-if="isWide"
              variant="primary"
              :to="`/lists/${activeList.id}/shop`"
              :disabled="items.length === 0"
            >
              <template #icon><AppIcon name="start-shopping" /></template>
              {{ copy.startShopping }}
            </AppButton>
            <AppButton v-if="isWide" @click="handleShareButton">
              <template #icon><AppIcon name="share" /></template>
              {{ copy.menuShare }}
            </AppButton>
            <RowMenu
              :label="copy.moreActionsFor(activeList.name)"
              :items="[...LIST_BUILD_MENU_ITEMS]"
              @select="handleMenu"
            />
          </template>
        </PageHeader>

        <div class="list-build__add-row">
          <div class="list-build__quick-add">
            <AddItemInput
              ref="quickAdd"
              :label="copy.quickAddLabel"
              :placeholder="copy.quickAddPlaceholder"
              :error="quickAddError"
              @input="quickAddError = undefined"
              @submit="handleQuickAdd"
            />
          </div>
          <AppButton
            ref="libraryButton"
            :pressed="isWide ? picker.isColumnOpen : undefined"
            @click="handleLibraryButton"
          >
            <template v-if="showsButtonIcon" #icon><AppIcon name="library" /></template>
            {{ copy.addFromLibrary }}
          </AppButton>
        </div>

        <template v-if="items.length > 0">
          <SegmentedControl
            v-model="viewModel"
            :options="viewOptions"
            :label="copy.listViewLabel"
          />
          <ListItems
            :view="listView"
            :items="items"
            :groups="groups"
            @edit="handleEdit"
            @change-quantity="handleChangeQuantity"
            @reorder="handleReorder"
          />
        </template>
        <EmptyState v-else :message="copy.listBuildEmpty">
          <template #action>
            <AppButton variant="primary" @click="handleEmptyStateButton">
              {{ copy.addFromLibrary }}
            </AppButton>
          </template>
        </EmptyState>

        <BottomBar>
          <AppButton
            variant="primary"
            size="lg"
            :to="`/lists/${activeList.id}/shop`"
            :disabled="items.length === 0"
          >
            <template #icon><AppIcon name="start-shopping" /></template>
            {{ copy.startShopping }}
          </AppButton>
        </BottomBar>

        <ShareSheet v-model:open="shareSheet.isOpen.value" :target="shareSheet.target.value" />
        <ListItemEditSheet
          v-model:open="isSheetOpen"
          :item="sheetItem"
          @deleted="handleItemDeleted"
        />
        <ConfirmDialog
          v-model:open="isDeleteOpen"
          :title="copy.deleteListTitle"
          :message="copy.deleteListConfirm(activeList.name, items.length)"
          :confirm-label="copy.delete"
          danger
          @confirm="handleConfirmDelete"
        />
      </template>
    </div>
    <LibraryPicker
      v-if="activeList !== null"
      ref="libraryPicker"
      :list-id="activeList.id"
      @dismiss="handleColumnDismiss"
    />
  </div>
</template>

<style scoped>
.list-build {
  display: flex;
  flex: 1;
  flex-direction: column;
  width: 100%;
  max-width: var(--content-max);
  margin: 0 auto;
}

.list-build__list {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-12);
  min-width: 0;
}

.list-build__add-row {
  display: flex;
  align-items: flex-start;
  gap: var(--space-8);
}

.list-build__quick-add {
  flex: 1;
  min-width: 0;
}

/* PLAN §8.1, D12: from 1024 px the list column (720 px) stays at the left with the library column (400 px) beside it. */
@media (min-width: 64rem) {
  .list-build {
    flex-direction: row;
    gap: var(--space-24);
    align-items: flex-start;
    max-width: none;
    margin: 0;
  }

  .list-build__list {
    flex: 0 1 var(--content-max);
    align-self: stretch;
  }

  .list-build :deep(.library-picker) {
    flex: 0 0 var(--library-column);
  }
}
</style>
