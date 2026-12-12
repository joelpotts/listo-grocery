<script setup lang="ts">
import { nextTick, ref, useTemplateRef, watch } from 'vue';

import AppButton from '@/components/AppButton.vue';
import AppSheet from '@/components/AppSheet.vue';
import TextArea from '@/components/TextArea.vue';
import TextField from '@/components/TextField.vue';
import { createSection, updateSection } from '@/db/libraryRepo';
import { copy } from '@/domain/copy';
import type { AppError, Section } from '@/domain/types';
import { MAX_NAME_LENGTH, MAX_NOTE_LENGTH } from '@/domain/validation';

interface Props {
  /** The section being edited; none means a new section. */
  section?: Pick<Section, 'id' | 'name' | 'note'>;
}

const { section = undefined } = defineProps<Props>();

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ saved: [section: Section] }>();

const name = ref('');
const note = ref('');
const nameError = ref<string | undefined>(undefined);
const noteError = ref<string | undefined>(undefined);
const isSaving = ref(false);
const nameField = useTemplateRef<InstanceType<typeof TextField>>('nameField');

function reset(): void {
  name.value = section?.name ?? '';
  note.value = section?.note ?? '';
  nameError.value = undefined;
  noteError.value = undefined;
}

function showError(error: AppError): void {
  if (error.field === 'note') {
    noteError.value = error.message;
    return;
  }
  // A section deleted elsewhere (`not_found`) has no message from the repo.
  nameError.value = error.message === '' ? copy.sectionMissing : error.message;
  void nextTick(() => nameField.value?.focus());
}

async function handleSave(): Promise<void> {
  if (isSaving.value) {
    return;
  }
  isSaving.value = true;
  nameError.value = undefined;
  noteError.value = undefined;
  try {
    const input = { name: name.value, note: note.value };
    const result =
      section === undefined ? await createSection(input) : await updateSection(section.id, input);
    if (!result.ok) {
      showError(result.error);
      return;
    }
    open.value = false;
    emit('saved', result.value);
  } finally {
    isSaving.value = false;
  }
}

watch(
  open,
  (isOpen) => {
    if (isOpen) {
      reset();
    }
  },
  { immediate: true },
);
</script>

<template>
  <AppSheet v-model:open="open" :title="section === undefined ? copy.newSection : copy.editSection">
    <div class="section-form">
      <TextField
        ref="nameField"
        v-model="name"
        :label="copy.nameLabel"
        :maxlength="MAX_NAME_LENGTH"
        :error="nameError"
        autofocus
        @enter="handleSave"
      />
      <TextArea
        v-model="note"
        :label="copy.noteLabel"
        :maxlength="MAX_NOTE_LENGTH"
        :error="noteError"
      />
    </div>
    <template #footer>
      <AppButton variant="primary" :disabled="isSaving" @click="handleSave">
        {{ copy.save }}
      </AppButton>
    </template>
  </AppSheet>
</template>

<style scoped>
.section-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}
</style>
