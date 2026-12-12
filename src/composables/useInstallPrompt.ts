import { readonly, ref } from 'vue';
import type { Ref } from 'vue';

/** The `beforeinstallprompt` event, which TypeScript's DOM types don't include. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// The browser fires the event once, early: it is module state so any component can use it later.
let keptEvent: BeforeInstallPromptEvent | undefined;
const canInstall = ref(false);
// True once the app was installed during this visit (appinstalled, or the prompt was accepted).
const isInstalled = ref(false);

function clearEvent(): void {
  keptEvent = undefined;
  canInstall.value = false;
}

function handleInstalled(): void {
  clearEvent();
  isInstalled.value = true;
}

/** Call once in main.ts before app.mount(), so an early beforeinstallprompt is not lost. */
export function captureInstallPrompt(target: Window = window): void {
  target.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    keptEvent = event as BeforeInstallPromptEvent;
    canInstall.value = true;
  });
  target.addEventListener('appinstalled', handleInstalled);
}

/** Shows the install prompt; an event can be used once, so it is cleared either way. */
async function install(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const event = keptEvent;
  if (event === undefined) {
    return 'unavailable';
  }
  clearEvent();
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === 'accepted') {
      isInstalled.value = true;
    }
    return outcome;
  } catch {
    // The browser refused to show the prompt: there is nothing to install from now.
    return 'unavailable';
  }
}

/** Install state for components (PLAN §8.4, §11.5). */
export function useInstallPrompt(): {
  canInstall: Readonly<Ref<boolean>>;
  /** True once Listo was installed during this visit. */
  isInstalled: Readonly<Ref<boolean>>;
  install(): Promise<'accepted' | 'dismissed' | 'unavailable'>;
} {
  return { canInstall: readonly(canInstall), isInstalled: readonly(isInstalled), install };
}
