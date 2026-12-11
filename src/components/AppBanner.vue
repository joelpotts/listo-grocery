<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue';
import IconButton from '@/components/IconButton.vue';

interface Props {
  message: string;
  dismissible?: boolean;
  /** Accessible name of the × button; required when `dismissible`. */
  dismissLabel?: string;
}

const { message, dismissible = true, dismissLabel = undefined } = defineProps<Props>();

const emit = defineEmits<{ dismiss: [] }>();

if (import.meta.env.DEV && dismissible && dismissLabel === undefined) {
  console.warn('AppBanner: a dismissible banner needs a dismissLabel.');
}
</script>

<template>
  <div class="app-banner" :role="dismissible ? 'status' : undefined">
    <span class="app-banner__icon">
      <AppIcon name="info" />
    </span>
    <div class="app-banner__body">
      <p class="app-banner__message">{{ message }}</p>
      <div v-if="$slots.action" class="app-banner__action">
        <slot name="action" />
      </div>
    </div>
    <IconButton
      v-if="dismissible"
      :label="dismissLabel ?? ''"
      icon="close"
      @click="emit('dismiss')"
    />
  </div>
</template>

<style scoped>
.app-banner {
  display: flex;
  align-items: flex-start;
  gap: var(--space-12);
  padding: var(--space-12) var(--space-8) var(--space-12) var(--space-16);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
}

.app-banner__icon {
  display: inline-flex;
  padding-top: var(--space-4);
  color: var(--color-accent-text);
}

.app-banner__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-8);
  min-width: 0;
  padding: var(--space-4) 0;
}

.app-banner__message {
  margin: 0;
  font: var(--type-secondary);
  color: var(--color-text);
}
</style>
