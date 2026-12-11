<script setup lang="ts" generic="T extends string">
import { nextTick, ref } from 'vue';

interface Props {
  options: { value: T; label: string }[];
  /** Accessible name of the group, e.g. "View", "Theme". */
  label: string;
}

const { options, label } = defineProps<Props>();

const modelValue = defineModel<T>({ required: true });

const segments = ref<HTMLButtonElement[]>([]);

const KEY_STEPS: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

function handleKeydown(event: KeyboardEvent, index: number): void {
  const step = KEY_STEPS[event.key];
  if (step === undefined) {
    return;
  }
  event.preventDefault();
  const nextIndex = (index + step + options.length) % options.length;
  const next = options[nextIndex];
  if (next !== undefined) {
    modelValue.value = next.value;
    void nextTick(() => segments.value[nextIndex]?.focus());
  }
}
</script>

<template>
  <div class="segmented-control" role="radiogroup" :aria-label="label">
    <button
      v-for="(option, index) in options"
      ref="segments"
      :key="option.value"
      type="button"
      role="radio"
      class="segmented-control__segment"
      :class="{ 'segmented-control__segment--selected': option.value === modelValue }"
      :aria-checked="option.value === modelValue"
      :tabindex="option.value === modelValue ? 0 : -1"
      @click="modelValue = option.value"
      @keydown="handleKeydown($event, index)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<style scoped>
.segmented-control {
  display: flex;
  gap: var(--space-4);
  min-height: var(--tap-min);
  padding: calc((var(--tap-min) - var(--segment-height)) / 2);
  border-radius: var(--radius-lg);
  background: var(--color-surface-2);
}

.segmented-control__segment {
  flex: 1;
  height: var(--segment-height);
  padding: 0 var(--space-12);
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--color-text-muted);
  font: var(--type-button);
  cursor: pointer;
}

.segmented-control__segment--selected {
  background: var(--color-card);
  color: var(--color-text);
  box-shadow: var(--shadow-raised);
}

@media (hover: hover) {
  .segmented-control__segment:hover:not(.segmented-control__segment--selected) {
    color: var(--color-text);
  }
}
</style>
