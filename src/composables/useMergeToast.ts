import { changeQuantity } from '@/db/listsRepo';
import { copy } from '@/domain/copy';
import { MAX_QUANTITY } from '@/domain/validation';
import type { ListItem } from '@/domain/types';
import { useToast } from '@/composables/useToast';

/**
 * The "already on the list" toast with a +1 action (PLAN §7.5.3, P19). Used by quick add here and
 * by the library picker (LST-14).
 */
export function useMergeToast(): {
  showMergeToast: (result: { item: ListItem; existingSourceLabel?: string }) => void;
} {
  const toast = useToast();

  function showMergeToast(result: { item: ListItem; existingSourceLabel?: string }): void {
    const { item, existingSourceLabel } = result;
    toast.show({
      message: copy.mergedToast(item.name, existingSourceLabel),
      action: {
        label: copy.plusOne,
        run: async () => {
          await changeQuantity(item.id, 1);
        },
        disabled: item.quantity >= MAX_QUANTITY,
      },
    });
  }

  return { showMergeToast };
}
