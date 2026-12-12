<script setup lang="ts">
import { computed, ref, useId } from 'vue';

import AppIcon from '@/components/AppIcon.vue';
import FieldShell from '@/components/FieldShell.vue';
import { MAX_NAME_LENGTH } from '@/domain/validation';

interface Props {
  /** Accessible name, e.g. "Add item to Risotto". */
  label: string;
  placeholder: string;
  /** Inline error under the input; the owner clears it on `input`. */
  error?: string;
  maxlength?: number;
}

const { label, placeholder, error = undefined, maxlength = MAX_NAME_LENGTH } = defineProps<Props>();

const emit = defineEmits<{
  /** Enter pressed with non-empty text; the text is trimmed. */
  submit: [text: string];
  /** Every edit. */
  input: [text: string];
}>();

const inputId = useId();
const errorId = useId();
const input = ref<HTMLInputElement | null>(null);
const text = ref('');
const describedBy = computed(() => (error ? errorId : undefined));

function handleInput(): void {
  emit('input', text.value);
}

function handleEnter(): void {
  const trimmed = text.value.trim();
  if (trimmed !== '') {
    emit('submit', trimmed);
  }
}

/** Empties the field. With `submitted`, only if the field still holds that text (not newer typing). */
function clear(submitted?: string): void {
  if (submitted === undefined || text.value.trim() === submitted) {
    text.value = '';
  }
}

function focus(): void {
  input.value?.focus();
}

defineExpose({ clear, focus });
</script>

<template>
  <FieldShell :control-id="inputId" :label="label" hide-label :error="error" :error-id="errorId">
    <div class="add-item-input" :class="{ 'add-item-input--error': error }">
      <span class="add-item-input__icon">
        <AppIcon name="add" />
      </span>
      <input
        :id="inputId"
        ref="input"
        v-model="text"
        class="add-item-input__field"
        type="text"
        autocomplete="off"
        enterkeyhint="done"
        :placeholder="placeholder"
        :maxlength="maxlength"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
        @input="handleInput"
        @keydown.enter.prevent="handleEnter"
      />
    </div>
  </FieldShell>
</template>

<style scoped>
.add-item-input {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  height: var(--field-height);
  padding: 0 var(--space-12);
  border: var(--border-width) solid var(--color-control);
  border-radius: var(--radius-control);
  background: var(--color-bg);
}

.add-item-input--error {
  border-color: var(--color-danger);
}

.add-item-input:focus-within {
  border-color: var(--color-focus);
  box-shadow: inset 0 0 0 var(--border-width) var(--color-focus);
}

.add-item-input__icon {
  display: inline-flex;
  color: var(--color-accent-text);
}

.add-item-input__field {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-text);
  font: var(--type-body);
}

.add-item-input__field:focus-visible {
  border: 0;
  box-shadow: none;
}

.add-item-input__field::placeholder {
  color: var(--color-text-muted);
}
</style>
