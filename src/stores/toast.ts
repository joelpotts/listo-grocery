import { defineStore } from 'pinia';
import { shallowRef } from 'vue';

/** How long a toast with an action (Undo, +1) stays, PLAN P19. */
export const TOAST_ACTION_MS = 5000;
/** How long a toast without an action stays, PLAN P19. */
export const TOAST_PLAIN_MS = 3000;

/** The one button a toast may have. */
export interface ToastAction {
  label: string;
  run: () => void | Promise<void>;
  disabled?: boolean;
}

/** The toast on screen. */
export interface Toast {
  id: number;
  message: string;
  action?: ToastAction;
  durationMs: number;
}

/** What a caller passes to `show`. */
export interface ToastInput {
  message: string;
  action?: ToastAction;
  durationMs?: number;
}

/** The toast on screen, if any. Transient UI state only (PLAN §4.1); `ToastHost` owns the timer. */
export const useToastStore = defineStore('toast', () => {
  const current = shallowRef<Toast | null>(null);
  let lastId = 0;

  /** Shows a toast, replacing the current one immediately. Returns its id. */
  function show(input: ToastInput): number {
    lastId += 1;
    const defaultMs = input.action === undefined ? TOAST_PLAIN_MS : TOAST_ACTION_MS;
    current.value = {
      id: lastId,
      message: input.message,
      ...(input.action === undefined ? {} : { action: input.action }),
      durationMs: input.durationMs ?? defaultMs,
    };
    return lastId;
  }

  /** Hides the current toast; with an `id`, only if it is still that toast. */
  function dismiss(id?: number): void {
    if (id === undefined || current.value?.id === id) {
      current.value = null;
    }
  }

  return { current, show, dismiss };
});
