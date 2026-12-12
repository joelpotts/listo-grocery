import { nextTick, ref } from 'vue';
import type { Ref } from 'vue';

import type { ShareTarget } from '@/sharing/shareTarget';

/**
 * State for a `ShareSheet` opened from a menu. `openFor` waits until the menu has closed and
 * given focus back to its ⋮ button, so the sheet remembers that button and returns focus to it.
 */
export function useShareSheet(): {
  target: Readonly<Ref<ShareTarget | null>>;
  isOpen: Ref<boolean>;
  openFor: (target: ShareTarget) => Promise<void>;
} {
  const target = ref<ShareTarget | null>(null);
  const isOpen = ref(false);

  async function openFor(next: ShareTarget): Promise<void> {
    await nextTick();
    await nextTick();
    target.value = next;
    isOpen.value = true;
  }

  return { target, isOpen, openFor };
}
