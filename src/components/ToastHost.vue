<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue';

import AppButton from '@/components/AppButton.vue';
import { useMediaQuery } from '@/composables/useMediaQuery';
import { useToastStore } from '@/stores/toast';
import type { Toast } from '@/stores/toast';

const ANCHOR_SELECTOR = '[data-toast-anchor]';

const toasts = useToastStore();
const prefersReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

/** Horizontal centre in px of the last `data-toast-anchor`, or `null` to centre in the viewport. */
const centreXPx = shallowRef<number | null>(null);
const hostStyle = computed(() =>
  centreXPx.value === null ? undefined : { left: `${centreXPx.value}px` },
);

let timer: ReturnType<typeof setTimeout> | undefined;
let remainingMs = 0;
let startedAt = 0;
let isHovered = false;
let hasFocus = false;

function stopTimer(): void {
  clearTimeout(timer);
  timer = undefined;
}

function startTimer(toastId: number): void {
  startedAt = Date.now();
  timer = setTimeout(() => {
    toasts.dismiss(toastId);
  }, remainingMs);
}

function pauseTimer(): void {
  if (timer === undefined) {
    return;
  }
  remainingMs = Math.max(0, remainingMs - (Date.now() - startedAt));
  stopTimer();
}

function resumeTimer(): void {
  const toast = toasts.current;
  if (toast === null || timer !== undefined || isHovered || hasFocus) {
    return;
  }
  startTimer(toast.id);
}

function measureCentre(): void {
  const anchors = document.querySelectorAll(ANCHOR_SELECTOR);
  const anchor = anchors[anchors.length - 1];
  if (anchor === undefined) {
    centreXPx.value = null;
    return;
  }
  const box = anchor.getBoundingClientRect();
  centreXPx.value = box.left + box.width / 2;
}

function setHovered(value: boolean): void {
  isHovered = value;
  if (value) {
    pauseTimer();
  } else {
    resumeTimer();
  }
}

function setFocused(value: boolean): void {
  hasFocus = value;
  if (value) {
    pauseTimer();
  } else {
    resumeTimer();
  }
}

async function handleAction(toast: Toast): Promise<void> {
  if (toast.action === undefined) {
    return;
  }
  // Close first: the action may show a follow-up toast (Undo shows "Restored").
  toasts.dismiss(toast.id);
  await toast.action.run();
}

watch(
  () => toasts.current,
  (toast) => {
    stopTimer();
    isHovered = false;
    hasFocus = false;
    if (toast === null) {
      return;
    }
    measureCentre();
    remainingMs = toast.durationMs;
    startTimer(toast.id);
  },
  { flush: 'sync' },
);

onMounted(() => {
  window.addEventListener('resize', measureCentre);
});

onBeforeUnmount(() => {
  stopTimer();
  window.removeEventListener('resize', measureCentre);
});
</script>

<template>
  <div
    class="toast-host"
    :class="{ 'toast-host--static': prefersReducedMotion }"
    :style="hostStyle"
    role="status"
    aria-live="polite"
    aria-atomic="true"
  >
    <Transition name="toast">
      <div
        v-if="toasts.current !== null"
        :key="toasts.current.id"
        class="toast"
        @pointerenter="setHovered(true)"
        @pointerleave="setHovered(false)"
        @focusin="setFocused(true)"
        @focusout="setFocused(false)"
      >
        <p class="toast__message">{{ toasts.current.message }}</p>
        <AppButton
          v-if="toasts.current.action !== undefined"
          class="toast__action"
          variant="ghost"
          :disabled="toasts.current.action.disabled === true"
          @click="handleAction(toasts.current)"
        >
          {{ toasts.current.action.label }}
        </AppButton>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.toast-host {
  position: fixed;
  left: 50%;
  bottom: calc(max(var(--bottom-bar-height, 0px), env(safe-area-inset-bottom)) + var(--space-16));
  z-index: var(--z-toast);
  display: flex;
  justify-content: center;
  width: max-content;
  max-width: calc(100vw - 2 * var(--space-16));
  transform: translateX(-50%);
  pointer-events: none;
}

.toast {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  box-sizing: border-box;
  min-height: var(--row-min);
  max-width: min(var(--dialog-width), 100%);
  padding: var(--space-8) var(--space-16);
  border: var(--border-width) solid var(--color-toast-outline);
  border-radius: var(--radius-card);
  background: var(--color-toast-bg);
  color: var(--color-toast-text);
  box-shadow: var(--shadow-toast);
  font: var(--type-secondary);
  pointer-events: auto;
}

.toast__message {
  display: -webkit-box;
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.toast .toast__action {
  flex: none;
  height: var(--button-height);
  margin-right: calc(-1 * var(--space-8));
  background: transparent;
  color: var(--color-toast-action);
  font: var(--type-button);
  font-weight: 700;
}

.toast .toast__action:disabled {
  background: transparent;
  color: var(--color-toast-text);
  opacity: 0.6;
}

.toast-enter-active {
  transition:
    opacity var(--duration) ease-out,
    transform var(--duration) ease-out;
}

.toast-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.toast-host--static .toast-enter-active {
  transition: none;
}

@media (prefers-reduced-motion: reduce) {
  .toast-enter-active {
    transition: none;
  }
}
</style>
