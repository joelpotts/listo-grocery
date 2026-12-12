<script setup lang="ts">
import { computed, useId } from 'vue';

import AppIcon from '@/components/AppIcon.vue';
import DragHandle from '@/components/DragHandle.vue';
import type { HandleBindings } from '@/components/dragTypes';
import QuantityStepper from '@/components/QuantityStepper.vue';
import { sourceLine } from '@/domain/format';
import type { ListItem } from '@/domain/types';

interface Props {
  item: ListItem;
  /** Drag handle bindings from `DragList`; set in Flat view only. */
  handle?: HandleBindings;
}

const { item, handle = undefined } = defineProps<Props>();

const emit = defineEmits<{
  edit: [];
  changeQuantity: [delta: 1 | -1];
}>();

const noteId = useId();
const sourceId = useId();
const source = computed(() => sourceLine(item.sources));
const describedBy = computed(() =>
  [item.note ? noteId : '', source.value ? sourceId : ''].filter(Boolean).join(' '),
);

function handleQuantity(quantity: number): void {
  emit('changeQuantity', quantity > item.quantity ? 1 : -1);
}
</script>

<template>
  <div class="list-item-row">
    <div v-if="handle" class="list-item-row__handle">
      <DragHandle v-bind="handle" />
    </div>
    <div class="list-item-row__main">
      <!-- The button holds only the name, so its accessible name is the name; its ::after covers the whole text column. -->
      <button
        type="button"
        class="list-item-row__button"
        :data-list-item-button="item.id"
        :aria-describedby="describedBy || undefined"
        @click="emit('edit')"
      >
        {{ item.name }}
      </button>
      <span v-if="item.note" :id="noteId" class="list-item-row__detail">{{ item.note }}</span>
      <span v-if="source" :id="sourceId" class="list-item-row__detail list-item-row__source">
        <AppIcon name="source" :size="14" />
        <span class="list-item-row__detail-text">{{ source }}</span>
      </span>
    </div>
    <QuantityStepper
      :model-value="item.quantity"
      :item-name="item.name"
      @update:model-value="handleQuantity"
    />
  </div>
</template>

<style scoped>
.list-item-row {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  min-height: var(--row-min);
  /* The stepper's circles sit 6 px inside their 44 px targets, so it needs little padding on the right. */
  padding: 0 var(--space-4) 0 var(--space-16);
}

/* PLAN §8.6 #2: a 40 px handle column that starts 4 px from the card edge, over the row padding. */
.list-item-row__handle {
  display: flex;
  flex: none;
  justify-content: center;
  width: 40px;
  margin-left: calc(-1 * var(--space-12));
}

.list-item-row__main {
  position: relative;
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  min-height: var(--row-min);
  padding: var(--space-8) 0;
}

.list-item-row__button {
  display: -webkit-box;
  overflow: hidden;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-text);
  font: var(--type-body);
  overflow-wrap: anywhere;
  text-align: left;
  cursor: pointer;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.list-item-row__button::after {
  position: absolute;
  inset: 0;
  content: '';
}

.list-item-row__button:focus-visible {
  outline: none;
}

.list-item-row__main:has(.list-item-row__button:focus-visible) {
  border-radius: var(--radius-control);
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
}

.list-item-row__detail {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  min-width: 0;
  color: var(--color-text-muted);
  font: var(--type-small);
}

.list-item-row__detail-text {
  overflow: hidden;
  min-width: 0;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.list-item-row__detail:not(.list-item-row__source) {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.list-item-row__source :deep(svg) {
  flex: none;
}
</style>
