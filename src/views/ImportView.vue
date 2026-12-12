<script setup lang="ts">
import { onMounted, onUnmounted, ref, useTemplateRef } from 'vue';

import AppButton from '@/components/AppButton.vue';
import AppIcon from '@/components/AppIcon.vue';
import PageHeader from '@/components/PageHeader.vue';
import { focusPageHeading } from '@/composables/focusPageHeading';
import BackupPreviewPage from '@/components/import/BackupPreviewPage.vue';
import ImportPreviewPage from '@/components/import/ImportPreviewPage.vue';
import PasteCodeCard from '@/components/import/PasteCodeCard.vue';
import QrScanCard from '@/components/import/QrScanCard.vue';
import QrUploadCard from '@/components/import/QrUploadCard.vue';
import { useBreakpoints } from '@/composables/useBreakpoints';
import { useImportFile } from '@/composables/useImportFile';
import { copy } from '@/domain/copy';
import { hasCamera, scanImage } from '@/import/qrScanner';
import { MAX_CODE_LENGTH, decodeCode, extractCode } from '@/sharing/decode';
import { toImportErrorKind, useImportSessionStore } from '@/stores/importSession';

const session = useImportSessionStore();
const { isWide } = useBreakpoints();
const { importFile } = useImportFile();
const fileInput = useTemplateRef<HTMLInputElement>('fileInput');
// Lasts until the page is left; the next visit tries the camera again.
const isCameraUnavailable = ref(false);
let isLeft = false;

/** Decodes a code and shows its preview, or the error in `slot`. */
function openCode(code: string, options: { fromLink: boolean; slot: 'paste' | 'alert' }): void {
  const decoded = decodeCode(code);
  if (decoded.ok) {
    session.showPreview(decoded.value, code, { fromLink: options.fromLink });
  } else {
    session.showError(toImportErrorKind(decoded.error.code), options.slot);
  }
}

/** Every text read from a QR code, by camera or picture, ends up here (PLAN §9.7). */
function handleQrText(text: string): void {
  if (text.length > MAX_CODE_LENGTH) {
    session.showError('too_large', 'alert');
    return;
  }
  const code = extractCode(text);
  if (code === null) {
    session.showError('notListoQr', 'alert');
    return;
  }
  openCode(code, { fromLink: false, slot: 'alert' });
}

async function handleQrImage(file: File): Promise<void> {
  let text: string;
  try {
    text = await scanImage(file);
  } catch {
    text = '';
  }
  // A picture read after the page was left must not leave a preview for the next visit.
  if (isLeft) {
    return;
  }
  if (text === '') {
    session.showError('noQrFound', 'alert');
    return;
  }
  handleQrText(text);
}

async function checkCamera(): Promise<void> {
  if (!(await hasCamera()) && !isLeft) {
    isCameraUnavailable.value = true;
  }
}

function handleContinue(text: string): void {
  const code = extractCode(text);
  if (code === null) {
    session.showError('unreadable', 'paste');
    return;
  }
  openCode(code, { fromLink: false, slot: 'paste' });
}

function handleChooseFileClick(): void {
  session.clearError();
  fileInput.value?.click();
}

async function handleFileInputChange(): Promise<void> {
  const input = fileInput.value;
  const file = input?.files?.[0];
  if (input === null || file === undefined) {
    return;
  }
  // Reset first, so choosing the same file again fires `change`.
  input.value = '';
  await importFile(file);
}

/** PLAN §9.7: a link carries its code in the hash; it is cleared at once, keeping Router's state. */
function handleHash(): void {
  const code = extractCode(window.location.hash);
  if (code === null) {
    return;
  }
  window.history.replaceState(window.history.state, '', '/import');
  session.reset();
  openCode(code, { fromLink: true, slot: 'alert' });
}

function handleBack(): void {
  session.reset();
  void focusPageHeading();
}

onMounted(() => {
  handleHash();
  window.addEventListener('hashchange', handleHash);
  void checkCamera();
});
onUnmounted(() => {
  isLeft = true;
  window.removeEventListener('hashchange', handleHash);
  session.reset();
});
</script>

<template>
  <BackupPreviewPage v-if="session.backup !== null" :backup="session.backup" @back="handleBack" />
  <ImportPreviewPage
    v-else-if="session.envelope !== null"
    :key="session.code ?? session.envelope.d.n"
    :envelope="session.envelope"
    :code="session.code"
    :from-link="session.fromLink"
    @back="handleBack"
  />
  <div v-else class="import-view">
    <PageHeader :title="copy.importTitle">
      <template v-if="isWide" #actions>
        <AppButton @click="handleChooseFileClick">{{ copy.importChooseFile }}</AppButton>
      </template>
    </PageHeader>

    <div class="import-view__cards">
      <QrScanCard
        :is-camera-unavailable="isCameraUnavailable"
        @scan="session.clearError()"
        @result="handleQrText"
        @camera-error="isCameraUnavailable = true"
      />
      <QrUploadCard @choose="session.clearError()" @pick="handleQrImage" />
      <PasteCodeCard @submit="handleContinue" />
    </div>
    <AppButton v-if="!isWide" class="import-view__file" @click="handleChooseFileClick">
      {{ copy.importChooseFile }}
    </AppButton>
    <p v-if="session.error?.slot === 'alert'" class="import-view__alert" role="alert">
      <AppIcon name="error" />
      <span>{{ session.error.message }}</span>
    </p>
    <input
      ref="fileInput"
      class="visually-hidden"
      type="file"
      accept=".json,application/json"
      tabindex="-1"
      aria-hidden="true"
      @change="handleFileInputChange"
    />
  </div>
</template>

<style scoped>
.import-view {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

.import-view__file {
  align-self: flex-start;
}

.import-view__cards {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

.import-view__alert {
  display: flex;
  align-items: flex-start;
  gap: var(--space-8);
  margin: 0;
  color: var(--color-danger);
  font: var(--type-secondary);
}

.import-view__alert :deep(svg) {
  flex: none;
}

/* From 1024 px the ways in sit side by side, scanner first. */
@media (min-width: 64rem) {
  .import-view__cards {
    flex-direction: row;
    align-items: flex-start;
  }

  .import-view__cards > * {
    flex: 1;
  }
}
</style>
