<script setup lang="ts">
import { nextTick, ref, useTemplateRef, watch } from 'vue';

import AppButton from '@/components/AppButton.vue';
import AppSheet from '@/components/AppSheet.vue';
import TextArea from '@/components/TextArea.vue';
import TextField from '@/components/TextField.vue';
import { createSubsection, updateSubsection } from '@/db/libraryRepo';
import { copy } from '@/domain/copy';
import type { AppError, ID, Subsection } from '@/domain/types';
import { MAX_NAME_LENGTH, MAX_NOTE_LENGTH } from '@/domain/validation';

interface Props {
  /** The section a new subsection is added to. */
  sectionId: ID;
  /** The subsection being edited; none means a new subsection. */
  subsection?: Pick<Subsection, 'id' | 'name' | 'note'>;
}

const { sectionId, subsection = undefined } = defineProps<Props>();

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ saved: [subsection: Subsection, created: boolean] }>();

const name = ref('');
const note = ref('');
const nameError = ref<string | undefined>(undefined);
const noteError = ref<string | undefined>(undefined);
const isSaving = ref(false);
const nameField = useTemplateRef<InstanceType<typeof TextField>>('nameField');
const noteField = useTemplateRef<InstanceType<typeof TextArea>>('noteField');

function reset(): void {
  name.value = subsection?.name ?? '';
  note.value = subsection?.note ?? '';
  nameError.value = undefined;
  noteError.value = undefined;
}

function showError(error: AppError): void {
  // A subsection or section deleted elsewhere (`not_found`) has no message from the repo.
  const message = error.message === '' ? copy.sectionMissing : error.message;
  if (error.field === 'note') {
    noteError.value = message;
    void nextTick(() => noteField.value?.focus());
    return;
  }
  nameError.value = message;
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
      subsection === undefined
        ? await createSubsection(sectionId, input)
        : await updateSubsection(subsection.id, input);
    if (!result.ok) {
      showError(result.error);
      return;
    }
    open.value = false;
    emit('saved', result.value, subsection === undefined);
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
  <AppSheet
    v-model:open="open"
    :title="subsection === undefined ? copy.newSubsection : copy.editSubsection"
  >
    <div class="subsection-form">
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
        ref="noteField"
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
.subsection-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}
</style>
