<script setup lang="ts">
import { computed, onMounted, ref, useId } from 'vue';

import FieldShell from '@/components/FieldShell.vue';
import { useFieldCounter } from '@/composables/useFieldCounter';

interface Props {
  label: string;
  /** Hard limit; the field shows a counter near it (MAX_NAME_LENGTH for names). */
  maxlength: number;
  /** Shown under the field; sets `aria-invalid` and `aria-describedby`. */
  error?: string;
  placeholder?: string;
  /** Focus on mount. */
  autofocus?: boolean;
  /** Keeps the label in the DOM but visually hidden. */
  hideLabel?: boolean;
  type?: 'text' | 'search' | 'url';
  inputmode?: 'text' | 'search' | 'url';
  autocomplete?: string;
  enterkeyhint?: 'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send';
}

const {
  label,
  maxlength,
  error = undefined,
  placeholder = undefined,
  autofocus = false,
  hideLabel = false,
  type = 'text',
  inputmode = undefined,
  autocomplete = 'off',
  enterkeyhint = undefined,
} = defineProps<Props>();

const modelValue = defineModel<string>({ required: true });
const emit = defineEmits<{ enter: [] }>();

const inputId = useId();
const errorId = useId();
const input = ref<HTMLInputElement | null>(null);
const { isFocused, counterText, isAtLimit } = useFieldCounter(
  () => modelValue.value,
  () => maxlength,
);
const describedBy = computed(() => (error ? errorId : undefined));

function focus(): void {
  input.value?.focus();
}

function select(): void {
  input.value?.select();
}

onMounted(() => {
  if (autofocus) {
    focus();
  }
});

defineExpose({ focus, select });
</script>

<template>
  <FieldShell
    :control-id="inputId"
    :label="label"
    :hide-label="hideLabel"
    :counter="counterText"
    :is-at-limit="isAtLimit"
    :error="error"
    :error-id="errorId"
  >
    <input
      :id="inputId"
      ref="input"
      v-model="modelValue"
      class="text-field__input"
      :class="{ 'text-field__input--error': error }"
      :type="type"
      :inputmode="inputmode"
      :autocomplete="autocomplete"
      :enterkeyhint="enterkeyhint"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :autofocus="autofocus"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
      @focus="isFocused = true"
      @blur="isFocused = false"
      @keydown.enter="emit('enter')"
    />
  </FieldShell>
</template>

<style scoped>
.text-field__input {
  width: 100%;
  height: var(--field-height);
  padding: 0 var(--space-12);
  border: var(--border-width) solid var(--color-control);
  border-radius: var(--radius-control);
  background: var(--color-bg);
  color: var(--color-text);
  font: var(--type-body);
}

.text-field__input::placeholder {
  color: var(--color-text-muted);
}

.text-field__input--error {
  border-color: var(--color-danger);
}
</style>
