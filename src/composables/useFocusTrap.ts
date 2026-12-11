import { onScopeDispose, watch } from 'vue';
import type { Ref } from 'vue';

const TABBABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/** The elements inside `panel` that Tab can reach, in DOM order. */
export function getTabbableElements(panel: HTMLElement): HTMLElement[] {
  return Array.from(panel.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR)).filter(
    (element) => !element.hidden,
  );
}

/** Focuses the first element with `autofocus` inside `panel`, else the first tabbable element. */
export function focusInitialElement(panel: HTMLElement): void {
  const target = panel.querySelector<HTMLElement>('[autofocus]') ?? getTabbableElements(panel)[0];
  target?.focus();
}

function wrapTab(event: KeyboardEvent, panel: HTMLElement): void {
  const tabbable = getTabbableElements(panel);
  const first = tabbable[0];
  const last = tabbable[tabbable.length - 1];
  if (first === undefined || last === undefined) {
    event.preventDefault();
    return;
  }

  const current = document.activeElement;
  const isInside = current instanceof Node && panel.contains(current);
  if (event.shiftKey && (!isInside || current === first)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (!isInside || current === last)) {
    event.preventDefault();
    first.focus();
  }
}

/** Makes Tab and Shift+Tab cycle inside `panel` while `active` is true. */
export function useFocusTrap(panel: Ref<HTMLElement | null>, active: Ref<boolean>): void {
  function handleKeydown(event: KeyboardEvent): void {
    if (event.key === 'Tab' && panel.value !== null) {
      wrapTab(event, panel.value);
    }
  }

  function stop(): void {
    document.removeEventListener('keydown', handleKeydown);
  }

  watch(
    active,
    (isActive) => {
      stop();
      if (isActive) {
        document.addEventListener('keydown', handleKeydown);
      }
    },
    { immediate: true },
  );
  onScopeDispose(stop);
}
