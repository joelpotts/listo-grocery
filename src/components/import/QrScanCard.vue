<script setup lang="ts">
import { ref, useId } from 'vue';

import AppButton from '@/components/AppButton.vue';
import AppIcon from '@/components/AppIcon.vue';
import QrScannerPanel from '@/components/import/QrScannerPanel.vue';
import { copy } from '@/domain/copy';

interface Props {
  /** The camera can't be used: the button is disabled and the message shows under it. */
  isCameraUnavailable: boolean;
}

const { isCameraUnavailable } = defineProps<Props>();

const emit = defineEmits<{ scan: []; result: [text: string]; cameraError: [] }>();

const isScanning = ref(false);
const messageId = useId();

function handleScan(): void {
  emit('scan');
  isScanning.value = true;
}
</script>

<template>
  <section class="qr-card">
    <AppButton
      variant="primary"
      size="lg"
      :disabled="isCameraUnavailable"
      :aria-describedby="isCameraUnavailable ? messageId : undefined"
      @click="handleScan"
    >
      <template #icon><AppIcon name="camera" :size="20" /></template>
      {{ copy.importScan }}
    </AppButton>
    <p v-if="isCameraUnavailable" :id="messageId" class="qr-card__message">
      {{ copy.importCameraUnavailable }}
    </p>
    <QrScannerPanel
      v-model:open="isScanning"
      @result="(text) => emit('result', text)"
      @camera-error="emit('cameraError')"
    />
  </section>
</template>

<style scoped>
.qr-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
}

.qr-card__message {
  margin: 0;
  color: var(--color-text-muted);
  font: var(--type-secondary);
}

@media (min-width: 64rem) {
  .qr-card {
    padding: var(--space-16);
    border: var(--border-width) solid var(--color-border);
    border-radius: var(--radius-card);
    background: var(--color-card);
  }
}
</style>
