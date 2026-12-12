<script setup lang="ts">
import SettingsCard from '@/components/settings/SettingsCard.vue';
import { copy } from '@/domain/copy';
import { formatDate } from '@/domain/format';

const versionLine = copy.aboutVersion(__APP_VERSION__, formatDate(__BUILD_DATE__));
</script>

<template>
  <SettingsCard :title="copy.settingsAbout">
    <p class="about-card__name">{{ copy.aboutName }}</p>
    <p>{{ versionLine }}</p>
    <p class="about-card__privacy">{{ copy.aboutPrivacy }}</p>
  </SettingsCard>
</template>

<style scoped>
.about-card__name {
  font: var(--type-card-title);
}

.about-card__privacy {
  color: var(--color-text-muted);
}
</style>
