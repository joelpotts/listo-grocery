<script setup lang="ts">
import { computed, nextTick, onMounted, onScopeDispose, ref, watch } from 'vue';

import ConfirmDialog from '@/components/ConfirmDialog.vue';
import DragList from '@/components/DragList.vue';
import EmptyState from '@/components/EmptyState.vue';
import ContainerItems from '@/components/library/ContainerItems.vue';
import ItemEditSheet from '@/components/library/ItemEditSheet.vue';
import type { ContainerOption } from '@/components/library/ItemEditSheet.vue';
import SubsectionFormSheet from '@/components/library/SubsectionFormSheet.vue';
import SubsectionRow from '@/components/library/SubsectionRow.vue';
import ShareSheet from '@/components/sharing/ShareSheet.vue';
import { useShareSheet } from '@/composables/useShareSheet';
import { useUndo } from '@/composables/useUndo';
import { deleteSubsection, reorderSubsections, sortItemsAZ } from '@/db/libraryRepo';
import type { Snapshot } from '@/db/snapshots';
import { copy } from '@/domain/copy';
import { sourcePath } from '@/domain/format';
import type {
  Container,
  ID,
  LibraryItem,
  SectionTree,
  Subsection,
  SubsectionNode,
} from '@/domain/types';

interface Props {
  tree: SectionTree;
  /** Every section with its subsections: the Move to… options. `undefined` while loading. */
  libraryTree: readonly SectionTree[] | undefined;
}

/** What to focus once the live query shows the result of a change (PLAN §8.5). */
interface FocusPlan {
  isReady: (tree: SectionTree) => boolean;
  run: () => void;
}

const HIGHLIGHT_MS = 1000;

const { tree, libraryTree } = defineProps<Props>();

const undo = useUndo();
const shareSheet = useShareSheet();

const expandedIds = ref<ReadonlySet<ID>>(new Set());
const tintedId = ref<ID | undefined>(undefined);
const editedItem = ref<LibraryItem | null>(null);
const isItemSheetOpen = ref(false);
const editedSubsection = ref<Pick<Subsection, 'id' | 'name' | 'note'> | undefined>(undefined);
const isSubsectionSheetOpen = ref(false);
const pendingDelete = ref<{ subsection: SubsectionNode; neighbourId: ID | undefined } | null>(null);
let focusPlan: FocusPlan | null = null;
let tintTimer: ReturnType<typeof setTimeout> | undefined;

const isEmpty = computed(() => tree.items.length === 0 && tree.subsections.length === 0);
const isDeleteOpen = computed(() => pendingDelete.value !== null);
// Kept after the dialog closes, so its text doesn't change while it fades out.
const deleteMessage = ref('');

const containerOptions = computed<ContainerOption[]>(() =>
  (libraryTree ?? []).flatMap((section) => [
    {
      container: { sectionId: section.id, subsectionId: null },
      label: section.name,
      name: section.name,
    },
    ...section.subsections.map((subsection) => ({
      container: { sectionId: section.id, subsectionId: subsection.id },
      label: sourcePath({ sectionName: section.name, subsectionName: subsection.name }),
      name: subsection.name,
    })),
  ]),
);

function isExpanded(id: ID): boolean {
  return expandedIds.value.has(id);
}

function setExpanded(id: ID, isOpen: boolean): void {
  const next = new Set(expandedIds.value);
  if (isOpen) {
    next.add(id);
  } else {
    next.delete(id);
  }
  expandedIds.value = next;
}

function showTint(id: ID): void {
  clearTimeout(tintTimer);
  tintedId.value = id;
  tintTimer = setTimeout(() => {
    tintedId.value = undefined;
  }, HIGHLIGHT_MS);
}

function focusElement(selector: string): void {
  document.querySelector<HTMLElement>(selector)?.focus();
}

function focusContainerInput(containerId: ID): void {
  focusElement(`[data-container="${containerId}"] input`);
}

function focusItem(id: ID): void {
  focusElement(`[data-item-id="${id}"] .library-item-row__edit`);
}

function focusSubsectionToggle(id: ID): void {
  focusElement(`[data-item-id="${id}"] .collapsible-row__toggle`);
}

function hasItem(current: SectionTree, id: ID): boolean {
  return (
    current.items.some((item) => item.id === id) ||
    current.subsections.some((subsection) => subsection.items.some((item) => item.id === id))
  );
}

/** Runs the plan once the tree is ready for it; after the sheet's own focus restore (macrotask). */
function tryFocusPlan(): void {
  const plan = focusPlan;
  if (plan === null || !plan.isReady(tree)) {
    return;
  }
  focusPlan = null;
  setTimeout(plan.run, 0);
}

function planFocus(plan: FocusPlan): void {
  focusPlan = plan;
  tryFocusPlan();
}

// --- Items ---

function handleAdded(item: LibraryItem): void {
  showTint(item.id);
}

function openItemSheet(item: LibraryItem): void {
  editedItem.value = item;
  isItemSheetOpen.value = true;
}

function neighbourItemId(item: LibraryItem): ID | undefined {
  const siblings =
    item.subsectionId === null
      ? tree.items
      : (tree.subsections.find((subsection) => subsection.id === item.subsectionId)?.items ?? []);
  const index = siblings.findIndex((sibling) => sibling.id === item.id);
  return (siblings[index + 1] ?? siblings[index - 1])?.id;
}

function planFocusAfterRemoval(item: LibraryItem): void {
  const neighbourId = neighbourItemId(item);
  planFocus({
    isReady: (current) => !hasItem(current, item.id),
    run: () =>
      neighbourId === undefined
        ? focusContainerInput(item.subsectionId ?? item.sectionId)
        : focusItem(neighbourId),
  });
}

function handleItemDeleted(snapshot: Snapshot): void {
  const item = editedItem.value;
  if (item === null) {
    return;
  }
  planFocusAfterRemoval(item);
  undo.offer(snapshot, copy.deletedToast(item.name));
}

function isInContainer(current: SectionTree, id: ID, target: Container): boolean {
  const items =
    target.subsectionId === null
      ? current.items
      : (current.subsections.find((subsection) => subsection.id === target.subsectionId)?.items ??
        []);
  return items.some((item) => item.id === id);
}

function handleItemMoved(
  snapshot: Snapshot,
  target: Container,
  targetName: string,
  itemName: string,
): void {
  const item = editedItem.value;
  if (item === null) {
    return;
  }
  undo.offer(snapshot, copy.movedToast(itemName, targetName));
  if (target.sectionId !== tree.id) {
    planFocusAfterRemoval(item);
    return;
  }
  if (target.subsectionId !== null) {
    setExpanded(target.subsectionId, true);
  }
  showTint(item.id);
  planFocus({
    isReady: (current) => isInContainer(current, item.id, target),
    run: () => focusItem(item.id),
  });
}

// --- Subsections ---

function openNewSubsectionSheet(): void {
  editedSubsection.value = undefined;
  isSubsectionSheetOpen.value = true;
}

function openEditSubsectionSheet(subsection: SubsectionNode): void {
  editedSubsection.value = { id: subsection.id, name: subsection.name, note: subsection.note };
  isSubsectionSheetOpen.value = true;
}

/** After creating: expand the new subsection and focus its add input (PLAN §7.3). */
function handleSubsectionSaved(subsection: Subsection, isCreated: boolean): void {
  if (!isCreated) {
    return;
  }
  setExpanded(subsection.id, true);
  planFocus({
    isReady: (current) => current.subsections.some((candidate) => candidate.id === subsection.id),
    run: () => focusContainerInput(subsection.id),
  });
}

function handleSubsectionReorder(orderedIds: string[]): void {
  void reorderSubsections(tree.id, orderedIds);
}

function handleSortSubsection(subsection: SubsectionNode): void {
  void sortItemsAZ({ sectionId: tree.id, subsectionId: subsection.id });
}

function neighbourSubsectionId(index: number): ID | undefined {
  return (tree.subsections[index + 1] ?? tree.subsections[index - 1])?.id;
}

async function deleteSubsectionNow(
  subsection: SubsectionNode,
  neighbourId: ID | undefined,
): Promise<void> {
  planFocus({
    isReady: (current) => !current.subsections.some((candidate) => candidate.id === subsection.id),
    run: () => {
      if (neighbourId === undefined) {
        focusContainerInput(tree.id);
      } else {
        focusSubsectionToggle(neighbourId);
      }
      // After Undo, the restored subsection's toggle gets the focus.
      planFocus({
        isReady: (current) =>
          current.subsections.some((candidate) => candidate.id === subsection.id),
        run: () => focusSubsectionToggle(subsection.id),
      });
    },
  });
  undo.offer(await deleteSubsection(subsection.id), copy.deletedToast(subsection.name));
}

async function handleDeleteSubsection(subsection: SubsectionNode, index: number): Promise<void> {
  const neighbourId = neighbourSubsectionId(index);
  if (subsection.items.length === 0) {
    void deleteSubsectionNow(subsection, neighbourId);
    return;
  }
  // RowMenu returns focus to its ⋮ button on the next tick; open the dialog after that.
  await nextTick();
  await nextTick();
  deleteMessage.value = copy.deleteSubsectionConfirm(subsection.name, subsection.items.length);
  pendingDelete.value = { subsection, neighbourId };
}

function handleDeleteConfirmed(): void {
  const pending = pendingDelete.value;
  pendingDelete.value = null;
  if (pending !== null) {
    void deleteSubsectionNow(pending.subsection, pending.neighbourId);
  }
}

// --- Lifecycle ---

watch(
  () => tree,
  async () => {
    await nextTick();
    tryFocusPlan();
  },
);

// PLAN §7.3: an empty section opens ready to type; this component is created per section.
onMounted(() => {
  if (isEmpty.value) {
    void nextTick(() => focusContainerInput(tree.id));
  }
});

onScopeDispose(() => clearTimeout(tintTimer));

defineExpose({ openNewSubsectionSheet });
</script>

<template>
  <div class="section-content">
    <EmptyState v-if="isEmpty" :message="copy.sectionEmpty" />
    <h2 v-else class="section-content__heading">{{ copy.itemsHeading }}</h2>
    <div class="section-content__card">
      <ContainerItems
        :container="{ sectionId: tree.id, subsectionId: null }"
        :container-name="tree.name"
        :list-label="copy.itemsHeading"
        :items="tree.items"
        :tinted-id="tintedId"
        @edit="openItemSheet"
        @added="handleAdded"
      />
    </div>

    <template v-if="tree.subsections.length > 0">
      <h2 class="section-content__heading">{{ copy.subsectionsHeading }}</h2>
      <div class="section-content__subsections">
        <DragList
          class="section-content__subsection-list"
          :items="tree.subsections"
          :label="copy.subsectionsHeading"
          :item-name="(subsection: SubsectionNode) => subsection.name"
          @reorder="handleSubsectionReorder"
        >
          <template #item="{ item, index, handle, moveUp, moveDown, isFirst, isLast }">
            <SubsectionRow
              :subsection="item"
              :handle="handle"
              :is-first="isFirst"
              :is-last="isLast"
              :tinted-id="tintedId"
              :expanded="isExpanded(item.id)"
              @update:expanded="setExpanded(item.id, $event)"
              @edit="openEditSubsectionSheet(item)"
              @share="shareSheet.openFor({ kind: 'subsection', id: item.id })"
              @sort="handleSortSubsection(item)"
              @move-up="moveUp"
              @move-down="moveDown"
              @delete="handleDeleteSubsection(item, index)"
              @edit-item="openItemSheet"
              @added="handleAdded"
            />
          </template>
        </DragList>
      </div>
    </template>

    <ShareSheet v-model:open="shareSheet.isOpen.value" :target="shareSheet.target.value" />
    <SubsectionFormSheet
      v-model:open="isSubsectionSheetOpen"
      :section-id="tree.id"
      :subsection="editedSubsection"
      @saved="handleSubsectionSaved"
    />
    <ItemEditSheet
      v-if="editedItem !== null"
      v-model:open="isItemSheetOpen"
      :item="editedItem"
      :containers="containerOptions"
      @moved="handleItemMoved"
      @deleted="handleItemDeleted"
    />
    <ConfirmDialog
      :open="isDeleteOpen"
      :title="copy.deleteSubsection"
      :message="deleteMessage"
      :confirm-label="copy.delete"
      danger
      @cancel="pendingDelete = null"
      @confirm="handleDeleteConfirmed"
    />
  </div>
</template>

<style scoped>
.section-content {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
  min-width: 0;
}

.section-content__heading {
  margin: var(--space-8) 0 0;
  color: var(--color-text-muted);
  font: var(--type-group-heading);
}

.section-content__card,
.section-content__subsections > :deep(.drag-list > .drag-list__item) {
  overflow: hidden;
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
}

.section-content__subsections > :deep(.drag-list) {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
}
</style>
