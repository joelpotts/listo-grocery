<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useId, watch } from 'vue';

import FieldShell from '@/components/FieldShell.vue';
import { useFieldCounter } from '@/composables/useFieldCounter';

interface Props {
  label: string;
  /** Hard limit; the field shows a counter near it (MAX_NOTE_LENGTH for notes). */
  maxlength: number;
  /** Shown under the field; sets `aria-invalid` and `aria-describedby`. */
  error?: string;
  placeholder?: string;
  /** Focus on mount. */
  autofocus?: boolean;
  /** Keeps the label in the DOM but visually hidden. */
  hideLabel?: boolean;
  autocomplete?: string;
}

const {
  label,
  maxlength,
  error = undefined,
  placeholder = undefined,
  autofocus = false,
  hideLabel = false,
  autocomplete = 'off',
} = defineProps<Props>();

const modelValue = defineModel<string>({ required: true });

const textareaId = useId();
const errorId = useId();
const textarea = ref<HTMLTextAreaElement | null>(null);
const { isFocused, counterText, isAtLimit } = useFieldCounter(
  () => modelValue.value,
  () => maxlength,
);
const describedBy = computed(() => (error ? errorId : undefined));

/** Grows the field with its content; `rows` sets the three-line minimum. */
function resize(): void {
  const element = textarea.value;
  if (element === null) {
    return;
  }
  element.style.height = 'auto';
  element.style.height = `${element.scrollHeight}px`;
}

function focus(): void {
  textarea.value?.focus();
}

function select(): void {
  textarea.value?.select();
}

onMounted(() => {
  resize();
  if (autofocus) {
    focus();
  }
});
watch(modelValue, () => {
  void nextTick(resize);
});

defineExpose({ focus, select });
</script>

<template>
  <FieldShell
    :control-id="textareaId"
    :label="label"
    :hide-label="hideLabel"
    :counter="counterText"
    :is-at-limit="isAtLimit"
    :error="error"
    :error-id="errorId"
  >
    <textarea
      :id="textareaId"
      ref="textarea"
      v-model="modelValue"
      class="text-area__input"
      :class="{ 'text-area__input--error': error }"
      rows="3"
      :autocomplete="autocomplete"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :autofocus="autofocus"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
      @focus="isFocused = true"
      @blur="isFocused = false"
    ></textarea>
  </FieldShell>
</template>

<style scoped>
.text-area__input {
  width: 100%;
  padding: var(--space-12);
  border: var(--border-width) solid var(--color-control);
  border-radius: var(--radius-control);
  background: var(--color-bg);
  color: var(--color-text);
  font: var(--type-body);
  resize: none;
}

.text-area__input::placeholder {
  color: var(--color-text-muted);
}

.text-area__input--error {
  border-color: var(--color-danger);
}
</style>
