import { onScopeDispose, readonly, ref } from 'vue';
import type { Ref } from 'vue';

const STANDALONE_QUERY = '(display-mode: standalone)';

function isIosStandalone(): boolean {
  return (navigator as { standalone?: boolean }).standalone === true;
}

/** True when the app runs installed (display-mode standalone, or iOS `navigator.standalone`). */
export function useStandalone(): Readonly<Ref<boolean>> {
  const isStandalone = ref(false);
  if (typeof window === 'undefined') {
    return readonly(isStandalone);
  }

  const mediaQueryList =
    typeof window.matchMedia === 'function' ? window.matchMedia(STANDALONE_QUERY) : undefined;
  isStandalone.value = mediaQueryList?.matches === true || isIosStandalone();

  function handleChange(event: MediaQueryListEvent): void {
    isStandalone.value = event.matches || isIosStandalone();
  }

  mediaQueryList?.addEventListener('change', handleChange);
  onScopeDispose(() => {
    mediaQueryList?.removeEventListener('change', handleChange);
  });

  return readonly(isStandalone);
}
