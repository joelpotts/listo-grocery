import { onScopeDispose, readonly, ref } from 'vue';
import type { Ref } from 'vue';

/** Follows a CSS media query. `false` where `matchMedia` doesn't exist. The listener is removed when the scope is disposed. */
export function useMediaQuery(query: string): Readonly<Ref<boolean>> {
  const matches = ref(false);
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return readonly(matches);
  }

  const mediaQueryList = window.matchMedia(query);
  matches.value = mediaQueryList.matches;

  function handleChange(event: MediaQueryListEvent): void {
    matches.value = event.matches;
  }

  mediaQueryList.addEventListener('change', handleChange);
  onScopeDispose(() => {
    mediaQueryList.removeEventListener('change', handleChange);
  });

  return readonly(matches);
}
