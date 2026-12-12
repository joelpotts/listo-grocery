<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import AppButton from '@/components/AppButton.vue';
import PageHeader from '@/components/PageHeader.vue';
import { focusPageTitle } from '@/components/import/focusPageTitle';
import ImportChoices from '@/components/import/ImportChoices.vue';
import ImportContents from '@/components/import/ImportContents.vue';
import SubsectionTarget from '@/components/import/SubsectionTarget.vue';
import { NEW_SECTION_VALUE, newSectionNameError } from '@/components/import/subsectionTarget';
import { useClipboard } from '@/composables/useClipboard';
import { useImportClash } from '@/composables/useImportClash';
import { useImportRun } from '@/composables/useImportRun';
import { useLiveQuery } from '@/composables/useLiveQuery';
import { useStandalone } from '@/composables/useStandalone';
import { useToast } from '@/composables/useToast';
import { getSectionsWithCounts } from '@/db/libraryRepo';
import { copy } from '@/domain/copy';
import type { ImportChoice } from '@/domain/types';
import { formatContents, formatItemCount } from '@/domain/format';
import { buildShareLink } from '@/sharing/encode';
import type { Envelope } from '@/sharing/envelope';
import { countEnvelope } from '@/sharing/shareSummary';

interface Props {
  envelope: Envelope;
  /** The "1.<compressed>" code, for "Copy code for the installed app". */
  code: string | null;
  fromLink: boolean;
}

const { envelope, code, fromLink } = defineProps<Props>();

const emit = defineEmits<{ back: [] }>();

const isStandalone = useStandalone();
const clipboard = useClipboard();
const toast = useToast();
const { isImporting, run } = useImportRun();

// The iOS caveat (PLAN §9.7): a link opened outside the installed app offers to copy the code first.
const hasChosenImportHere = ref(false);
const showsCaveat = computed(() => fromLink && !isStandalone.value && !hasChosenImportHere.value);

const isSubsection = computed(() => envelope.t === 'subsection');
const sections = useLiveQuery(() => getSectionsWithCounts());
const selection = ref<string | null>(null);
const newSectionName = ref(envelope.t === 'subsection' ? envelope.d.n : '');
const isNameErrorShown = ref(false);

const effectiveSelection = computed(
  () => selection.value ?? sections.value?.[0]?.id ?? NEW_SECTION_VALUE,
);
const selectionModel = computed({
  get: () => effectiveSelection.value,
  set: (value: string) => {
    selection.value = value;
  },
});
const targetSectionId = computed(() =>
  isSubsection.value && effectiveSelection.value !== NEW_SECTION_VALUE
    ? effectiveSelection.value
    : undefined,
);
const targetSectionName = computed(
  () => sections.value?.find((section) => section.id === targetSectionId.value)?.name,
);
const nameError = computed(() =>
  isNameErrorShown.value
    ? newSectionNameError(newSectionName.value, sectionNames.value)
    : undefined,
);
const sectionNames = computed(() => sections.value?.map((section) => section.name) ?? []);

const { clash, keepBothName, isPending, refresh } = useImportClash(
  computed(() => envelope),
  targetSectionId,
);
const isLocked = computed(
  () =>
    isImporting.value || isPending.value || (isSubsection.value && sections.value === undefined),
);

const counts = computed(() =>
  envelope.t === 'section'
    ? formatContents(countEnvelope(envelope))
    : formatItemCount(countEnvelope(envelope).items),
);

async function handleChoose(choice: ImportChoice): Promise<void> {
  const base = { envelope, choice, clash: clash.value };
  if (!isSubsection.value) {
    await finish(await run(base));
    return;
  }
  if (effectiveSelection.value !== NEW_SECTION_VALUE) {
    await finish(await run({ ...base, target: { sectionId: effectiveSelection.value } }));
    return;
  }
  isNameErrorShown.value = true;
  if (nameError.value !== undefined) {
    return;
  }
  await finish(await run({ ...base, target: { newSectionName: newSectionName.value.trim() } }));
}

/** After a failed import the clash may have changed, so look it up again. */
async function finish(isSaved: boolean): Promise<void> {
  if (!isSaved) {
    await refresh();
  }
}

function handleBack(): void {
  if (!isImporting.value) {
    emit('back');
  }
}

async function handleCopyCode(): Promise<void> {
  if (code !== null && (await clipboard.write(buildShareLink(code)))) {
    toast.show({ message: copy.importCodeCopied });
  }
}

onMounted(() => {
  void focusPageTitle();
});
</script>

<template>
  <div class="import-preview">
    <PageHeader
      :title="envelope.d.n"
      :eyebrow="copy.importTypeLabel[envelope.t]"
      :meta="counts"
      show-back
      :back-label="copy.back"
      in-page
      @back="handleBack"
    />
    <ImportContents :envelope="envelope" :is-collapsed="clash !== null" />

    <div v-if="showsCaveat" class="import-preview__caveat">
      <p class="import-preview__hint">{{ copy.importHereHint }}</p>
      <AppButton variant="primary" size="lg" @click="hasChosenImportHere = true">
        {{ copy.importHere }}
      </AppButton>
      <AppButton @click="handleCopyCode">{{ copy.importCopyCode }}</AppButton>
    </div>
    <div v-else class="import-preview__choices">
      <SubsectionTarget
        v-if="isSubsection && sections !== undefined"
        v-model:selection="selectionModel"
        v-model:new-name="newSectionName"
        :sections="sections"
        :disabled="isImporting"
        :name-error="nameError"
      />
      <ImportChoices
        :kind="envelope.t"
        :clash="clash"
        :keep-both-name="keepBothName"
        :section-name="targetSectionName"
        :disabled="isLocked"
        @choose="handleChoose"
      />
    </div>
  </div>
</template>

<style scoped>
.import-preview {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
  max-width: var(--content-max);
}

.import-preview :deep(.page-header) {
  margin-bottom: 0;
}

.import-preview__caveat,
.import-preview__choices {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

.import-preview__hint {
  margin: 0;
  color: var(--color-text-muted);
  font: var(--type-secondary);
}
</style>
