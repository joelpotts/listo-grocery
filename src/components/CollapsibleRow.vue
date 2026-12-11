<script setup lang="ts">
import { useId } from 'vue';

import AppIcon from '@/components/AppIcon.vue';

// The toggle has no aria-label: its accessible name is the visible summary text, so what a
// screen reader or voice control says matches what is shown (WCAG 2.5.3 Label in Name).
const expanded = defineModel<boolean>('expanded', { required: true });

const contentId = useId();
</script>

<template>
  <div class="collapsible-row">
    <div class="collapsible-row__bar">
      <slot name="leading" />
      <button
        type="button"
        class="collapsible-row__toggle"
        :aria-expanded="expanded"
        :aria-controls="contentId"
        @click="expanded = !expanded"
      >
        <span class="collapsible-row__summary">
          <slot name="summary" />
        </span>
        <AppIcon :name="expanded ? 'chevron-down' : 'chevron-right'" />
      </button>
      <slot name="actions" />
    </div>
    <div v-if="expanded" :id="contentId" class="collapsible-row__content">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.collapsible-row__bar {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  min-height: var(--row-min);
}

.collapsible-row__toggle {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--space-8);
  align-self: stretch;
  min-width: 0;
  min-height: var(--tap-min);
  padding: 0 var(--space-8);
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--color-text);
  text-align: left;
  cursor: pointer;
}

.collapsible-row__summary {
  flex: 1;
  min-width: 0;
}

@media (hover: hover) {
  .collapsible-row__toggle:hover {
    background: var(--color-surface-2);
  }
}
</style>
