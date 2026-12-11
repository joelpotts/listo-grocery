<script lang="ts">
import { ref } from 'vue';

// Shared by every RowMenu: opening one closes the one that was open (one popover at a time).
const openMenuId = ref<symbol | null>(null);
</script>

<script setup lang="ts">
import { computed, nextTick, onScopeDispose, useId, watch } from 'vue';

import AppIcon from '@/components/AppIcon.vue';
import IconButton from '@/components/IconButton.vue';
import { placeMenu } from '@/components/menuPlacement';
import type { MenuPosition } from '@/components/menuPlacement';
import type { IconName } from '@/components/icons';
import { useLayer } from '@/composables/useLayer';

interface RowMenuItem {
  id: string;
  label: string;
  icon?: IconName;
  danger?: boolean;
  disabled?: boolean;
}

interface Props {
  /** Accessible name of the ⋮ button, e.g. "More actions for Dinner". */
  label: string;
  items: RowMenuItem[];
}

const { label, items } = defineProps<Props>();

const emit = defineEmits<{ select: [id: string] }>();

const menuId = useId();
const myId = Symbol('row-menu');
const isOpen = ref(false);
const trigger = ref<InstanceType<typeof IconButton> | null>(null);
const panel = ref<HTMLElement | null>(null);
const itemElements = ref<HTMLButtonElement[]>([]);
const position = ref<MenuPosition>({ top: 0, left: 0 });

const firstDangerIndex = computed(() => items.findIndex((item) => item.danger === true));
const enabledIndexes = computed(() =>
  items.flatMap((item, index) => (item.disabled === true ? [] : [index])),
);

function triggerElement(): HTMLElement | null {
  return trigger.value === null ? null : (trigger.value.$el as HTMLElement);
}

function close(): void {
  isOpen.value = false;
}

function toggle(): void {
  isOpen.value = !isOpen.value;
}

useLayer({
  open: isOpen,
  panel,
  onEscape: close,
  trapFocus: false,
  lockScroll: false,
  restoreFocus: false,
});

function readGutterPx(): number {
  const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gutter'));
  return Number.isNaN(value) ? 0 : value;
}

function updatePosition(): void {
  const button = triggerElement();
  if (button === null || panel.value === null) {
    return;
  }
  position.value = placeMenu(
    button.getBoundingClientRect(),
    { width: panel.value.offsetWidth, height: panel.value.offsetHeight },
    { width: window.innerWidth, height: window.innerHeight },
    readGutterPx(),
  );
}

function focusItem(index: number | undefined): void {
  if (index !== undefined) {
    itemElements.value[index]?.focus();
  }
}

function moveFocus(step: 1 | -1): void {
  const enabled = enabledIndexes.value;
  const current = itemElements.value.findIndex((element) => element === document.activeElement);
  const at = enabled.indexOf(current);
  if (at === -1) {
    focusItem(step === 1 ? enabled[0] : enabled[enabled.length - 1]);
    return;
  }
  focusItem(enabled[(at + step + enabled.length) % enabled.length]);
}

function selectItem(item: RowMenuItem): void {
  if (item.disabled === true) {
    return;
  }
  close();
  emit('select', item.id);
}

function handleItemKeydown(event: KeyboardEvent, item: RowMenuItem): void {
  const actions: Record<string, () => void> = {
    ArrowDown: () => moveFocus(1),
    ArrowUp: () => moveFocus(-1),
    Home: () => focusItem(enabledIndexes.value[0]),
    End: () => focusItem(enabledIndexes.value[enabledIndexes.value.length - 1]),
    Enter: () => selectItem(item),
    ' ': () => selectItem(item),
    Tab: close,
  };
  const action = actions[event.key];
  if (action !== undefined) {
    event.preventDefault();
    action();
  }
}

function handleDocumentClick(event: MouseEvent): void {
  const target = event.target;
  if (!(target instanceof Node)) {
    return;
  }
  if (!panel.value?.contains(target) && !triggerElement()?.contains(target)) {
    close();
  }
}

function handleDocumentScroll(event: Event): void {
  if (!(event.target instanceof Node) || !panel.value?.contains(event.target)) {
    close();
  }
}

function listen(): void {
  document.addEventListener('click', handleDocumentClick);
  document.addEventListener('scroll', handleDocumentScroll, true);
  window.addEventListener('resize', close);
}

function unlisten(): void {
  document.removeEventListener('click', handleDocumentClick);
  document.removeEventListener('scroll', handleDocumentScroll, true);
  window.removeEventListener('resize', close);
}

watch(isOpen, async (nowOpen) => {
  if (nowOpen) {
    openMenuId.value = myId;
    listen();
    await nextTick();
    updatePosition();
    focusItem(enabledIndexes.value[0]);
    return;
  }
  unlisten();
  if (openMenuId.value === myId) {
    openMenuId.value = null;
  }
  await nextTick();
  triggerElement()?.focus();
});

watch(openMenuId, (id) => {
  if (id !== myId) {
    isOpen.value = false;
  }
});

onScopeDispose(unlisten);
</script>

<template>
  <IconButton
    ref="trigger"
    :label="label"
    icon="more"
    aria-haspopup="menu"
    :expanded="isOpen"
    @click="toggle"
  />
  <Teleport to="body">
    <Transition name="row-menu">
      <div
        v-if="isOpen"
        :id="menuId"
        ref="panel"
        class="row-menu"
        role="menu"
        :aria-label="label"
        :style="{ top: `${position.top}px`, left: `${position.left}px` }"
      >
        <template v-for="(item, index) in items" :key="item.id">
          <div
            v-if="index === firstDangerIndex && index > 0"
            class="row-menu__separator"
            role="separator"
          ></div>
          <button
            ref="itemElements"
            type="button"
            role="menuitem"
            class="row-menu__item"
            :class="{ 'row-menu__item--danger': item.danger }"
            tabindex="-1"
            :aria-disabled="item.disabled ? 'true' : undefined"
            @click="selectItem(item)"
            @keydown="handleItemKeydown($event, item)"
          >
            <AppIcon v-if="item.icon" :name="item.icon" />
            <span>{{ item.label }}</span>
          </button>
        </template>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.row-menu {
  position: fixed;
  z-index: var(--z-popover);
  display: flex;
  flex-direction: column;
  width: max-content;
  max-width: calc(100vw - 2 * var(--gutter));
  padding: var(--space-4) 0;
  border: var(--border-raised);
  border-radius: var(--radius-card);
  background: var(--color-sheet);
  box-shadow: var(--shadow-popover);
}

.row-menu__item {
  display: flex;
  align-items: center;
  gap: var(--space-12);
  min-height: var(--tap-min);
  padding: 0 var(--space-16);
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--color-text);
  font: var(--type-body);
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

.row-menu__item--danger {
  color: var(--color-danger);
}

.row-menu__item[aria-disabled='true'] {
  color: var(--color-disabled-text);
  cursor: default;
}

.row-menu__item :deep(svg) {
  width: var(--icon-size);
  height: var(--icon-size);
}

@media (hover: hover) {
  .row-menu__item:hover:not([aria-disabled='true']) {
    background: var(--color-surface-2);
  }
}

.row-menu__separator {
  height: var(--border-width);
  margin: var(--space-4) 0;
  background: var(--color-border);
}

.row-menu-enter-active,
.row-menu-leave-active {
  transition: opacity var(--duration) ease-out;
}

.row-menu-enter-from,
.row-menu-leave-to {
  opacity: 0;
}
</style>
