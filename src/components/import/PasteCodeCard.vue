<script setup lang="ts">
import { computed, ref } from 'vue';

import AppButton from '@/components/AppButton.vue';
import TextArea from '@/components/TextArea.vue';
import { useClipboard } from '@/composables/useClipboard';
import { copy } from '@/domain/copy';
import { MAX_CODE_LENGTH } from '@/sharing/decode';
import { useImportSessionStore } from '@/stores/importSession';

/**
 * Room for a code over its limit plus the message around it, so an oversized code reaches
 * `decodeCode` and gets the "too large" text instead of being cut by the field.
 */
const MAX_PASTE_LENGTH = 2 * MAX_CODE_LENGTH;

const emit = defineEmits<{ submit: [text: string] }>();

const session = useImportSessionStore();
const clipboard = useClipboard();

const text = ref('');
const canContinue = computed(() => text.value.trim() !== '');
// Only an error of the paste slot belongs under the field.
const pasteError = computed(() =>
  session.error?.slot === 'paste' ? session.error.message : undefined,
);

function handleInput(): void {
  if (session.error?.slot === 'paste') {
    session.clearError();
  }
}

async function handlePaste(): Promise<void> {
  session.clearError();
  const pasted = await clipboard.read();
  if (pasted !== null) {
    text.value = pasted;
  }
}

function handleContinue(): void {
  session.clearError();
  emit('submit', text.value);
}
</script>

<template>
  <section class="paste-card">
    <TextArea
      v-model="text"
      :label="copy.importPasteLabel"
      :maxlength="MAX_PASTE_LENGTH"
      :error="pasteError"
      @update:model-value="handleInput"
    />
    <div class="paste-card__actions">
      <AppButton v-if="clipboard.canRead.value" @click="handlePaste">
        {{ copy.importPaste }}
      </AppButton>
      <AppButton variant="primary" :disabled="!canContinue" @click="handleContinue">
        {{ copy.importContinue }}
      </AppButton>
    </div>
  </section>
</template>

<style scoped>
.paste-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
  padding: var(--space-16);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
}

/* A character counter makes no sense for a pasted code. */
.paste-card :deep(.text-field__counter) {
  display: none;
}

.paste-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-8);
}
</style>
