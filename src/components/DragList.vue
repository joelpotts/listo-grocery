<script setup lang="ts" generic="T extends { id: string }">
import { computed, nextTick, shallowRef, useId, watch } from 'vue';
import draggable from 'vuedraggable';

import type { HandleBindings } from '@/components/dragTypes';
import { useMediaQuery } from '@/composables/useMediaQuery';
import { copy } from '@/domain/copy';

interface Props {
  items: readonly T[];
  /** Accessible name of the list, e.g. "Sections". */
  label: string;
  /** Name used in handle labels and announcements, e.g. `(section) => section.name`. */
  itemName: (item: T) => string;
  /** No dragging: the handle renders nothing and moveUp/moveDown do nothing. */
  disabled?: boolean;
  tag?: 'ul' | 'ol';
  /** 'grid' only changes the drop indicator; the consumer styles the grid. */
  layout?: 'list' | 'grid';
}

/** A keyboard lift: the lifted item, where it started and the temporary order. */
interface Lift {
  id: string;
  fromIndex: number;
  order: T[];
}

const PRESS_DELAY_MS = 150;
const ANIMATION_MS = 150;

defineOptions({ inheritAttrs: false });

const {
  items,
  label,
  itemName,
  disabled = false,
  tag = 'ul',
  layout = 'list',
} = defineProps<Props>();

const emit = defineEmits<{ reorder: [orderedIds: string[]] }>();

defineSlots<{
  item(props: {
    item: T;
    index: number;
    handle: HandleBindings;
    moveUp: () => void;
    moveDown: () => void;
    isFirst: boolean;
    isLast: boolean;
  }): unknown;
}>();

const listId = useId();
const hintId = `${listId}-hint`;
const prefersReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

const lift = shallowRef<Lift | null>(null);
const announcement = shallowRef('');
// Set around a move so the blur the DOM move causes doesn't cancel the lift.
let isRefocusing = false;

// The temporary order exists only during a keyboard lift; otherwise rows follow `items`.
const displayItems = computed<T[]>(() => lift.value?.order ?? [...items]);
const animationMs = computed(() => (prefersReducedMotion.value ? 0 : ANIMATION_MS));
const dropClass = computed(() =>
  layout === 'grid' ? 'drag-list__drop--vertical' : 'drag-list__drop--horizontal',
);
const itemIdsKey = computed(() => items.map((item) => item.id).join('\n'));

function idsOf(list: readonly T[]): string[] {
  return list.map((item) => item.id);
}

function announce(text: string): void {
  announcement.value = text;
}

function findHandle(id: string): HTMLElement | null {
  const rows = document.getElementById(listId)?.children ?? [];
  for (const row of Array.from(rows)) {
    if (row instanceof HTMLElement && row.dataset.itemId === id) {
      return row.querySelector<HTMLElement>('.drag-handle');
    }
  }
  return null;
}

function findFocusedItemId(): string | undefined {
  const active = document.activeElement;
  return active instanceof HTMLElement
    ? active.closest<HTMLElement>('[data-item-id]')?.dataset.itemId
    : undefined;
}

async function refocusHandle(id: string): Promise<void> {
  isRefocusing = true;
  try {
    await nextTick();
    findHandle(id)?.focus();
  } finally {
    isRefocusing = false;
  }
}

function liftItem(item: T): void {
  const fromIndex = items.findIndex((candidate) => candidate.id === item.id);
  lift.value = { id: item.id, fromIndex, order: [...items] };
  announce(copy.dragPickedUp(itemName(item)));
}

function moveLifted(delta: -1 | 1): void {
  const current = lift.value;
  if (current === null) {
    return;
  }
  const from = current.order.findIndex((item) => item.id === current.id);
  const to = Math.min(current.order.length - 1, Math.max(0, from + delta));
  const moved = current.order[from];
  if (moved === undefined) {
    return;
  }
  const order = [...current.order];
  order.splice(from, 1);
  order.splice(to, 0, moved);
  lift.value = { ...current, order };
  announce(copy.dragPosition(itemName(moved), to + 1, order.length));
  if (to !== from) {
    void refocusHandle(current.id);
  }
}

function dropLifted(): void {
  const current = lift.value;
  if (current === null) {
    return;
  }
  const moved = current.order.find((item) => item.id === current.id);
  if (moved === undefined) {
    return;
  }
  const position = current.order.indexOf(moved) + 1;
  lift.value = null;
  if (position - 1 !== current.fromIndex) {
    emit('reorder', idsOf(current.order));
  }
  announce(copy.dragDropped(itemName(moved), position, current.order.length));
  void refocusHandle(current.id);
}

function cancelLift(): void {
  const current = lift.value;
  const moved = items.find((item) => item.id === current?.id);
  lift.value = null;
  if (current === null || moved === undefined) {
    return;
  }
  announce(copy.dragCancelled(itemName(moved), current.fromIndex + 1, items.length));
  void refocusHandle(current.id);
}

function isActivateKey(key: string): boolean {
  return key === ' ' || key === 'Enter';
}

function moveDeltaFor(key: string): -1 | 1 | 0 {
  if (key === 'ArrowUp' || key === 'ArrowLeft') {
    return -1;
  }
  return key === 'ArrowDown' || key === 'ArrowRight' ? 1 : 0;
}

function handleLiftedKeydown(event: KeyboardEvent): void {
  const delta = moveDeltaFor(event.key);
  if (delta !== 0) {
    event.preventDefault();
    moveLifted(delta);
  } else if (isActivateKey(event.key)) {
    event.preventDefault();
    dropLifted();
  } else if (event.key === 'Escape') {
    // Keep a sheet or menu around the list from also closing.
    event.preventDefault();
    event.stopPropagation();
    cancelLift();
  }
}

function handleKeydown(item: T, event: KeyboardEvent): void {
  if (disabled) {
    return;
  }
  if (lift.value?.id === item.id) {
    handleLiftedKeydown(event);
  } else if (isActivateKey(event.key)) {
    event.preventDefault();
    liftItem(item);
  }
}

function handleBlur(item: T): void {
  if (lift.value?.id === item.id && !isRefocusing) {
    cancelLift();
  }
}

function handlePointerReorder(newOrder: readonly T[]): void {
  emit('reorder', idsOf(newOrder));
}

function moveItem(index: number, delta: -1 | 1): void {
  const item = items[index];
  const target = index + delta;
  if (disabled || item === undefined || target < 0 || target >= items.length) {
    return;
  }
  const order = [...items];
  order.splice(index, 1);
  order.splice(target, 0, item);
  emit('reorder', idsOf(order));
  announce(copy.dragPosition(itemName(item), target + 1, order.length));
}

function bindingsFor(item: T): HandleBindings {
  return {
    itemName: itemName(item),
    lifted: lift.value?.id === item.id,
    disabled,
    hintId,
    onKeydown: (event) => {
      handleKeydown(item, event);
    },
    onBlur: () => {
      handleBlur(item);
    },
  };
}

let focusedBeforeChange: string | undefined;

// A lift never survives a change of the items (PLAN §8.3).
watch(itemIdsKey, () => {
  focusedBeforeChange = findFocusedItemId();
  cancelLift();
});

// Moving rows can drop focus from the handle; give it back (e.g. after a keyboard drop).
watch(
  itemIdsKey,
  () => {
    if (focusedBeforeChange !== undefined && findFocusedItemId() === undefined) {
      findHandle(focusedBeforeChange)?.focus();
    }
    focusedBeforeChange = undefined;
  },
  { flush: 'post' },
);
</script>

<template>
  <draggable
    :id="listId"
    v-bind="$attrs"
    :class="['drag-list', `drag-list--${layout}`]"
    :tag="tag"
    :aria-label="label"
    :model-value="displayItems"
    item-key="id"
    handle=".drag-handle"
    :animation="animationMs"
    :delay="PRESS_DELAY_MS"
    :delay-on-touch-only="true"
    :force-fallback="false"
    :disabled="disabled"
    :ghost-class="dropClass"
    chosen-class="drag-list__item--lifted"
    @update:model-value="handlePointerReorder"
  >
    <template #item="{ element, index }">
      <li
        class="drag-list__item"
        :class="{ 'drag-list__item--lifted': lift?.id === element.id }"
        :data-item-id="element.id"
      >
        <slot
          name="item"
          :item="element"
          :index="index"
          :handle="bindingsFor(element)"
          :move-up="() => moveItem(index, -1)"
          :move-down="() => moveItem(index, 1)"
          :is-first="index === 0"
          :is-last="index === displayItems.length - 1"
        />
      </li>
    </template>
  </draggable>
  <span :id="hintId" class="visually-hidden">{{ copy.dragHint }}</span>
  <div class="visually-hidden" aria-live="polite" aria-atomic="true">{{ announcement }}</div>
</template>

<style scoped>
.drag-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.drag-list__item {
  list-style: none;
}

.drag-list__item--lifted {
  border: var(--border-raised);
  border-radius: var(--radius-card);
  background: var(--color-sheet);
  box-shadow: var(--shadow-raised);
}

/* Drop indicator: the row being dragged collapses to an accent line (PLAN §8.3). */
.drag-list__drop--horizontal,
.drag-list__drop--vertical {
  padding: 0;
  border: 0;
  background: var(--color-accent);
  border-radius: var(--radius-full);
  overflow: hidden;
}

.drag-list__drop--horizontal {
  height: calc(3 * var(--border-width));
  min-height: 0;
}

.drag-list__drop--vertical {
  align-self: stretch;
  justify-self: start;
  width: calc(3 * var(--border-width));
}

.drag-list__drop--horizontal > *,
.drag-list__drop--vertical > * {
  visibility: hidden;
}
</style>
