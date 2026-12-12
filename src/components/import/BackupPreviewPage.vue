<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import AppButton from '@/components/AppButton.vue';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import PageHeader from '@/components/PageHeader.vue';
import { focusPageHeading } from '@/composables/focusPageHeading';
import { useBackupExport } from '@/composables/useBackupExport';
import { useToast } from '@/composables/useToast';
import { countBackup, mergeBackup, replaceAllData } from '@/db/backup';
import type { Backup } from '@/db/backup';
import { countData } from '@/db/maintenance';
import type { DataCounts } from '@/db/maintenance';
import { copy } from '@/domain/copy';
import { backupSummary } from '@/domain/format';

interface Props {
  backup: Backup;
}

const { backup } = defineProps<Props>();

const emit = defineEmits<{ back: [] }>();

const router = useRouter();
const toast = useToast();
const { exportBackup } = useBackupExport();

const summary = computed(() => backupSummary(backup.exportedAt, countBackup(backup)));
const isConfirmOpen = ref(false);
const currentCounts = ref<DataCounts>({ sections: 0, lists: 0 });
const isRunning = ref(false);

/** PLAN §10.4 step 1: the dialog says what the current data is before anything is deleted. */
async function handleReplaceClick(): Promise<void> {
  currentCounts.value = await countData();
  isConfirmOpen.value = true;
}

/** Steps 2 to 4: save the current data first (inside `replaceAllData`), replace, leave. */
async function handleConfirmReplace(): Promise<void> {
  isRunning.value = true;
  try {
    const outcome = await replaceAllData(backup, () => exportBackup({ silent: true }));
    if (outcome === 'backupFailed') {
      toast.show({ message: copy.replaceNotDone });
      return;
    }
    await router.push('/');
    toast.show({ message: copy.backupRestored });
  } catch {
    // The transaction failed and every table is unchanged.
    toast.show({ message: copy.replaceNotDone });
  } finally {
    isRunning.value = false;
  }
}

async function handleMerge(): Promise<void> {
  isRunning.value = true;
  try {
    await mergeBackup(backup);
    await router.push('/');
    toast.show({ message: copy.backupMerged });
  } catch {
    toast.show({ message: copy.mergeBackupFailed });
  } finally {
    isRunning.value = false;
  }
}

function handleBack(): void {
  if (!isRunning.value) {
    emit('back');
  }
}

onMounted(() => {
  void focusPageHeading();
});
</script>

<template>
  <div class="backup-preview">
    <PageHeader
      :title="copy.restoreBackupTitle"
      :eyebrow="copy.backupTypeLabel"
      :meta="summary"
      show-back
      :back-label="copy.back"
      in-page
      @back="handleBack"
    />
    <div class="backup-preview__choices">
      <AppButton variant="danger" :disabled="isRunning" @click="handleReplaceClick">
        {{ copy.replaceAllMyData }}
      </AppButton>
      <AppButton :disabled="isRunning" @click="handleMerge">{{ copy.mergeBackupButton }}</AppButton>
    </div>
    <ConfirmDialog
      v-model:open="isConfirmOpen"
      :title="copy.replaceAllDataTitle"
      :message="copy.replaceConfirm(currentCounts)"
      :confirm-label="copy.replaceConfirmButton"
      danger
      @confirm="handleConfirmReplace"
    />
  </div>
</template>

<style scoped>
.backup-preview {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
  max-width: var(--content-max);
}

.backup-preview :deep(.page-header) {
  margin-bottom: 0;
}

.backup-preview__choices {
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
}
</style>
