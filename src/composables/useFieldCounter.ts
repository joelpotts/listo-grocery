import { computed, ref } from 'vue';
import type { ComputedRef, Ref } from 'vue';

import { copy } from '@/domain/copy';

/** The counter shows from this many characters below the limit, or while the field is focused. */
const COUNTER_VISIBLE_MARGIN = 10;

/** Counter state shared by `TextField` and `TextArea` (PLAN §8.6): "8 / 80", red at the limit. */
export function useFieldCounter(
  getValue: () => string,
  getMaxlength: () => number,
): {
  isFocused: Ref<boolean>;
  counterText: ComputedRef<string | undefined>;
  isAtLimit: ComputedRef<boolean>;
} {
  const isFocused = ref(false);
  const isAtLimit = computed(() => getValue().length >= getMaxlength());
  const counterText = computed(() => {
    const length = getValue().length;
    const isNearLimit = length >= getMaxlength() - COUNTER_VISIBLE_MARGIN;
    return isFocused.value || isNearLimit ? copy.charCount(length, getMaxlength()) : undefined;
  });

  return { isFocused, counterText, isAtLimit };
}
