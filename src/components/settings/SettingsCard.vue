<script setup lang="ts">
import { useId } from 'vue';

interface Props {
  /** Group heading, e.g. "Backup". */
  title: string;
}

const { title } = defineProps<Props>();

const headingId = useId();
</script>

<template>
  <section class="settings-card" :aria-labelledby="headingId">
    <h2 :id="headingId" class="settings-card__title">{{ title }}</h2>
    <div class="settings-card__body">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.settings-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
  padding: var(--space-16);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
}

.settings-card__title {
  margin: 0;
  font: var(--type-group-heading);
  color: var(--color-text-muted);
}

.settings-card__body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-12);
  font: var(--type-body);
  color: var(--color-text);
}

.settings-card__body :deep(:where(p)) {
  margin: 0;
}
</style>
