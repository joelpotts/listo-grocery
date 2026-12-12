import { onScopeDispose, readonly, ref } from 'vue';
import type { Ref } from 'vue';

function warnInDev(message: string, error: unknown): void {
  if (import.meta.env.DEV) {
    console.warn(message, error);
  }
}

/**
 * Keeps the screen on while the calling component is mounted, where supported (PLAN §7.6, §11.6).
 * Without the API, or when a request is rejected, it does nothing and fails silently.
 */
export function useWakeLock(): { isActive: Readonly<Ref<boolean>> } {
  const isActive = ref(false);
  let sentinel: WakeLockSentinel | null = null;
  let isStopped = false;

  function handleRelease(): void {
    sentinel = null;
    isActive.value = false;
  }

  async function request(): Promise<void> {
    if (!('wakeLock' in navigator)) {
      return;
    }
    try {
      const acquired = await navigator.wakeLock.request('screen');
      if (isStopped) {
        await acquired.release();
        return;
      }
      sentinel = acquired;
      isActive.value = true;
      acquired.addEventListener('release', handleRelease);
    } catch (error) {
      warnInDev('wake lock request failed', error);
    }
  }

  function handleVisibilityChange(): void {
    // A held sentinel survives; the browser releases it when the page was hidden.
    if (document.visibilityState === 'visible' && sentinel === null) {
      void request();
    }
  }

  async function release(): Promise<void> {
    const held = sentinel;
    sentinel = null;
    isActive.value = false;
    try {
      await held?.release();
    } catch (error) {
      warnInDev('wake lock release failed', error);
    }
  }

  document.addEventListener('visibilitychange', handleVisibilityChange);
  void request();

  onScopeDispose(() => {
    isStopped = true;
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    void release();
  });

  return { isActive: readonly(isActive) };
}
