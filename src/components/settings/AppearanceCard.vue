<script setup lang="ts">
import SegmentedControl from '@/components/SegmentedControl.vue';
import SettingsCard from '@/components/settings/SettingsCard.vue';
import { useTheme } from '@/composables/useTheme';
import { copy } from '@/domain/copy';
import type { Theme } from '@/domain/types';

const { theme, setTheme } = useTheme();

const options: { value: Theme; label: string }[] = [
  { value: 'system', label: copy.themeSystem },
  { value: 'light', label: copy.themeLight },
  { value: 'dark', label: copy.themeDark },
];

function handleChange(value: Theme): void {
  setTheme(value).catch((error: unknown) => {
    if (import.meta.env.DEV) {
      console.warn('setTheme: could not save the theme', error);
    }
  });
}
</script>

<template>
  <SettingsCard :title="copy.settingsAppearance">
    <SegmentedControl
      class="appearance-card__control"
      :model-value="theme"
      :options="options"
      :label="copy.theme"
      @update:model-value="handleChange"
    />
  </SettingsCard>
</template>

<style scoped>
.appearance-card__control {
  align-self: stretch;
}
</style>
