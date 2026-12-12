<script setup lang="ts">
import { computed } from 'vue';

import AppButton from '@/components/AppButton.vue';
import SettingsCard from '@/components/settings/SettingsCard.vue';
import { useInstallPrompt } from '@/composables/useInstallPrompt';
import { useStandalone } from '@/composables/useStandalone';
import { copy } from '@/domain/copy';
import { isIos } from '@/domain/platform';

const isStandalone = useStandalone();
const { canInstall, isInstalled, install } = useInstallPrompt();

type InstallVariant = 'installed' | 'prompt' | 'ios' | 'browser';

/** PLAN §11.5: the first condition that holds decides what is shown. */
const variant = computed<InstallVariant>(() => {
  if (isStandalone.value || isInstalled.value) {
    return 'installed';
  }
  if (canInstall.value) {
    return 'prompt';
  }
  return isIos(navigator) ? 'ios' : 'browser';
});

const messages: Record<InstallVariant, string> = {
  installed: copy.installed,
  prompt: copy.installPrompt,
  ios: copy.installIos,
  browser: copy.installBrowser,
};

function handleInstall(): void {
  void install();
}
</script>

<template>
  <SettingsCard :title="copy.settingsInstall">
    <p>{{ messages[variant] }}</p>
    <AppButton v-if="variant === 'prompt'" variant="primary" @click="handleInstall">
      {{ copy.installApp }}
    </AppButton>
  </SettingsCard>
</template>
