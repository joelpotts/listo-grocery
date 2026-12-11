<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';

import AppButton from '@/components/AppButton.vue';

interface Props {
  /** The page's `<h1>`, e.g. "This list no longer exists." */
  message: string;
  actionLabel: string;
  to: RouteLocationRaw;
}

defineProps<Props>();
</script>

<template>
  <div class="missing-state">
    <h1 class="missing-state__message">{{ message }}</h1>
    <AppButton variant="primary" :to="to">{{ actionLabel }}</AppButton>
  </div>
</template>

<style scoped>
.missing-state {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-24);
  min-height: 50vh;
  padding: var(--space-32) var(--gutter);
  text-align: center;
}

.missing-state__message {
  margin: 0;
  color: var(--color-text);
  font: var(--type-page-title-compact);
}
</style>
