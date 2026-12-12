<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue';

import AppSheet from '@/components/AppSheet.vue';
import IconButton from '@/components/IconButton.vue';
import LibraryPickerBody from '@/components/lists/LibraryPickerBody.vue';
import { useBreakpoints } from '@/composables/useBreakpoints';
import { useLiveQuery } from '@/composables/useLiveQuery';
import { useMergeToast } from '@/composables/useMergeToast';
import { useToast } from '@/composables/useToast';
import { getLibraryTree } from '@/db/libraryRepo';
import { addLibraryItem, addSubsection, getListItems } from '@/db/listsRepo';
import { copy } from '@/domain/copy';
import type { LibraryItem, SubsectionNode } from '@/domain/types';
import { usePickerStore } from '@/stores/picker';

interface Props {
  /** The active list that items are added to. */
  listId: string;
}

const { listId } = defineProps<Props>();

const emit = defineEmits<{
  /** The × of the column was pressed; the view gives focus back to its Add from library button. */
  dismiss: [];
}>();

const TITLE_ID = 'library-picker-title';

const { isWide } = useBreakpoints();
const picker = usePickerStore();
const toast = useToast();
const { showMergeToast } = useMergeToast();

const tree = useLiveQuery(getLibraryTree);
const listItems = useLiveQuery(
  async () => ({ id: listId, items: await getListItems(listId) }),
  () => listId,
);
const onList = computed(() => {
  const quantities = new Map<string, number>();
  if (listItems.value?.id === listId) {
    for (const item of listItems.value.items) {
      quantities.set(item.nameKey, item.quantity);
    }
  }
  return quantities;
});

// Kept here, not in the body, so closing and reopening the sheet doesn't forget them.
const query = ref('');
const expandedIds = ref<ReadonlySet<string>>(new Set());
const body = useTemplateRef<InstanceType<typeof LibraryPickerBody>>('body');

function setExpanded(id: string, isExpanded: boolean): void {
  const next = new Set(expandedIds.value);
  if (isExpanded) {
    next.add(id);
  } else {
    next.delete(id);
  }
  expandedIds.value = next;
}

async function handleAddItem(item: LibraryItem): Promise<void> {
  const result = await addLibraryItem(listId, item.id);
  if (!result.ok) {
    if (result.error.message !== '') {
      toast.show({ message: result.error.message });
    }
    return;
  }
  if (result.value.kind === 'added') {
    toast.show({ message: copy.addedToast(result.value.item.name) });
  } else {
    showMergeToast(result.value);
  }
}

async function handleAddSubsection(subsection: SubsectionNode): Promise<void> {
  try {
    toast.show({ message: copy.subsectionAddedToast(await addSubsection(listId, subsection.id)) });
  } catch {
    // The list or subsection is gone or archived (another tab): nothing was written, so say nothing.
  }
}

defineExpose({ focusSearch: () => body.value?.focusSearch() });
</script>

<template>
  <AppSheet
    v-if="!isWide"
    v-model:open="picker.isSheetOpen"
    :title="copy.addFromLibrary"
    full-screen
  >
    <LibraryPickerBody
      ref="body"
      v-model:query="query"
      :tree="tree"
      :on-list="onList"
      :expanded-ids="expandedIds"
      @set-expanded="setExpanded"
      @add-item="handleAddItem"
      @add-subsection="handleAddSubsection"
      @go-to-library="picker.close()"
    />
  </AppSheet>
  <aside v-else-if="picker.isColumnOpen" class="library-picker" :aria-labelledby="TITLE_ID">
    <header class="library-picker__header">
      <h2 :id="TITLE_ID" class="library-picker__title">{{ copy.addFromLibrary }}</h2>
      <IconButton :label="copy.close" icon="close" @click="emit('dismiss')" />
    </header>
    <LibraryPickerBody
      ref="body"
      v-model:query="query"
      :tree="tree"
      :on-list="onList"
      :expanded-ids="expandedIds"
      @set-expanded="setExpanded"
      @add-item="handleAddItem"
      @add-subsection="handleAddSubsection"
      @go-to-library="picker.close()"
    />
  </aside>
</template>

<style scoped>
.library-picker {
  position: sticky;
  top: calc(var(--navbar-height) + var(--space-16));
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
  max-height: calc(100dvh - var(--navbar-height) - 2 * var(--space-16));
  padding: var(--space-8) var(--space-16) var(--space-16);
  overflow-y: auto;
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
}

.library-picker__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-8);
  padding-left: var(--space-4);
}

.library-picker__title {
  margin: 0;
  font: var(--type-sheet-title);
}
</style>
