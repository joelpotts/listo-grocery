<script setup lang="ts">
import AppButton from '@/components/AppButton.vue';
import SettingsCard from '@/components/settings/SettingsCard.vue';
import { useBackupExport } from '@/composables/useBackupExport';
import { useMeta } from '@/composables/useMeta';
import { copy } from '@/domain/copy';
import { formatDate } from '@/domain/format';

const { exportBackup } = useBackupExport();
const meta = useMeta(['lastBackupAt']);

function handleExport(): void {
  // useBackupExport shows every toast.
  void exportBackup();
}
</script>

<template>
  <SettingsCard :title="copy.settingsBackup">
    <AppButton variant="secondary" @click="handleExport">{{ copy.exportBackup }}</AppButton>
    <p v-if="meta !== undefined">
      {{
        meta.lastBackupAt === undefined
          ? copy.lastBackupNever
          : copy.lastBackup(formatDate(meta.lastBackupAt))
      }}
    </p>
  </SettingsCard>
</template>
