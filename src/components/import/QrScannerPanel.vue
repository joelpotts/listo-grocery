<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';

import AppButton from '@/components/AppButton.vue';
import { useLayer } from '@/composables/useLayer';
import { copy } from '@/domain/copy';
import { createScanner } from '@/import/qrScanner';
import type { LiveScanner } from '@/import/qrScanner';

/** How long the phone buzzes when a code is read (PLAN §8.6). */
const VIBRATE_MS = 50;

interface Props {
  open: boolean;
}

const { open } = defineProps<Props>();

const emit = defineEmits<{
  result: [text: string];
  cameraError: [];
  'update:open': [value: false];
}>();

const panel = ref<HTMLElement | null>(null);
const video = ref<HTMLVideoElement | null>(null);
let scanner: LiveScanner | null = null;
// Counts openings, so a scanner that finishes loading after a close is stopped at once.
let attempt = 0;

function stopCamera(): void {
  scanner?.stop();
  scanner = null;
}

function close(): void {
  stopCamera();
  emit('update:open', false);
}

function handleDecoded(text: string, isFirst: boolean): void {
  if (!isFirst) {
    return;
  }
  navigator.vibrate?.(VIBRATE_MS);
  emit('result', text);
  close();
}

async function startCamera(): Promise<void> {
  const element = video.value;
  if (element === null) {
    return;
  }
  attempt += 1;
  const thisAttempt = attempt;
  let isDone = false;
  try {
    const live = await createScanner(element, (text) => {
      handleDecoded(text, !isDone);
      isDone = true;
    });
    if (thisAttempt !== attempt) {
      live.stop();
      return;
    }
    scanner = live;
    await live.start();
  } catch {
    // Any failure (denied, no camera, unsupported) reads the same to the user.
    if (thisAttempt === attempt) {
      stopCamera();
      emit('cameraError');
      emit('update:open', false);
    }
  }
}

function handleVisibilityChange(): void {
  if (document.visibilityState === 'hidden') {
    close();
  }
}

useLayer({ open: computed(() => open), panel, onEscape: close });

watch(
  () => open,
  async (isOpen) => {
    if (!isOpen) {
      attempt += 1;
      stopCamera();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      return;
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);
    await nextTick();
    await startCamera();
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  attempt += 1;
  stopCamera();
  document.removeEventListener('visibilitychange', handleVisibilityChange);
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      ref="panel"
      class="qr-scanner-panel"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-scanner-title"
    >
      <div class="qr-scanner-panel__bar">
        <h2 id="qr-scanner-title" class="qr-scanner-panel__title">{{ copy.importScan }}</h2>
        <AppButton @click="close">{{ copy.cancel }}</AppButton>
      </div>
      <video ref="video" class="qr-scanner-panel__video" muted playsinline aria-hidden="true" />
    </div>
  </Teleport>
</template>

<style scoped>
.qr-scanner-panel {
  position: fixed;
  inset: 0;
  z-index: var(--z-sheet);
  display: flex;
  flex-direction: column;
  background: var(--color-page);
  color: var(--color-text);
}

.qr-scanner-panel__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-12);
  padding: calc(var(--space-12) + env(safe-area-inset-top)) var(--space-16) var(--space-12);
}

.qr-scanner-panel__title {
  margin: 0;
  font: var(--type-sheet-title);
}

.qr-scanner-panel__video {
  flex: 1;
  min-height: 0;
  width: 100%;
  object-fit: cover;
  background: var(--color-card);
}
</style>
