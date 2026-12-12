import { useToastStore } from '@/stores/toast';
import type { ToastInput } from '@/stores/toast';

/** Shows and hides the one toast at the bottom of the screen (PLAN §7.10). */
export function useToast(): {
  show: (input: ToastInput) => number;
  dismiss: (id?: number) => void;
} {
  const store = useToastStore();
  return { show: store.show, dismiss: store.dismiss };
}
