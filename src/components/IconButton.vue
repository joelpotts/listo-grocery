<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue';
import type { IconName } from '@/components/icons';

interface Props {
  /** Accessible name (`aria-label`); there is no tooltip. */
  label: string;
  icon: IconName;
  variant?: 'plain' | 'accent' | 'danger';
  disabled?: boolean;
  /** Renders `aria-expanded` when set (menu buttons). */
  expanded?: boolean;
  /** Renders `aria-pressed` when set. */
  pressed?: boolean;
  /** Draws a circle with a border inside the hit area (QuantityStepper). */
  circle?: boolean;
}

const {
  label,
  icon,
  variant = 'plain',
  disabled = false,
  expanded = undefined,
  pressed = undefined,
  circle = false,
} = defineProps<Props>();

const emit = defineEmits<{ click: [event: MouseEvent] }>();

function handleClick(event: MouseEvent): void {
  if (!disabled) {
    emit('click', event);
  }
}
</script>

<template>
  <button
    type="button"
    class="icon-button"
    :class="[`icon-button--${variant}`, { 'icon-button--circle': circle }]"
    :aria-label="label"
    :aria-expanded="expanded"
    :aria-pressed="pressed"
    :disabled="disabled"
    @click="handleClick"
  >
    <span class="icon-button__visual">
      <AppIcon :name="icon" />
    </span>
  </button>
</template>

<style scoped>
.icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: var(--tap-min);
  height: var(--tap-min);
  padding: 0;
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--color-text);
  cursor: pointer;
}

.icon-button--accent {
  color: var(--color-accent-text);
}

.icon-button--danger {
  color: var(--color-danger);
}

.icon-button__visual {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.icon-button__visual :deep(svg) {
  width: var(--icon-size);
  height: var(--icon-size);
}

.icon-button--circle {
  border-radius: var(--radius-full);
}

.icon-button--circle .icon-button__visual {
  width: var(--stepper-circle);
  height: var(--stepper-circle);
  border: var(--border-width) solid var(--color-control);
  border-radius: var(--radius-full);
}

.icon-button--circle .icon-button__visual :deep(svg) {
  width: 1rem;
  height: 1rem;
}

.icon-button:disabled {
  cursor: default;
  color: var(--color-disabled-text);
}

@media (hover: hover) {
  .icon-button:hover:not(:disabled) {
    background: var(--color-surface-2);
  }

  .icon-button--circle:hover:not(:disabled) {
    background: transparent;
  }

  .icon-button--circle:hover:not(:disabled) .icon-button__visual {
    background: var(--color-surface-2);
  }
}

.icon-button:active:not(:disabled) {
  opacity: 0.85;
}
</style>
