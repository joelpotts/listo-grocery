<script setup lang="ts">
import { computed, useId } from 'vue';

import AppButton from '@/components/AppButton.vue';
import { copy } from '@/domain/copy';
import type { ImportChoice } from '@/domain/types';
import type { ImportClash } from '@/sharing/importer';

type ImportKind = 'list' | 'section' | 'subsection';

interface Props {
  kind: ImportKind;
  /** The record the import clashes with; null shows the single no-clash button. */
  clash: ImportClash | null;
  /** The real "(2)" name Keep both would save under. */
  keepBothName: string;
  /** The target section of a subsection import: the clash line names it. */
  sectionName?: string;
  /** Pending lookup, or an import running. */
  disabled?: boolean;
}

const {
  kind,
  clash,
  keepBothName,
  sectionName = undefined,
  disabled = false,
} = defineProps<Props>();

const emit = defineEmits<{ choose: [choice: ImportChoice] }>();

const idPrefix = useId();

const newLabel = computed(() => {
  if (kind === 'list') {
    return copy.importSaveAsNewList;
  }
  return kind === 'section' ? copy.importAddToLibrary : copy.importAdd;
});

interface ChoiceRow {
  choice: ImportChoice;
  label: string;
  text: string;
  variant: 'secondary' | 'danger';
}

const rows = computed<ChoiceRow[]>(() => {
  if (clash === null) {
    return [];
  }
  return [
    {
      choice: 'merge',
      label: copy.importMerge,
      text: copy.importMergeText(clash.name),
      variant: 'secondary',
    },
    {
      choice: 'replace',
      label: copy.importReplace,
      text: copy.importReplaceText(clash.name),
      variant: 'danger',
    },
    {
      choice: 'keepBoth',
      label: copy.importKeepBoth,
      text: copy.importKeepBothText(kind, keepBothName),
      variant: 'secondary',
    },
  ];
});
</script>

<template>
  <div class="import-choices">
    <AppButton
      v-if="clash === null"
      variant="primary"
      size="lg"
      :disabled="disabled"
      @click="emit('choose', 'new')"
    >
      {{ newLabel }}
    </AppButton>
    <template v-else>
      <p class="import-choices__clash">{{ copy.importClashLine(kind, clash.name, sectionName) }}</p>
      <div v-for="row in rows" :key="row.choice" class="import-choices__row">
        <AppButton
          :variant="row.variant"
          :disabled="disabled"
          :aria-describedby="`${idPrefix}-${row.choice}`"
          @click="emit('choose', row.choice)"
        >
          {{ row.label }}
        </AppButton>
        <p :id="`${idPrefix}-${row.choice}`" class="import-choices__text">{{ row.text }}</p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.import-choices {
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
}

.import-choices__clash {
  margin: 0;
  color: var(--color-text);
  font: var(--type-card-title);
}

.import-choices__row {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-4);
}

.import-choices__text {
  margin: 0;
  color: var(--color-text-muted);
  font: var(--type-secondary);
}
</style>
