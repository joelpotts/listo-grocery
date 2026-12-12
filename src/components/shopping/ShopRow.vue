<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from 'vue';

import AppIcon from '@/components/AppIcon.vue';
import type { ListItem } from '@/domain/types';

interface Props {
  item: ListItem;
  /** Take focus when the row mounts (keyboard ticking: focus follows the item, PLAN §8.5). */
  shouldFocus?: boolean;
}

const { item, shouldFocus = false } = defineProps<Props>();

const emit = defineEmits<{ toggle: [viaKeyboard: boolean]; focused: [] }>();

const button = useTemplateRef<HTMLButtonElement>('button');
// PLAN §8.6 #4: the circle fills at once; the live query moves the row afterwards.
const isFilling = ref(false);

function handleClick(event: MouseEvent): void {
  if (!item.checked) {
    isFilling.value = true;
  }
  // A click from Enter or Space has no pointer position: `detail` is 0.
  emit('toggle', event.detail === 0);
}

onMounted(() => {
  if (shouldFocus) {
    button.value?.focus();
    emit('focused');
  }
});
</script>

<template>
  <button
    ref="button"
    type="button"
    class="shop-row"
    :class="{ 'shop-row--checked': item.checked, 'shop-row--filling': isFilling }"
    :aria-pressed="item.checked"
    :data-shop-item="item.id"
    @click="handleClick"
  >
    <span class="shop-row__box" aria-hidden="true">
      <AppIcon name="check" :size="20" class="shop-row__check" />
    </span>
    <span class="shop-row__text">
      <span class="shop-row__line">
        <span class="shop-row__name">{{ item.name }}</span>
        <span v-if="item.quantity > 1" class="shop-row__quantity">×{{ item.quantity }}</span>
      </span>
      <span v-if="item.note" class="shop-row__note">{{ item.note }}</span>
    </span>
  </button>
</template>

<style scoped>
.shop-row {
  display: flex;
  align-items: center;
  gap: var(--space-16);
  width: 100%;
  min-height: var(--row-shop);
  padding: var(--space-8) var(--space-16);
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: var(--color-text);
  text-align: left;
  cursor: pointer;
}

.shop-row:active {
  background: var(--color-surface-2);
}

.shop-row:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: -2px;
}

.shop-row__box {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: var(--checkbox-shop);
  height: var(--checkbox-shop);
  border: 2px solid var(--color-control);
  border-radius: var(--radius-full);
  background: transparent;
  color: transparent;
  transition:
    background-color var(--duration-tick-fill),
    border-color var(--duration-tick-fill),
    color var(--duration-tick-fill);
}

.shop-row--filling .shop-row__box {
  border-color: var(--color-accent);
  background: var(--color-accent);
  color: var(--color-on-accent);
}

.shop-row--checked .shop-row__box {
  border-color: var(--color-control);
  background: var(--color-control);
  color: var(--color-card);
}

.shop-row__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.shop-row__line {
  display: flex;
  align-items: baseline;
  gap: var(--space-8);
}

.shop-row__name {
  font: var(--type-shop-item);
  overflow-wrap: anywhere;
}

.shop-row__quantity {
  flex: none;
  color: var(--color-text-muted);
  font: var(--type-secondary);
}

.shop-row__note {
  overflow: hidden;
  color: var(--color-text-muted);
  font: var(--type-secondary);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.shop-row--checked .shop-row__name {
  color: var(--color-text-muted);
  text-decoration: line-through;
}

@media (prefers-reduced-motion: reduce) {
  .shop-row__box {
    transition: none;
  }
}
</style>
