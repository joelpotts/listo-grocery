<script setup lang="ts">
import { toDataURL } from 'qrcode';
import { computed, ref, watch } from 'vue';

/** The QR is always black on white, in both themes (PLAN §8.2); `qrcode` needs plain strings. */
const QR_DARK = '#000000';
const QR_LIGHT = '#FFFFFF';
/** Rendered once at this width so the image stays sharp at any displayed size. */
const QR_RENDER_WIDTH_PX = 640;
/** Modules of quiet zone around the code. */
const QR_MARGIN_MODULES = 4;
const MAX_WIDTH_PX = 320;

interface Props {
  /** What the code encodes. */
  text: string;
  /** The accessible name of the button around the code. */
  label: string;
  /** Displayed side in CSS px; without it the code fills its container up to 320 px. */
  size?: number;
}

const { text, label, size = undefined } = defineProps<Props>();

const emit = defineEmits<{ expand: [] }>();

const imageUrl = ref<string | null>(null);

const boxStyle = computed(() =>
  size === undefined
    ? { width: '100%', maxWidth: `${MAX_WIDTH_PX}px`, aspectRatio: '1' }
    : { width: `${size}px`, height: `${size}px` },
);

async function render(value: string): Promise<void> {
  try {
    const url = await toDataURL(value, {
      errorCorrectionLevel: 'M',
      margin: QR_MARGIN_MODULES,
      width: QR_RENDER_WIDTH_PX,
      color: { dark: QR_DARK, light: QR_LIGHT },
    });
    if (value === text) {
      imageUrl.value = url;
    }
  } catch (error) {
    imageUrl.value = null;
    if (import.meta.env.DEV) {
      console.warn('QrCode: could not render', error);
    }
  }
}

watch(() => text, render, { immediate: true });
</script>

<template>
  <button
    type="button"
    class="qr-code"
    :style="boxStyle"
    :aria-label="label"
    @click="emit('expand')"
  >
    <img v-if="imageUrl !== null" class="qr-code__image" :src="imageUrl" alt="" />
  </button>
</template>

<style scoped>
.qr-code {
  display: block;
  padding: 0;
  border: 0;
  border-radius: var(--radius-card);
  background: var(--color-qr-light);
  cursor: pointer;
  overflow: hidden;
}

.qr-code__image {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
