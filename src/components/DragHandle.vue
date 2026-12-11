<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue';
import type { HandleBindings } from '@/components/dragTypes';
import { copy } from '@/domain/copy';

// The only drag handle. `DragList` finds it by the `drag-handle` class.
defineProps<HandleBindings>();
</script>

<template>
  <button
    v-if="!disabled"
    type="button"
    class="drag-handle"
    :aria-label="copy.reorderHandle(itemName)"
    :aria-describedby="hintId"
    :aria-pressed="lifted"
    @keydown="onKeydown"
    @blur="onBlur"
  >
    <AppIcon name="drag-handle" />
  </button>
</template>

<style scoped>
.drag-handle {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: var(--tap-min);
  height: var(--tap-min);
  padding: 0;
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--color-text-muted);
  cursor: grab;
  touch-action: none;
}

.drag-handle[aria-pressed='true'] {
  background: var(--color-accent-subtle);
  color: var(--color-accent-text);
}

@media (hover: hover) {
  .drag-handle:hover {
    background: var(--color-surface-2);
  }
}
</style>
