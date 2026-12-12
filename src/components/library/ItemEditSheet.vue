<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue';

import AppButton from '@/components/AppButton.vue';
import AppSheet from '@/components/AppSheet.vue';
import FieldShell from '@/components/FieldShell.vue';
import TextArea from '@/components/TextArea.vue';
import TextField from '@/components/TextField.vue';
import { deleteItem, moveItem, updateItem } from '@/db/libraryRepo';
import type { Snapshot } from '@/db/snapshots';
import { copy } from '@/domain/copy';
import type { AppError, Container, LibraryItem } from '@/domain/types';
import { MAX_NAME_LENGTH, MAX_NOTE_LENGTH, validateName } from '@/domain/validation';

/** One option of Move to…: the container, its "Dinner › Risotto" path and its own name. */
export interface ContainerOption {
  container: Container;
  label: string;
  /** The subsection name, else the section name (used in the "Moved Rice to Pasta" toast). */
  name: string;
}

interface Props {
  item: LibraryItem;
  containers: readonly ContainerOption[];
}

const { item, containers } = defineProps<Props>();

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{
  /** `itemName` is the name as saved (the new one when it was renamed in the same Save). */
  moved: [snapshot: Snapshot, target: Container, targetName: string, itemName: string];
  deleted: [snapshot: Snapshot];
}>();

const selectId = useId();
const selectErrorId = useId();
const name = ref('');
const note = ref('');
const targetKey = ref('');
const nameError = ref<string | undefined>(undefined);
const targetError = ref<string | undefined>(undefined);
const isBusy = ref(false);
const nameField = useTemplateRef<InstanceType<typeof TextField>>('nameField');

function keyOf(container: Container): string {
  return `${container.sectionId}/${container.subsectionId ?? ''}`;
}

const options = computed(() =>
  containers.map((option) => ({ key: keyOf(option.container), ...option })),
);
const currentKey = computed(() => keyOf(item));

function reset(): void {
  name.value = item.name;
  note.value = item.note ?? '';
  targetKey.value = currentKey.value;
  nameError.value = undefined;
  targetError.value = undefined;
}

function showError(error: AppError, field: 'name' | 'target'): void {
  const message = error.message === '' ? copy.sectionMissing : error.message;
  if (error.code === 'required' || field === 'name') {
    nameError.value = message;
    void nextTick(() => nameField.value?.focus());
    return;
  }
  targetError.value = message;
}

/** PLAN §7.3, D14: a move with a rename is one write; any error saves nothing. */
async function saveMove(target: ContainerOption): Promise<void> {
  const result = await moveItem(item.id, target.container, { name: name.value, note: note.value });
  if (!result.ok) {
    showError(result.error, 'target');
    return;
  }
  open.value = false;
  const savedName = validateName(name.value);
  emit(
    'moved',
    result.value,
    target.container,
    target.name,
    savedName.ok ? savedName.value : name.value,
  );
}

async function saveInPlace(): Promise<void> {
  const isChanged = name.value !== item.name || note.value !== (item.note ?? '');
  if (!isChanged) {
    open.value = false;
    return;
  }
  const result = await updateItem(item.id, { name: name.value, note: note.value });
  if (!result.ok) {
    showError(result.error, 'name');
    return;
  }
  open.value = false;
}

async function handleSave(): Promise<void> {
  if (isBusy.value) {
    return;
  }
  isBusy.value = true;
  nameError.value = undefined;
  targetError.value = undefined;
  try {
    const target = options.value.find((option) => option.key === targetKey.value);
    if (target !== undefined && targetKey.value !== currentKey.value) {
      await saveMove(target);
    } else {
      await saveInPlace();
    }
  } finally {
    isBusy.value = false;
  }
}

async function handleDelete(): Promise<void> {
  if (isBusy.value) {
    return;
  }
  isBusy.value = true;
  try {
    const snapshot = await deleteItem(item.id);
    open.value = false;
    emit('deleted', snapshot);
  } finally {
    isBusy.value = false;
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
  <AppSheet v-model:open="open" :title="copy.editItem">
    <div class="item-edit">
      <TextField
        ref="nameField"
        v-model="name"
        :label="copy.nameLabel"
        :maxlength="MAX_NAME_LENGTH"
        :error="nameError"
        autofocus
        @enter="handleSave"
      />
      <TextArea v-model="note" :label="copy.noteLabel" :maxlength="MAX_NOTE_LENGTH" />
      <FieldShell
        :control-id="selectId"
        :label="copy.moveTo"
        :error="targetError"
        :error-id="selectErrorId"
      >
        <select
          :id="selectId"
          v-model="targetKey"
          class="item-edit__select"
          :class="{ 'item-edit__select--error': targetError }"
          :aria-invalid="targetError ? 'true' : undefined"
          :aria-describedby="targetError ? selectErrorId : undefined"
        >
          <option v-for="option in options" :key="option.key" :value="option.key">
            {{ option.label }}
          </option>
        </select>
      </FieldShell>
    </div>
    <template #footer-start>
      <AppButton variant="danger" :disabled="isBusy" @click="handleDelete">
        {{ copy.delete }}
      </AppButton>
    </template>
    <template #footer>
      <AppButton variant="primary" :disabled="isBusy" @click="handleSave">
        {{ copy.save }}
      </AppButton>
    </template>
  </AppSheet>
</template>

<style scoped>
.item-edit {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

.item-edit__select {
  width: 100%;
  height: var(--field-height);
  padding: 0 var(--space-12);
  border: var(--border-width) solid var(--color-control);
  border-radius: var(--radius-control);
  background: var(--color-bg);
  color: var(--color-text);
  font: var(--type-body);
}

.item-edit__select--error {
  border-color: var(--color-danger);
}
</style>
