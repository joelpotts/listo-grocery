<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import { useRoute } from 'vue-router';

import AppButton from '@/components/AppButton.vue';
import AppIcon from '@/components/AppIcon.vue';
import BottomBar from '@/components/BottomBar.vue';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import DragList from '@/components/DragList.vue';
import EmptyState from '@/components/EmptyState.vue';
import PageHeader from '@/components/PageHeader.vue';
import SectionFormSheet from '@/components/library/SectionFormSheet.vue';
import SectionRow from '@/components/library/SectionRow.vue';
import ShareSheet from '@/components/sharing/ShareSheet.vue';
import { useBreakpoints } from '@/composables/useBreakpoints';
import { useDeleteSection } from '@/composables/useDeleteSection';
import { useShareSheet } from '@/composables/useShareSheet';
import { reorderSections, sortSectionItemsAZ, sortSectionsAZ } from '@/db/libraryRepo';
import { copy } from '@/domain/copy';
import type { ID, Section, SectionSummary } from '@/domain/types';

interface Props {
  /** `undefined` until the first live-query result, so the empty state doesn't flash. */
  sections: readonly SectionSummary[] | undefined;
}

/** Where focus goes once the live query shows the result of a delete or an Undo. */
type FocusPlan =
  { step: 'deleted'; id: ID; neighbourId: ID | undefined } | { step: 'restored'; id: ID };

const MIN_SECTIONS_TO_SORT = 2;

const { sections } = defineProps<Props>();

const route = useRoute();
const { isWide } = useBreakpoints();
const { deleteSection, confirm } = useDeleteSection();
const shareSheet = useShareSheet();

const isFormOpen = ref(false);
const editedSection = ref<Pick<Section, 'id' | 'name' | 'note'> | undefined>(undefined);
const focusPlan = ref<FocusPlan | null>(null);
const emptyStateAction = useTemplateRef<InstanceType<typeof AppButton>>('emptyStateAction');
const card = useTemplateRef<HTMLElement>('card');

const hasSections = computed(() => sections !== undefined && sections.length > 0);
const canSort = computed(() => (sections?.length ?? 0) >= MIN_SECTIONS_TO_SORT);

function openNewForm(): void {
  editedSection.value = undefined;
  isFormOpen.value = true;
}

function openEditForm(section: SectionSummary): void {
  editedSection.value = { id: section.id, name: section.name, note: section.note };
  isFormOpen.value = true;
}

function handleSort(): void {
  void sortSectionsAZ();
}

function handleReorder(orderedIds: string[]): void {
  void reorderSections(orderedIds);
}

async function handleDelete(section: SectionSummary, index: number): Promise<void> {
  const list = sections ?? [];
  const neighbour = list[index + 1] ?? list[index - 1];
  // Only the section shown in the detail column needs the route to move away (PLAN §7.10, P24).
  const navigateTo = route.params.sectionId === section.id ? '/library' : undefined;
  const outcome = await deleteSection(section, { navigateTo });
  if (outcome === 'deleted') {
    focusPlan.value = { step: 'deleted', id: section.id, neighbourId: neighbour?.id };
  }
}

function focusRowLink(id: ID): void {
  card.value?.querySelector<HTMLElement>(`[data-item-id="${id}"] a`)?.focus();
}

/** PLAN §8.5: after a delete focus the next row, else the previous, else the empty state's button. */
function applyFocusPlan(plan: FocusPlan, ids: readonly ID[]): void {
  const isPresent = ids.includes(plan.id);
  if (plan.step === 'restored') {
    if (isPresent) {
      focusRowLink(plan.id);
      focusPlan.value = null;
    }
    return;
  }
  if (isPresent) {
    return;
  }
  if (plan.neighbourId === undefined) {
    (emptyStateAction.value?.$el as HTMLElement | undefined)?.focus();
  } else {
    focusRowLink(plan.neighbourId);
  }
  // Undo brings the section back: the next change that contains it gets the focus.
  focusPlan.value = { step: 'restored', id: plan.id };
}

watch(
  () => sections?.map((section) => section.id),
  async (ids) => {
    const plan = focusPlan.value;
    if (plan === null || ids === undefined) {
      return;
    }
    await nextTick();
    applyFocusPlan(plan, ids);
  },
);
</script>

<template>
  <div class="sections-screen">
    <PageHeader :title="copy.libraryTitle" :level="1">
      <template v-if="isWide && hasSections" #actions>
        <AppButton variant="ghost" :disabled="!canSort" @click="handleSort">
          <template #icon><AppIcon name="sort" :size="20" /></template>
          {{ copy.sortAZ }}
        </AppButton>
        <AppButton variant="primary" :aria-label="copy.addSection" @click="openNewForm">
          <template #icon><AppIcon name="add" :size="20" /></template>
          {{ copy.sectionButton }}
        </AppButton>
      </template>
    </PageHeader>

    <template v-if="sections !== undefined && sections.length > 0">
      <div v-if="!isWide" class="sections-screen__toolbar">
        <AppButton variant="ghost" :disabled="!canSort" @click="handleSort">
          <template #icon><AppIcon name="sort" :size="20" /></template>
          {{ copy.sortAZ }}
        </AppButton>
      </div>
      <div ref="card" class="sections-screen__card">
        <DragList
          :items="sections"
          :label="copy.sectionsLabel"
          :item-name="(section: SectionSummary) => section.name"
          @reorder="handleReorder"
        >
          <template #item="{ item, index, handle, moveUp, moveDown, isFirst, isLast }">
            <SectionRow
              :section="item"
              :handle="handle"
              :is-first="isFirst"
              :is-last="isLast"
              @edit="openEditForm(item)"
              @share="shareSheet.openFor({ kind: 'section', id: item.id })"
              @sort-items="sortSectionItemsAZ(item.id)"
              @move-up="moveUp"
              @move-down="moveDown"
              @delete="handleDelete(item, index)"
            />
          </template>
        </DragList>
      </div>
      <BottomBar>
        <AppButton variant="primary" size="lg" :aria-label="copy.addSection" @click="openNewForm">
          <template #icon><AppIcon name="add" :size="20" /></template>
          {{ copy.sectionButton }}
        </AppButton>
      </BottomBar>
    </template>

    <EmptyState v-else-if="sections !== undefined" :message="copy.libraryEmpty">
      <template #action>
        <AppButton
          ref="emptyStateAction"
          variant="primary"
          :aria-label="copy.addSection"
          @click="openNewForm"
        >
          <template #icon><AppIcon name="add" :size="20" /></template>
          {{ copy.sectionButton }}
        </AppButton>
      </template>
    </EmptyState>

    <SectionFormSheet v-model:open="isFormOpen" :section="editedSection" />
    <ShareSheet v-model:open="shareSheet.isOpen.value" :target="shareSheet.target.value" />
    <ConfirmDialog v-bind="confirm.props" v-on="confirm.handlers" />
  </div>
</template>

<style scoped>
.sections-screen {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

/* The 360 px master column can't fit the title and both actions: the actions wrap under it. */
.sections-screen :deep(.page-header__row) {
  flex-wrap: wrap;
  gap: var(--space-8) var(--space-16);
}

.sections-screen__toolbar {
  display: flex;
  justify-content: flex-end;
  margin: calc(-1 * var(--space-4)) calc(-1 * var(--space-8)) var(--space-4);
}

.sections-screen__card {
  overflow: hidden;
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
}

.sections-screen__card :deep(.drag-list__item + .drag-list__item) {
  border-top: var(--border-width) solid var(--color-border);
}
</style>
