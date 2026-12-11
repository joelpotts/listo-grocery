<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue';

interface Props {
  /** Id of the control inside the slot (`<label for>`). */
  controlId: string;
  label: string;
  hideLabel?: boolean;
  /** Counter text such as "8 / 80"; the counter is not drawn when it is undefined. */
  counter?: string;
  isAtLimit?: boolean;
  error?: string;
  errorId: string;
}

const {
  controlId,
  label,
  hideLabel = false,
  counter = undefined,
  isAtLimit = false,
  error = undefined,
  errorId,
} = defineProps<Props>();
</script>

<template>
  <div class="field-shell">
    <div class="field-shell__header">
      <label :for="controlId" class="field-shell__label" :class="{ 'visually-hidden': hideLabel }">
        {{ label }}
      </label>
      <span
        v-if="counter !== undefined"
        class="text-field__counter"
        :class="{ 'text-field__counter--limit': isAtLimit }"
        aria-hidden="true"
      >
        {{ counter }}
      </span>
    </div>
    <slot />
    <p v-if="error" :id="errorId" class="field-shell__error">
      <AppIcon name="error" />
      <span>{{ error }}</span>
    </p>
  </div>
</template>

<style scoped>
.field-shell {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.field-shell__header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-8);
}

.field-shell__label {
  font: var(--type-secondary);
  font-weight: 600;
  color: var(--color-text);
}

.text-field__counter {
  font: var(--type-small);
  color: var(--color-text-muted);
}

.text-field__counter--limit {
  color: var(--color-danger);
}

.field-shell__error {
  display: flex;
  align-items: flex-start;
  gap: var(--space-8);
  margin: 0;
  font: var(--type-small);
  color: var(--color-danger);
}

.field-shell__error :deep(svg) {
  flex: none;
  width: 1.25em;
  height: 1.25em;
}
</style>
