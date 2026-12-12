<script setup lang="ts">
import IconButton from '@/components/IconButton.vue';
import { copy } from '@/domain/copy';
import type { LibraryItem } from '@/domain/types';

interface Props {
  item: LibraryItem;
  /** Quantity of the same name already on the list; `undefined` when it isn't there. */
  quantityOnList?: number;
  /** Where the item lives ("Dinner › Risotto"), shown in search results instead of the note. */
  path?: string;
}

const { item, quantityOnList = undefined, path = undefined } = defineProps<Props>();

const emit = defineEmits<{ add: [] }>();
</script>

<template>
  <div class="picker-item-row">
    <div class="picker-item-row__text">
      <span class="picker-item-row__name">{{ item.name }}</span>
      <span v-if="path" class="picker-item-row__detail">{{ path }}</span>
      <span v-else-if="item.note" class="picker-item-row__detail">{{ item.note }}</span>
    </div>
    <span v-if="quantityOnList !== undefined" class="picker-item-row__on-list">
      <span aria-hidden="true">{{ copy.onListMark(quantityOnList) }}</span>
      <span class="visually-hidden">{{ copy.onListLabel(quantityOnList) }}</span>
    </span>
    <IconButton
      :label="copy.addItemLabel(item.name)"
      icon="add"
      variant="accent"
      @click="emit('add')"
    />
  </div>
</template>

<style scoped>
.picker-item-row {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  min-height: var(--row-min);
  padding-left: var(--space-8);
}

.picker-item-row__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.picker-item-row__name {
  overflow-wrap: anywhere;
}

.picker-item-row__detail {
  overflow: hidden;
  color: var(--color-text-muted);
  font: var(--type-small);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.picker-item-row__on-list {
  flex: none;
  color: var(--color-accent-text);
  font: var(--type-small);
  font-weight: 700;
}
</style>
