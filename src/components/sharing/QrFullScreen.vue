<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';

import IconButton from '@/components/IconButton.vue';
import QrCode from '@/components/QrCode.vue';
import { useLayer } from '@/composables/useLayer';
import { copy } from '@/domain/copy';

/** Space kept free around the code (24 px each side). */
const MARGIN_TOTAL_PX = 48;

interface Props {
  text: string;
}

const { text } = defineProps<Props>();

const open = defineModel<boolean>('open', { required: true });

const panel = ref<HTMLElement | null>(null);
const viewport = ref({ width: window.innerWidth, height: window.innerHeight });

const qrSizePx = computed(
  () => Math.min(viewport.value.width, viewport.value.height) - MARGIN_TOTAL_PX,
);

function close(): void {
  open.value = false;
}

function updateViewport(): void {
  viewport.value = { width: window.innerWidth, height: window.innerHeight };
}

useLayer({ open, panel, onEscape: close });

watch(
  open,
  (isOpen) => {
    if (isOpen) {
      updateViewport();
      window.addEventListener('resize', updateViewport);
    } else {
      window.removeEventListener('resize', updateViewport);
    }
  },
  { immediate: true },
);
onBeforeUnmount(() => window.removeEventListener('resize', updateViewport));
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      ref="panel"
      class="qr-full-screen"
      role="dialog"
      aria-modal="true"
      :aria-label="copy.shareQrDialog"
      @click="close"
    >
      <IconButton class="qr-full-screen__close" :label="copy.close" icon="close" @click="close" />
      <QrCode :text="text" :label="copy.shareQrFullScreen" :size="qrSizePx" @expand="close" />
    </div>
  </Teleport>
</template>

<style scoped>
/* PLAN §8.6 #9: white with black controls in both themes, so it uses the QR colours. */
.qr-full-screen {
  position: fixed;
  inset: 0;
  z-index: var(--z-popover);
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-qr-light);
  color: var(--color-qr-dark);
}

.qr-full-screen__close {
  position: absolute;
  top: calc(var(--space-8) + env(safe-area-inset-top));
  right: calc(var(--space-8) + env(safe-area-inset-right));
  color: var(--color-qr-dark);
}
</style>
