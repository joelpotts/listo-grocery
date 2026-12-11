<script setup lang="ts">
import { computed, watch } from 'vue';

import IconButton from '@/components/IconButton.vue';
import { copy } from '@/domain/copy';
import { clampQuantity, isValidQuantity, MAX_QUANTITY, MIN_QUANTITY } from '@/domain/validation';

interface Props {
  /** Integer 1–99; anything else is shown clamped. */
  modelValue: number;
  /** Name used in the button labels, e.g. "Rice". */
  itemName: string;
  disabled?: boolean;
}

const { modelValue, itemName, disabled = false } = defineProps<Props>();

const emit = defineEmits<{ 'update:modelValue': [value: number] }>();

const shownValue = computed(() => clampQuantity(modelValue));

watch(
  () => modelValue,
  (value) => {
    if (import.meta.env.DEV && !isValidQuantity(value)) {
      console.warn('QuantityStepper: modelValue must be an integer 1–99', value);
    }
  },
  { immediate: true },
);

function handleDecrease(): void {
  emit('update:modelValue', shownValue.value - 1);
}

function handleIncrease(): void {
  emit('update:modelValue', shownValue.value + 1);
}
</script>

<template>
  <div class="quantity-stepper">
    <IconButton
      icon="remove"
      circle
      :label="copy.decreaseQuantity(itemName)"
      :disabled="disabled || shownValue <= MIN_QUANTITY"
      @click="handleDecrease"
    />
    <span class="quantity-stepper__value" aria-live="polite">{{ shownValue }}</span>
    <IconButton
      icon="add"
      circle
      :label="copy.increaseQuantity(itemName)"
      :disabled="disabled || shownValue >= MAX_QUANTITY"
      @click="handleIncrease"
    />
  </div>
</template>

<style scoped>
.quantity-stepper {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  width: var(--stepper-width);
  min-width: var(--stepper-width);
}

.quantity-stepper__value {
  flex: 1;
  min-width: 0;
  font: var(--type-body);
  text-align: center;
  font-variant-numeric: tabular-nums;
}
</style>
