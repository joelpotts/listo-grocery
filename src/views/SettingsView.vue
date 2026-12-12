<script setup lang="ts">
import PageHeader from '@/components/PageHeader.vue';
import AboutCard from '@/components/settings/AboutCard.vue';
import AppearanceCard from '@/components/settings/AppearanceCard.vue';
import BackupCard from '@/components/settings/BackupCard.vue';
import DataCard from '@/components/settings/DataCard.vue';
import InstallCard from '@/components/settings/InstallCard.vue';
import { copy } from '@/domain/copy';
</script>

<template>
  <PageHeader :title="copy.settingsTitle" />
  <div class="settings-view">
    <BackupCard />
    <AppearanceCard />
    <InstallCard />
    <DataCard class="settings-view__data" />
    <AboutCard />
  </div>
</template>

<style scoped>
.settings-view {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

/* From 1024 px: two columns by CSS columns, so the DOM order stays Backup … About. */
@media (min-width: 64rem) {
  .settings-view {
    display: block;
    max-width: var(--settings-max);
    column-count: 2;
    column-gap: var(--space-16);
  }

  .settings-view > :deep(.settings-card) {
    margin-bottom: var(--space-16);
    break-inside: avoid;
  }

  .settings-view > :deep(.settings-view__data) {
    break-before: column;
  }
}
</style>
