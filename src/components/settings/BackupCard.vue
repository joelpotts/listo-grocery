<script setup lang="ts">
import { onBeforeUnmount, useTemplateRef } from 'vue';
import { useRouter } from 'vue-router';

import AppButton from '@/components/AppButton.vue';
import SettingsCard from '@/components/settings/SettingsCard.vue';
import { useBackupExport } from '@/composables/useBackupExport';
import { useImportFile } from '@/composables/useImportFile';
import { useMeta } from '@/composables/useMeta';
import { copy } from '@/domain/copy';
import { formatDate } from '@/domain/format';

const { exportBackup } = useBackupExport();
const meta = useMeta(['lastBackupAt']);
const router = useRouter();
const { importFile } = useImportFile();
let isMounted = true;
onBeforeUnmount(() => {
  isMounted = false;
});
const fileInput = useTemplateRef<HTMLInputElement>('fileInput');

function handleExport(): void {
  // useBackupExport shows every toast.
  void exportBackup();
}

/** The Import page shows whatever the session holds: the backup preview, a share preview or the error. */
async function handleFileChange(): Promise<void> {
  const input = fileInput.value;
  const file = input?.files?.[0];
  if (input === null || file === undefined) {
    return;
  }
  // Reset first, so choosing the same file again fires `change`.
  input.value = '';
  await importFile(file);
  // The user may have left while the file was read; don't pull them to the Import page.
  if (isMounted) {
    await router.push('/import');
  }
}
</script>

<template>
  <SettingsCard :title="copy.settingsBackup">
    <AppButton variant="secondary" @click="handleExport">{{ copy.exportBackup }}</AppButton>
    <AppButton variant="secondary" @click="fileInput?.click()">{{ copy.importBackup }}</AppButton>
    <input
      ref="fileInput"
      class="visually-hidden"
      type="file"
      accept=".json,application/json"
      tabindex="-1"
      aria-hidden="true"
      @change="handleFileChange"
    />
    <p v-if="meta !== undefined">
      {{
        meta.lastBackupAt === undefined
          ? copy.lastBackupNever
          : copy.lastBackup(formatDate(meta.lastBackupAt))
      }}
    </p>
  </SettingsCard>
</template>
