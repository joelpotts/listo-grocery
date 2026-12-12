import { defineStore } from 'pinia';
import { ref } from 'vue';

import { useBreakpoints } from '@/composables/useBreakpoints';

/**
 * Whether the library picker is open (PLAN §7.5.5). Transient, not persisted: below 1024 px it is a
 * full-screen sheet (closed by default); from 1024 px a column beside the list (open by default,
 * kept for the session).
 */
export const usePickerStore = defineStore('picker', () => {
  const { isWide } = useBreakpoints();
  const isSheetOpen = ref(false);
  const isColumnOpen = ref(true);

  /** Opens the sheet, or the column on wide screens. */
  function open(): void {
    if (isWide.value) {
      isColumnOpen.value = true;
    } else {
      isSheetOpen.value = true;
    }
  }

  /** Closes the sheet, or the column on wide screens. */
  function close(): void {
    if (isWide.value) {
      isColumnOpen.value = false;
    } else {
      isSheetOpen.value = false;
    }
  }

  /** Shows or hides the column; does nothing below 1024 px. */
  function toggle(): void {
    if (isWide.value) {
      isColumnOpen.value = !isColumnOpen.value;
    }
  }

  return { isSheetOpen, isColumnOpen, open, close, toggle };
});
