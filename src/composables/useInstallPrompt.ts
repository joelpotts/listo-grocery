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

function clearEvent(): void {
  keptEvent = undefined;
  canInstall.value = false;
}

/** Call once in main.ts before app.mount(), so an early beforeinstallprompt is not lost. */
export function captureInstallPrompt(target: Window = window): void {
  target.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    keptEvent = event as BeforeInstallPromptEvent;
    canInstall.value = true;
  });
  target.addEventListener('appinstalled', clearEvent);
}

/** Shows the install prompt; an event can be used once, so it is cleared either way. */
async function install(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const event = keptEvent;
  if (event === undefined) {
    return 'unavailable';
  }
  clearEvent();
  await event.prompt();
  return (await event.userChoice).outcome;
}

/** Install state for components (PLAN §8.4, §11.5). */
export function useInstallPrompt(): {
  canInstall: Readonly<Ref<boolean>>;
  install(): Promise<'accepted' | 'dismissed' | 'unavailable'>;
} {
  return { canInstall: readonly(canInstall), install };
}
