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
    <div class="settings-view__column">
      <BackupCard />
      <AppearanceCard />
      <InstallCard />
    </div>
    <div class="settings-view__column">
      <DataCard />
      <AboutCard />
    </div>
  </div>
</template>

<style scoped>
.settings-view {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

.settings-view__column {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

/* From 1024 px: Backup, Appearance, Install left; Data, About right (PLAN §7.9). */
@media (min-width: 64rem) {
  .settings-view {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
    max-width: var(--settings-max);
  }
}
</style>
