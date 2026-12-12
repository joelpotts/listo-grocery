<script setup lang="ts">
import { useId } from 'vue';

import FieldShell from '@/components/FieldShell.vue';
import TextField from '@/components/TextField.vue';
import { copy } from '@/domain/copy';
import { MAX_NAME_LENGTH } from '@/domain/validation';
import { NEW_SECTION_VALUE } from '@/components/import/subsectionTarget';

interface Props {
  sections: readonly { id: string; name: string }[];
  disabled?: boolean;
  /** Shown under the Name field of "New section…". */
  nameError?: string;
}

const { sections, disabled = false, nameError = undefined } = defineProps<Props>();

/** A section id, or `NEW_SECTION_VALUE`. */
const selection = defineModel<string>('selection', { required: true });
const newName = defineModel<string>('newName', { required: true });

const selectId = useId();
const selectErrorId = useId();
</script>

<template>
  <div class="subsection-target">
    <FieldShell :control-id="selectId" :label="copy.importAddToSection" :error-id="selectErrorId">
      <select
        :id="selectId"
        v-model="selection"
        class="subsection-target__select"
        :disabled="disabled"
      >
        <option v-for="section in sections" :key="section.id" :value="section.id">
          {{ section.name }}
        </option>
        <option :value="NEW_SECTION_VALUE">{{ copy.importNewSection }}</option>
      </select>
    </FieldShell>
    <TextField
      v-if="selection === NEW_SECTION_VALUE"
      v-model="newName"
      :label="copy.nameLabel"
      :maxlength="MAX_NAME_LENGTH"
      :error="nameError"
    />
  </div>
</template>

<style scoped>
.subsection-target {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

.subsection-target__select {
  width: 100%;
  height: var(--field-height);
  padding: 0 var(--space-12);
  border: var(--border-width) solid var(--color-control);
  border-radius: var(--radius-control);
  background: var(--color-bg);
  color: var(--color-text);
  font: var(--type-body);
}
</style>
