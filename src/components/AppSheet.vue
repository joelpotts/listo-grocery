<script setup lang="ts">
import { computed, onScopeDispose, ref, useId, useSlots, watch } from 'vue';

import AppButton from '@/components/AppButton.vue';
import IconButton from '@/components/IconButton.vue';
import { useLayer } from '@/composables/useLayer';
import { useMediaQuery } from '@/composables/useMediaQuery';
import { BREAKPOINT_WIDE_PX } from '@/styles/breakpoints';
import { copy } from '@/domain/copy';

interface Props {
  title: string;
  /** Below 1024 px: a full-screen sheet with Done on the right. From 1024 px: same as a dialog. */
  fullScreen?: boolean;
  /** From 1024 px: a Cancel button in the footer. */
  showCancel?: boolean;
}

const { title, fullScreen = false, showCancel = true } = defineProps<Props>();

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ close: [] }>();

const slots = useSlots();
const titleId = useId();
const panel = ref<HTMLElement | null>(null);
const isWide = useMediaQuery(`(min-width: ${BREAKPOINT_WIDE_PX}px)`);
const keyboardOffsetPx = ref(0);

const hasFooter = computed(
  () =>
    slots['footer-start'] !== undefined ||
    slots.footer !== undefined ||
    (isWide.value && showCancel),
);
const isFullScreenSheet = computed(() => fullScreen && !isWide.value);
const panelStyle = computed(() =>
  isWide.value || keyboardOffsetPx.value === 0
    ? undefined
    : { bottom: `${keyboardOffsetPx.value}px` },
);

function close(): void {
  open.value = false;
  emit('close');
}

useLayer({ open, panel, onEscape: close });

/** Keeps the sheet above the on-screen keyboard where the visual viewport shrinks. */
function updateKeyboardOffset(): void {
  const viewport = window.visualViewport;
  if (viewport === null || viewport === undefined) {
    return;
  }
  keyboardOffsetPx.value = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
}

function stopWatchingViewport(): void {
  window.visualViewport?.removeEventListener('resize', updateKeyboardOffset);
  window.visualViewport?.removeEventListener('scroll', updateKeyboardOffset);
}

watch(
  open,
  (isOpen) => {
    stopWatchingViewport();
    if (isOpen) {
      updateKeyboardOffset();
      window.visualViewport?.addEventListener('resize', updateKeyboardOffset);
      window.visualViewport?.addEventListener('scroll', updateKeyboardOffset);
    }
  },
  { immediate: true },
);
onScopeDispose(stopWatchingViewport);
</script>

<template>
  <Teleport to="body">
    <Transition name="app-sheet">
      <div v-if="open" class="app-sheet">
        <div class="app-sheet__scrim" @click="close"></div>
        <div
          ref="panel"
          class="app-sheet__panel"
          :class="{ 'app-sheet__panel--full-screen': isFullScreenSheet }"
          :style="panelStyle"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="titleId"
        >
          <header class="app-sheet__header">
            <h2 :id="titleId" class="app-sheet__title">
              {{ title }}
            </h2>
            <AppButton v-if="isFullScreenSheet" variant="ghost" @click="close">
              {{ copy.done }}
            </AppButton>
            <IconButton v-else :label="copy.close" icon="close" @click="close" />
          </header>
          <div class="app-sheet__body">
            <slot />
          </div>
          <footer v-if="hasFooter" class="app-sheet__footer">
            <div class="app-sheet__footer-start">
              <slot name="footer-start" />
            </div>
            <AppButton v-if="isWide && showCancel" variant="neutral" @click="close">
              {{ copy.cancel }}
            </AppButton>
            <slot name="footer" />
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.app-sheet {
  position: fixed;
  inset: 0;
  z-index: var(--z-sheet);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.app-sheet__scrim {
  position: absolute;
  inset: 0;
  background: var(--color-scrim);
}

.app-sheet__panel {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  max-height: 100dvh;
  padding-bottom: env(safe-area-inset-bottom);
  border: var(--border-raised);
  border-bottom: 0;
  border-radius: var(--radius-sheet) var(--radius-sheet) 0 0;
  background: var(--color-sheet);
  box-shadow: var(--shadow-sheet);
}

.app-sheet__panel--full-screen {
  top: 0;
  height: 100dvh;
  border: 0;
  border-radius: 0;
}

.app-sheet__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-8);
  padding: var(--space-8) var(--space-8) var(--space-8) var(--space-16);
}

.app-sheet__title {
  margin: 0;
  font: var(--type-sheet-title);
}

.app-sheet__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-12);
  padding: var(--space-8) var(--space-16) var(--space-16);
  overflow-y: auto;
}

.app-sheet__footer {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  padding: var(--space-12) var(--space-16);
  border-top: var(--border-width) solid var(--color-border);
}

.app-sheet__footer-start {
  display: flex;
  flex: 1;
  gap: var(--space-8);
}

.app-sheet-enter-active,
.app-sheet-leave-active {
  transition: opacity var(--duration) ease-out;
}

.app-sheet-enter-active .app-sheet__panel,
.app-sheet-leave-active .app-sheet__panel {
  transition: transform var(--duration) ease-out;
}

.app-sheet-enter-from,
.app-sheet-leave-to {
  opacity: 0;
}

.app-sheet-enter-from .app-sheet__panel,
.app-sheet-leave-to .app-sheet__panel {
  transform: translateY(100%);
}

@media (min-width: 64rem) /* BREAKPOINT_WIDE_PX = 1024 px */ {
  .app-sheet {
    align-items: center;
  }

  .app-sheet__panel {
    position: relative;
    inset: auto;
    width: min(var(--dialog-width), calc(100vw - 2 * var(--gutter)));
    max-height: calc(100dvh - 2 * var(--gutter));
    padding-bottom: 0;
    border: var(--border-raised);
    border-radius: var(--radius-sheet);
    box-shadow: var(--shadow-raised);
  }

  .app-sheet-enter-from .app-sheet__panel,
  .app-sheet-leave-to .app-sheet__panel {
    transform: scale(0.98);
  }
}
</style>
