// @vitest-environment happy-dom
import { effectScope, nextTick } from 'vue';
import type { EffectScope } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useWakeLock } from '@/composables/useWakeLock';

class FakeSentinel extends EventTarget {
  release = vi.fn(() => Promise.resolve());

  /** What the browser does when it takes the lock back. */
  fireRelease(): void {
    this.dispatchEvent(new Event('release'));
  }
}

let sentinels: FakeSentinel[];
let request: ReturnType<typeof vi.fn>;
let scope: EffectScope | undefined;

function stubWakeLock(): void {
  sentinels = [];
  request = vi.fn(() => {
    const sentinel = new FakeSentinel();
    sentinels.push(sentinel);
    return Promise.resolve(sentinel);
  });
  vi.stubGlobal('navigator', { wakeLock: { request } });
}

function mountComposable(): ReturnType<typeof useWakeLock> {
  scope = effectScope();
  const result = scope.run(() => useWakeLock());
  if (result === undefined) {
    throw new Error('scope did not run');
  }
  return result;
}

async function settle(): Promise<void> {
  await nextTick();
  await Promise.resolve();
  await nextTick();
}

function becomeVisible(): void {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  stubWakeLock();
});

afterEach(() => {
  scope?.stop();
  scope = undefined;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('useWakeLock', () => {
  it('requests a screen lock on mount and is active', async () => {
    const { isActive } = mountComposable();
    await settle();

    expect(request).toHaveBeenCalledWith('screen');
    expect(isActive.value).toBe(true);
  });

  it('releases the sentinel on unmount and stops listening', async () => {
    const { isActive } = mountComposable();
    await settle();

    scope?.stop();
    await settle();
    becomeVisible();
    await settle();

    expect(sentinels[0]?.release).toHaveBeenCalledOnce();
    expect(isActive.value).toBe(false);
    expect(request).toHaveBeenCalledOnce();
  });

  it('does not request again on visible while the sentinel is held', async () => {
    mountComposable();
    await settle();

    becomeVisible();
    await settle();

    expect(request).toHaveBeenCalledOnce();
  });

  it('follows the release event and requests again on visible', async () => {
    const { isActive } = mountComposable();
    await settle();

    sentinels[0]?.fireRelease();
    expect(isActive.value).toBe(false);

    becomeVisible();
    await settle();

    expect(request).toHaveBeenCalledTimes(2);
    expect(isActive.value).toBe(true);
  });

  it('does nothing when the API is missing', async () => {
    vi.stubGlobal('navigator', {});

    const { isActive } = mountComposable();
    await settle();
    becomeVisible();
    await settle();

    expect(isActive.value).toBe(false);
    expect(() => scope?.stop()).not.toThrow();
  });

  it('stays inactive when the request is rejected', async () => {
    request.mockRejectedValue(new DOMException('denied', 'NotAllowedError'));

    const { isActive } = mountComposable();
    await settle();

    expect(isActive.value).toBe(false);
  });

  it('ignores an error while releasing', async () => {
    const { isActive } = mountComposable();
    await settle();
    sentinels[0]?.release.mockRejectedValue(new Error('gone'));

    expect(() => scope?.stop()).not.toThrow();
    await settle();

    expect(isActive.value).toBe(false);
  });
});
