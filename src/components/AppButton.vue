<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import type { RouteLocationRaw } from 'vue-router';

interface Props {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'neutral';
  /** md is 44 px tall (inline); lg is 52 px tall and full width (bottom action). */
  size?: 'md' | 'lg';
  type?: 'button' | 'submit';
  disabled?: boolean;
  pressed?: boolean;
  /** Renders a link styled as the button; a disabled button when `disabled`. */
  to?: RouteLocationRaw;
}

const {
  variant = 'secondary',
  size = 'md',
  type = 'button',
  disabled = false,
  pressed = undefined,
  to = undefined,
} = defineProps<Props>();

const emit = defineEmits<{ click: [event: MouseEvent] }>();

const isLink = computed(() => to !== undefined && !disabled);
const elementProps = computed(() => (isLink.value ? { to } : { type, disabled }));

function handleClick(event: MouseEvent): void {
  if (!disabled) {
    emit('click', event);
  }
}
</script>

<template>
  <component
    :is="isLink ? RouterLink : 'button'"
    v-bind="elementProps"
    class="app-button"
    :class="[`app-button--${variant}`, { 'app-button--lg': size === 'lg' }]"
    :aria-pressed="pressed"
    @click="handleClick"
  >
    <span v-if="$slots.icon" class="app-button__icon">
      <slot name="icon" />
    </span>
    <slot />
  </component>
</template>

<style scoped>
.app-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-8);
  min-width: var(--tap-min);
  height: var(--button-height);
  padding: 0 var(--space-16);
  border: 0;
  border-radius: var(--radius-control);
  font: var(--type-button);
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}

.app-button--lg {
  width: 100%;
  height: var(--button-height-lg);
  border-radius: var(--radius-lg);
  font: var(--type-body);
  font-weight: 600;
}

.app-button__icon {
  display: inline-flex;
}

.app-button--primary {
  background: var(--color-accent);
  color: var(--color-on-accent);
}

.app-button--secondary {
  background: var(--color-accent-subtle);
  color: var(--color-accent-text);
}

.app-button--danger {
  background: var(--color-danger-fill);
  color: var(--color-on-danger);
}

.app-button--ghost {
  background: transparent;
  color: var(--color-accent-text);
}

.app-button--neutral {
  background: var(--color-surface-2);
  color: var(--color-text);
}

.app-button:disabled {
  cursor: default;
  background: var(--color-disabled-bg);
  color: var(--color-disabled-text);
}

.app-button--ghost:disabled {
  background: transparent;
}

/*
 * Hover and press darken text and fill together. Opacity blended the fill with the page and
 * dropped white-on-accent below AA (about 4.0:1); brightness keeps every variant at 4.5:1 or more.
 */
@media (hover: hover) {
  .app-button:hover:not(:disabled) {
    filter: brightness(0.92);
  }
}

.app-button:active:not(:disabled) {
  filter: brightness(0.88);
}
</style>
