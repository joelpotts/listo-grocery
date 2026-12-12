// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const registerSW = vi.hoisted(() => vi.fn());
vi.mock('virtual:pwa-register', () => ({ registerSW }));

type PwaModule = typeof import('@/pwa');
type RegisterOptions = {
  immediate: boolean;
  onRegisteredSW: (url: string, registration: ServiceWorkerRegistration) => void;
  onNeedRefresh?: unknown;
};

const MINUTE_MS = 60_000;

async function loadPwa(): Promise<PwaModule> {
  vi.resetModules();
  return import('@/pwa');
}

function register(update: () => Promise<void>): RegisterOptions {
  const options = registerSW.mock.calls[0]?.[0] as RegisterOptions;
  options.onRegisteredSW('/sw.js', { update } as unknown as ServiceWorkerRegistration);
  return options;
}

function showPage(): void {
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('pwa', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    registerSW.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('registers immediately without a refresh prompt', async () => {
    const { setupPwa } = await loadPwa();
    setupPwa();
    const options = registerSW.mock.calls[0]?.[0] as RegisterOptions;
    expect(options.immediate).toBe(true);
    expect(options.onNeedRefresh).toBeUndefined();
  });

  it('checks once on registration, not again after 59 minutes, but again after 60', async () => {
    const { setupPwa } = await loadPwa();
    const update = vi.fn().mockResolvedValue(undefined);
    setupPwa();
    register(update);
    expect(update).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(59 * MINUTE_MS);
    showPage();
    expect(update).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(MINUTE_MS);
    showPage();
    expect(update).toHaveBeenCalledTimes(2);
  });

  it('checkForUpdate ignores the interval', async () => {
    const { setupPwa, checkForUpdate } = await loadPwa();
    const update = vi.fn().mockResolvedValue(undefined);
    setupPwa();
    register(update);
    await checkForUpdate();
    await checkForUpdate();
    expect(update).toHaveBeenCalledTimes(3);
  });

  it('ignores a rejected update', async () => {
    const { setupPwa, checkForUpdate } = await loadPwa();
    const update = vi.fn().mockRejectedValue(new TypeError('offline'));
    setupPwa();
    register(update);
    await expect(checkForUpdate()).resolves.toBeUndefined();
  });

  it('does nothing before a registration exists', async () => {
    const { checkForUpdate } = await loadPwa();
    await expect(checkForUpdate()).resolves.toBeUndefined();
  });
});
