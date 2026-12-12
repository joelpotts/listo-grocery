import { readonly, ref } from 'vue';
import type { Ref } from 'vue';

export type ShareOutcome = 'shared' | 'cancelled' | 'failed';

/** Feature-detects the system share sheet and calls it (PLAN §8.4). */
export function useShare(): {
  canShare: Readonly<Ref<boolean>>;
  canShareFiles: (files: File[]) => boolean;
  share: (data: ShareData) => Promise<ShareOutcome>;
} {
  const canShare = ref(typeof navigator.share === 'function');

  function canShareFiles(files: File[]): boolean {
    return typeof navigator.canShare === 'function' && navigator.canShare({ files });
  }

  /** `AbortError` means the person closed the sheet: that is not a failure. */
  async function share(data: ShareData): Promise<ShareOutcome> {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (error) {
      return error instanceof DOMException && error.name === 'AbortError' ? 'cancelled' : 'failed';
    }
  }

  return { canShare: readonly(canShare), canShareFiles, share };
}
