<script setup lang="ts">
import DragHandle from '@/components/DragHandle.vue';
import type { HandleBindings } from '@/components/dragTypes';
import type { LibraryItem } from '@/domain/types';

interface Props {
  item: LibraryItem;
  /** From `DragList`'s `item` slot. */
  handle: HandleBindings;
  /** Briefly tints the row after it was added or moved here (PLAN §7.3). */
  isTinted?: boolean;
}

const { item, handle, isTinted = false } = defineProps<Props>();

const emit = defineEmits<{ edit: [] }>();
</script>

<template>
  <div class="library-item-row" :class="{ 'library-item-row--tinted': isTinted }">
    <DragHandle v-bind="handle" />
    <button type="button" class="library-item-row__edit" @click="emit('edit')">
      <span class="library-item-row__name">{{ item.name }}</span>
      <span v-if="item.note" class="library-item-row__note">{{ item.note }}</span>
    </button>
  </div>
</template>

<style scoped>
.library-item-row {
  position: relative;
  display: flex;
  align-items: center;
  min-height: var(--row-min);
  padding-right: var(--space-8);
}

/* The tint fades out over --duration-highlight (0 ms under reduced motion: no tint). */
.library-item-row--tinted::before {
  position: absolute;
  inset: 0;
  background: var(--color-accent-subtle);
  content: '';
  animation: library-item-row-tint var(--duration-highlight) ease-out forwards;
  pointer-events: none;
}

.library-item-row__edit {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-self: stretch;
  justify-content: center;
  min-width: 0;
  padding: var(--space-8) var(--space-4);
  border: 0;
  background: transparent;
  color: var(--color-text);
  text-align: left;
  cursor: pointer;
}

.library-item-row__name {
  overflow: hidden;
  font: var(--type-body);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.library-item-row__note {
  overflow: hidden;
  color: var(--color-text-muted);
  font: var(--type-small);
  text-overflow: ellipsis;
  white-space: nowrap;
}

@keyframes library-item-row-tint {
  from {
    opacity: 1;
  }

  to {
    opacity: 0;
  }
}
</style>
