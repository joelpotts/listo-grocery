<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import AppButton from '@/components/AppButton.vue';
import AppIcon from '@/components/AppIcon.vue';
import AppSheet from '@/components/AppSheet.vue';
import QrCode from '@/components/QrCode.vue';
import QrFullScreen from '@/components/sharing/QrFullScreen.vue';
import { useClipboard } from '@/composables/useClipboard';
import { useShare } from '@/composables/useShare';
import { useShareEnvelopes } from '@/composables/useShareEnvelopes';
import { useToast } from '@/composables/useToast';
import { copy } from '@/domain/copy';
import { formatContents, formatItemCount } from '@/domain/format';
import { downloadFile } from '@/sharing/downloadFile';
import { buildShareLink, encodeEnvelope, shareFileName, shareMode } from '@/sharing/encode';
import { countEnvelope } from '@/sharing/shareSummary';
import type { ShareTarget } from '@/sharing/shareTarget';

interface Props {
  open: boolean;
  target: ShareTarget | null;
}

const { open, target } = defineProps<Props>();

const emit = defineEmits<{ 'update:open': [value: boolean]; close: [] }>();

const toast = useToast();
const clipboard = useClipboard();
const { canShare, canShareFiles, share } = useShare();

const onlyUnticked = ref(true);
const isQrFullScreen = ref(false);

const loaded = useShareEnvelopes(
  () => open,
  () => target,
  () => emit('update:open', false),
);

const envelope = computed(() => {
  if (loaded.value === null) {
    return null;
  }
  return onlyUnticked.value ? loaded.value.unticked : loaded.value.all;
});
const counts = computed(() => (envelope.value === null ? null : countEnvelope(envelope.value)));
const isEmpty = computed(() => counts.value !== null && counts.value.items === 0);
const link = computed(() =>
  envelope.value === null || isEmpty.value ? '' : buildShareLink(encodeEnvelope(envelope.value)),
);
const mode = computed(() => shareMode(link.value.length));
const name = computed(() => loaded.value?.name ?? '');

const title = computed(() =>
  loaded.value === null ? copy.menuShare : copy.shareTitle(name.value),
);
const summary = computed(() => {
  if (counts.value === null) {
    return '';
  }
  return target?.kind === 'section'
    ? formatContents(counts.value)
    : formatItemCount(counts.value.items);
});
const showsQr = computed(() => mode.value === 'all');
const showsShare = computed(() => canShare.value && mode.value !== 'fileOnly');
const showsCopy = computed(() => mode.value !== 'fileOnly');
const sizeText = computed(() => {
  if (mode.value === 'noQr') {
    return copy.shareTooLargeForQr;
  }
  return mode.value === 'fileOnly' ? copy.shareTooLargeForLink : '';
});
/** Exactly one button is primary: the first one shown. */
const primary = computed<'share' | 'copy' | 'file'>(() => {
  if (showsShare.value) {
    return 'share';
  }
  return showsCopy.value ? 'copy' : 'file';
});

// The checkbox is on each time the sheet opens for a target.
watch(loaded, () => {
  onlyUnticked.value = true;
  isQrFullScreen.value = false;
});

function warnInDev(message: string): void {
  if (import.meta.env.DEV) {
    console.warn(message);
  }
}

function handleOpenChange(value: boolean): void {
  emit('update:open', value);
}

async function handleShare(): Promise<void> {
  const outcome = await share({
    title: copy.shareSystemTitle(name.value),
    text: copy.shareSystemText(name.value),
    url: link.value,
  });
  if (outcome === 'failed') {
    warnInDev('ShareSheet: the system share sheet failed');
  }
}

async function handleCopy(): Promise<void> {
  if (await clipboard.write(link.value)) {
    toast.show({ message: copy.shareLinkCopied });
  } else {
    warnInDev('ShareSheet: could not copy the link');
  }
}

async function handleSaveFile(): Promise<void> {
  if (envelope.value === null) {
    return;
  }
  const json = JSON.stringify(envelope.value, null, 2);
  const file = new File([json], shareFileName(name.value), { type: 'application/json' });
  if (!canShareFiles([file])) {
    downloadFile(file);
    return;
  }
  const outcome = await share({ files: [file], title: copy.shareSystemTitle(name.value) });
  if (outcome === 'failed') {
    warnInDev('ShareSheet: could not share the file');
  }
}
</script>

<template>
  <AppSheet :open="open" :title="title" @update:open="handleOpenChange" @close="emit('close')">
    <template v-if="loaded !== null">
      <p v-if="!isEmpty" class="share-sheet__summary">{{ summary }}</p>
      <label v-if="loaded.hasTickedItems" class="share-sheet__check">
        <input v-model="onlyUnticked" type="checkbox" class="share-sheet__checkbox" />
        {{ copy.shareOnlyUnticked }}
      </label>
      <p v-if="isEmpty" class="share-sheet__note">{{ copy.shareNothing }}</p>
      <template v-else>
        <div v-if="showsQr" class="share-sheet__qr">
          <QrCode :text="link" :label="copy.shareQrFullScreen" @expand="isQrFullScreen = true" />
        </div>
        <p v-if="sizeText !== ''" class="share-sheet__note">{{ sizeText }}</p>
        <div class="share-sheet__actions">
          <AppButton
            v-if="showsShare"
            :variant="primary === 'share' ? 'primary' : 'secondary'"
            size="lg"
            @click="handleShare"
          >
            <template #icon><AppIcon name="share" /></template>
            {{ copy.shareButton }}
          </AppButton>
          <AppButton
            v-if="showsCopy"
            :variant="primary === 'copy' ? 'primary' : 'secondary'"
            size="lg"
            @click="handleCopy"
          >
            <template #icon><AppIcon name="copy" /></template>
            {{ copy.shareCopyLink }}
          </AppButton>
          <AppButton
            :variant="primary === 'file' ? 'primary' : 'secondary'"
            size="lg"
            @click="handleSaveFile"
          >
            <template #icon><AppIcon name="file" /></template>
            {{ copy.shareSaveFile }}
          </AppButton>
        </div>
      </template>
    </template>
  </AppSheet>
  <QrFullScreen v-model:open="isQrFullScreen" :text="link" />
</template>

<style scoped>
.share-sheet__summary,
.share-sheet__note {
  margin: 0;
  color: var(--color-text-muted);
  font: var(--type-secondary);
}

.share-sheet__check {
  display: flex;
  align-items: center;
  gap: var(--space-12);
  min-height: var(--tap-min);
  font: var(--type-body);
}

.share-sheet__checkbox {
  flex: none;
  width: 24px;
  height: 24px;
  margin: 0;
  accent-color: var(--color-accent);
}

.share-sheet__qr {
  display: flex;
  justify-content: center;
}

.share-sheet__actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
}
</style>
