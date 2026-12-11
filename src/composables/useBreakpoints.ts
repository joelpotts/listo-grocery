import type { Ref } from 'vue';

import { useMediaQuery } from '@/composables/useMediaQuery';
import { BREAKPOINT_NAVBAR_PX, BREAKPOINT_WIDE_PX } from '@/styles/breakpoints';

/** The two layout breakpoints as reactive flags (PLAN §8.1, D12). */
export function useBreakpoints(): {
  /** From 768 px: top navbar and in-page headers instead of the app bar and menu. */
  isNavbar: Readonly<Ref<boolean>>;
  /** From 1024 px: multi-column pages and dialogs. */
  isWide: Readonly<Ref<boolean>>;
} {
  return {
    isNavbar: useMediaQuery(`(min-width: ${BREAKPOINT_NAVBAR_PX}px)`),
    isWide: useMediaQuery(`(min-width: ${BREAKPOINT_WIDE_PX}px)`),
  };
}
