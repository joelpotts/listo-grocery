import { ref, watch } from 'vue';
import type { Ref } from 'vue';

import type { ID } from '@/domain/types';
import type { Envelope } from '@/sharing/envelope';
import { findClash } from '@/sharing/importer';
import type { ImportClash } from '@/sharing/importer';
import { keepBothName } from '@/sharing/importNames';

/**
 * Looks up the name clash of an envelope (and the "Keep both" name) on open and whenever the target
 * section changes. While a lookup is pending, `clash` and `keepBothName` keep the last known result.
 * A subsection without a target section (the "New section…" choice) never clashes.
 */
export function useImportClash(
  envelope: Readonly<Ref<Envelope>>,
  targetSectionId: Readonly<Ref<ID | undefined>>,
): {
  clash: Readonly<Ref<ImportClash | null>>;
  keepBothName: Readonly<Ref<string>>;
  isPending: Readonly<Ref<boolean>>;
  refresh: () => Promise<void>;
} {
  const clash = ref<ImportClash | null>(null);
  const freeName = ref('');
  const isPending = ref(true);
  let latestLookup = 0;

  async function refresh(): Promise<void> {
    latestLookup += 1;
    const lookup = latestLookup;
    isPending.value = true;
    const hasNoTarget = envelope.value.t === 'subsection' && targetSectionId.value === undefined;
    try {
      const nextClash = hasNoTarget ? null : await findClash(envelope.value, targetSectionId.value);
      const nextName =
        nextClash === null ? '' : await keepBothName(envelope.value, targetSectionId.value);
      if (lookup === latestLookup) {
        clash.value = nextClash;
        freeName.value = nextName;
      }
    } catch (error) {
      if (import.meta.env.DEV) {
        console.warn('useImportClash: the lookup failed', error);
      }
    } finally {
      if (lookup === latestLookup) {
        isPending.value = false;
      }
    }
  }

  watch([envelope, targetSectionId], () => void refresh(), { immediate: true });

  return { clash, keepBothName: freeName, isPending, refresh };
}
