// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Outcome = 'accepted' | 'dismissed';

async function loadFresh(): Promise<typeof import('@/composables/useInstallPrompt')> {
  vi.resetModules();
  const module = await import('@/composables/useInstallPrompt');
  module.captureInstallPrompt(window);
  return module;
}

function dispatchPrompt(outcome: Outcome): { event: Event; prompt: ReturnType<typeof vi.fn> } {
  const prompt = vi.fn(() => Promise.resolve());
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt,
    userChoice: Promise.resolve({ outcome }),
  });
  window.dispatchEvent(event);
  return { event, prompt };
}

describe('useInstallPrompt', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.restoreAllMocks());

  it('prevents the event and makes canInstall true', async () => {
    const { useInstallPrompt } = await loadFresh();
    expect(useInstallPrompt().canInstall.value).toBe(false);

    const { event } = dispatchPrompt('accepted');

    expect(event.defaultPrevented).toBe(true);
    expect(useInstallPrompt().canInstall.value).toBe(true);
  });

  it.each<Outcome>(['accepted', 'dismissed'])(
    'install() returns %s and clears it',
    async (outcome) => {
      const { useInstallPrompt } = await loadFresh();
      const { prompt } = dispatchPrompt(outcome);
      const installer = useInstallPrompt();

      expect(await installer.install()).toBe(outcome);

      expect(prompt).toHaveBeenCalledOnce();
      expect(installer.canInstall.value).toBe(false);
      expect(await installer.install()).toBe('unavailable');
    },
  );

  it('install() without an event is unavailable', async () => {
    const { useInstallPrompt } = await loadFresh();
    expect(await useInstallPrompt().install()).toBe('unavailable');
  });

  it('appinstalled clears the event', async () => {
    const { useInstallPrompt } = await loadFresh();
    dispatchPrompt('accepted');

    window.dispatchEvent(new Event('appinstalled'));

    expect(useInstallPrompt().canInstall.value).toBe(false);
    expect(await useInstallPrompt().install()).toBe('unavailable');
  });
});
