<script setup lang="ts">
import { ref, useTemplateRef } from 'vue';

import AddItemInput from '@/components/AddItemInput.vue';
import DragList from '@/components/DragList.vue';
import LibraryItemRow from '@/components/library/LibraryItemRow.vue';
import { createItem, reorderItems } from '@/db/libraryRepo';
import { copy } from '@/domain/copy';
import type { Container, LibraryItem } from '@/domain/types';

interface Props {
  container: Container;
  /** Section or subsection name: the accessible name of the add input ("Add item to Risotto"). */
  containerName: string;
  /** Accessible name of the item list. */
  listLabel: string;
  items: readonly LibraryItem[];
  /** The item whose row is tinted right now. */
  tintedId?: string;
}

const { container, containerName, listLabel, items, tintedId = undefined } = defineProps<Props>();

const emit = defineEmits<{ edit: [item: LibraryItem]; added: [item: LibraryItem] }>();

const input = useTemplateRef<InstanceType<typeof AddItemInput>>('input');
const error = ref<string | undefined>(undefined);
const isAdding = ref(false);

/** PLAN §7.3: Enter adds the item, clears the input and keeps focus; a duplicate keeps the text. */
async function handleSubmit(name: string): Promise<void> {
  if (isAdding.value) {
    return;
  }
  isAdding.value = true;
  try {
    const result = await createItem(container, { name });
    if (!result.ok) {
      error.value = result.error.message === '' ? copy.sectionMissing : result.error.message;
      return;
    }
    error.value = undefined;
    input.value?.clear();
    emit('added', result.value);
  } finally {
    isAdding.value = false;
  }
}

function handleReorder(orderedIds: string[]): void {
  void reorderItems(container, orderedIds);
}

function focusInput(): void {
  input.value?.focus();
}

defineExpose({ focusInput });
</script>

<template>
  <div class="container-items" :data-container="container.subsectionId ?? container.sectionId">
    <DragList
      v-if="items.length > 0"
      :items="items"
      :label="listLabel"
      :item-name="(item: LibraryItem) => item.name"
      @reorder="handleReorder"
    >
      <template #item="{ item, handle }">
        <LibraryItemRow
          :item="item"
          :handle="handle"
          :is-tinted="item.id === tintedId"
          @edit="emit('edit', item)"
        />
      </template>
    </DragList>
    <div class="container-items__add">
      <AddItemInput
        ref="input"
        :label="copy.addItemTo(containerName)"
        :placeholder="copy.addItemPlaceholder"
        :error="error"
        @input="error = undefined"
        @submit="handleSubmit"
      />
    </div>
  </div>
</template>

<style scoped>
.container-items__add {
  padding: var(--space-8) var(--space-12);
}

.container-items :deep(.drag-list__item + .drag-list__item) {
  border-top: var(--border-width) solid var(--color-border);
}
</style>
