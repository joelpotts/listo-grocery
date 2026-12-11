import { computed, nextTick, onScopeDispose, shallowRef, watch } from 'vue';
import type { Ref } from 'vue';

import { focusInitialElement, useFocusTrap } from '@/composables/useFocusTrap';

interface LayerEntry {
  id: symbol;
  onEscape: () => void;
}

export interface LayerOptions {
  /** The layer registers while true. */
  open: Ref<boolean>;
  /** The layer's root element. */
  panel: Ref<HTMLElement | null>;
  /** Called when Escape is pressed and this is the top layer. */
  onEscape: () => void;
  /** Trap Tab inside the panel and focus into it on open. Default true. */
  trapFocus?: boolean;
  /** Lock page scroll while open. Default true. */
  lockScroll?: boolean;
  /** On close, focus the element that had focus when the layer opened. Default true. */
  restoreFocus?: boolean;
}

// One stack for every layer over the page: only its top entry reacts to Escape.
const stack = shallowRef<readonly LayerEntry[]>([]);
let scrollLockCount = 0;
let savedOverflow = '';

function handleDocumentKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') {
    return;
  }
  const top = stack.value[stack.value.length - 1];
  if (top !== undefined) {
    event.preventDefault();
    top.onEscape();
  }
}

function pushEntry(entry: LayerEntry): void {
  if (stack.value.length === 0) {
    document.addEventListener('keydown', handleDocumentKeydown);
  }
  stack.value = [...stack.value, entry];
}

function removeEntry(id: symbol): void {
  stack.value = stack.value.filter((entry) => entry.id !== id);
  if (stack.value.length === 0) {
    document.removeEventListener('keydown', handleDocumentKeydown);
  }
}

function lockScroll(): void {
  if (scrollLockCount === 0) {
    savedOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  scrollLockCount += 1;
}

function unlockScroll(): void {
  scrollLockCount -= 1;
  if (scrollLockCount === 0) {
    document.body.style.overflow = savedOverflow;
  }
}

/**
 * Registers an open overlay (sheet, dialog, menu) in the shared layer stack:
 * Escape for the top layer, counted scroll lock, focus trap and focus restore.
 */
export function useLayer(options: LayerOptions): { isTop: Readonly<Ref<boolean>> } {
  const { open, panel, onEscape, trapFocus = true, lockScroll: shouldLockScroll = true } = options;
  const { restoreFocus = true } = options;
  const id = Symbol('layer');
  const isTop = computed(() => stack.value[stack.value.length - 1]?.id === id);
  let isRegistered = false;
  let opener: Element | null = null;

  function register(): void {
    isRegistered = true;
    opener = document.activeElement;
    pushEntry({ id, onEscape });
    if (shouldLockScroll) {
      lockScroll();
    }
    if (trapFocus) {
      void nextTick(() => {
        if (panel.value !== null) {
          focusInitialElement(panel.value);
        }
      });
    }
  }

  function unregister(): void {
    if (!isRegistered) {
      return;
    }
    isRegistered = false;
    removeEntry(id);
    if (shouldLockScroll) {
      unlockScroll();
    }
    const elementToFocus = opener;
    opener = null;
    if (restoreFocus && elementToFocus instanceof HTMLElement && elementToFocus.isConnected) {
      void nextTick(() => {
        elementToFocus.focus();
      });
    }
  }

  watch(
    open,
    (isOpen) => {
      if (isOpen) {
        register();
      } else {
        unregister();
      }
    },
    { immediate: true },
  );
  onScopeDispose(unregister);

  useFocusTrap(
    panel,
    computed(() => trapFocus && open.value && isTop.value),
  );

  return { isTop };
}
