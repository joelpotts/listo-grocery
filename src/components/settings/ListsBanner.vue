<script setup lang="ts">
import { computed } from 'vue';

import AppBanner from '@/components/AppBanner.vue';
import AppButton from '@/components/AppButton.vue';
import { useBackupExport } from '@/composables/useBackupExport';
import { useInstallPrompt } from '@/composables/useInstallPrompt';
import { useLiveQuery } from '@/composables/useLiveQuery';
import { useMeta } from '@/composables/useMeta';
import { now } from '@/db/clock';
import { countData } from '@/db/maintenance';
import { setMeta } from '@/db/metaRepo';
import { pickBanner } from '@/domain/banners';
import { copy } from '@/domain/copy';

// Read once when the Lists screen mounts: the banner does not appear or go away as time passes.
const mountedAt = now();

const counts = useLiveQuery(countData);
const meta = useMeta([
  'lastBackupAt',
  'firstDataAt',
  'backupReminderDismissedAt',
  'installHintDismissed',
]);
const { canInstall, install } = useInstallPrompt();
const { exportBackup } = useBackupExport();

/** Nothing while the counts or settings load, so a banner never flashes. */
const banner = computed(() => {
  if (counts.value === undefined || meta.value === undefined) {
    return null;
  }
  return pickBanner({
    now: mountedAt,
    hasData: counts.value.sections > 0 || counts.value.lists > 0,
    listCount: counts.value.lists,
    canInstall: canInstall.value,
    ...meta.value,
  });
});

function handleExport(): void {
  // useBackupExport shows the toasts; `lastBackupAt` changing hides the banner.
  void exportBackup();
}

function warnUnsaved(error: unknown): void {
  if (import.meta.env.DEV) {
    console.warn('ListsBanner: could not save the dismissal', error);
  }
}

async function handleInstall(): Promise<void> {
  // install() never throws; every outcome counts as an answer to the hint.
  await install();
  await setMeta('installHintDismissed', true).catch(warnUnsaved);
}

function handleDismissBackup(): void {
  setMeta('backupReminderDismissedAt', now()).catch(warnUnsaved);
}

function handleDismissInstall(): void {
  setMeta('installHintDismissed', true).catch(warnUnsaved);
}
</script>

<template>
  <AppBanner
    v-if="banner === 'backup'"
    :message="copy.backupReminder"
    :dismiss-label="copy.close"
    @dismiss="handleDismissBackup"
  >
    <template #action>
      <AppButton variant="secondary" @click="handleExport">{{ copy.exportBackup }}</AppButton>
    </template>
  </AppBanner>
  <AppBanner
    v-else-if="banner === 'install'"
    :message="copy.installPrompt"
    :dismiss-label="copy.close"
    @dismiss="handleDismissInstall"
  >
    <template #action>
      <AppButton variant="secondary" @click="handleInstall">{{ copy.install }}</AppButton>
    </template>
  </AppBanner>
</template>
