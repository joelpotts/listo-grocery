<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from 'vue';

import AppButton from '@/components/AppButton.vue';
import AppSheet from '@/components/AppSheet.vue';
import QuantityStepper from '@/components/QuantityStepper.vue';
import TextArea from '@/components/TextArea.vue';
import TextField from '@/components/TextField.vue';
import { deleteListItem, updateListItem } from '@/db/listsRepo';
import type { Snapshot } from '@/db/snapshots';
import { copy } from '@/domain/copy';
import { sourcePath } from '@/domain/format';
import type { ListItem } from '@/domain/types';
import { MAX_NAME_LENGTH, MAX_NOTE_LENGTH } from '@/domain/validation';

interface Props {
  open: boolean;
  item: ListItem | null;
}

const { open, item } = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  deleted: [snapshot: Snapshot, name: string];
}>();

const name = ref('');
const note = ref('');
const quantity = ref(1);
const nameError = ref<string | undefined>(undefined);
const nameField = useTemplateRef<InstanceType<typeof TextField>>('nameField');
const sourcesId = useId();
const quantityId = useId();

const sourcePaths = computed(() => (item?.sources ?? []).map(sourcePath));
const hasChanges = computed(
  () =>
    item !== null &&
    (name.value.trim() !== item.name ||
      note.value.trim() !== (item.note ?? '') ||
      quantity.value !== item.quantity),
);

// The fields load from the item each time the sheet opens (PLAN §7.5.3).
watch(
  () => open,
  (isOpen) => {
    if (isOpen && item !== null) {
      name.value = item.name;
      note.value = item.note ?? '';
      quantity.value = item.quantity;
      nameError.value = undefined;
    }
  },
  { immediate: true },
);

watch(name, () => {
  nameError.value = undefined;
});

function close(): void {
  emit('update:open', false);
}

async function handleSave(): Promise<void> {
  if (item === null) {
    return;
  }
  if (!hasChanges.value) {
    close();
    return;
  }
  const result = await updateListItem(item.id, {
    name: name.value,
    note: note.value,
    quantity: quantity.value,
  });
  if (!result.ok) {
    nameError.value = result.error.message;
    nameField.value?.focus();
    return;
  }
  close();
}

async function handleDelete(): Promise<void> {
  if (item === null) {
    return;
  }
  const snapshot = await deleteListItem(item.id);
  emit('deleted', snapshot, item.name);
  close();
}
</script>

<template>
  <AppSheet :open="open" :title="copy.editItemTitle" @update:open="emit('update:open', $event)">
    <TextField
      ref="nameField"
      v-model="name"
      :label="copy.fieldName"
      :maxlength="MAX_NAME_LENGTH"
      :error="nameError"
      autofocus
      @enter="handleSave"
    />
    <TextArea v-model="note" :label="copy.fieldNote" :maxlength="MAX_NOTE_LENGTH" />
    <div
      class="item-edit-sheet__group item-edit-sheet__group--row"
      role="group"
      :aria-labelledby="quantityId"
    >
      <span :id="quantityId" class="item-edit-sheet__label">{{ copy.fieldQuantity }}</span>
      <QuantityStepper v-model="quantity" :item-name="item?.name ?? ''" />
    </div>
    <div class="item-edit-sheet__group">
      <span :id="sourcesId" class="item-edit-sheet__label">{{ copy.fieldSources }}</span>
      <ul
        v-if="sourcePaths.length > 0"
        class="item-edit-sheet__sources"
        :aria-labelledby="sourcesId"
      >
        <li v-for="path in sourcePaths" :key="path">{{ path }}</li>
      </ul>
      <p v-else class="item-edit-sheet__sources">{{ copy.addedByHand }}</p>
    </div>
    <template #footer-start>
      <AppButton variant="danger" @click="handleDelete">{{ copy.delete }}</AppButton>
    </template>
    <template #footer>
      <AppButton variant="primary" @click="handleSave">{{ copy.save }}</AppButton>
    </template>
  </AppSheet>
</template>

<style scoped>
.item-edit-sheet__group {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.item-edit-sheet__group--row {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}

.item-edit-sheet__label {
  font: var(--type-secondary);
  font-weight: 600;
}

.item-edit-sheet__sources {
  margin: 0;
  padding: 0;
  color: var(--color-text-muted);
  font: var(--type-secondary);
  list-style: none;
}
</style>
