import { registerSW } from 'virtual:pwa-register';

/** Shortest time between two automatic update checks (PLAN §11.2). */
export const UPDATE_CHECK_INTERVAL_MS = 3_600_000;

let registration: ServiceWorkerRegistration | undefined;
let lastCheckAtMs = 0;

async function runUpdateCheck(): Promise<void> {
  if (!registration) return;
  lastCheckAtMs = Date.now();
  try {
    await registration.update();
  } catch {
    // Offline or the server is unreachable: the next check tries again.
  }
}

function checkWhenVisibleAfterInterval(): void {
  if (document.visibilityState !== 'visible') return;
  if (Date.now() - lastCheckAtMs < UPDATE_CHECK_INTERVAL_MS) return;
  void runUpdateCheck();
}

/** Registers the service worker and schedules update checks (PLAN §11.2). */
export function setupPwa(): void {
  // No onNeedRefresh and no updateSW(true): a new version never reloads an open page (P1).
  registerSW({
    immediate: true,
    onRegisteredSW(_url, swRegistration) {
      registration = swRegistration;
      void runUpdateCheck();
    },
  });
  document.addEventListener('visibilitychange', checkWhenVisibleAfterInterval);
}

/** Asks the browser to check for a new service worker now (used after a newer_version payload, PLAN §9.7). */
export async function checkForUpdate(): Promise<void> {
  await runUpdateCheck();
}
