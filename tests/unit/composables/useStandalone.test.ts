// @vitest-environment happy-dom
import { effectScope } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useStandalone } from '@/composables/useStandalone';
import { mockViewport } from '../components/mockMatchMedia';

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'standalone');
});

function readStandalone(): boolean | undefined {
  const scope = effectScope();
  const result = scope.run(() => useStandalone())?.value;
  scope.stop();
  return result;
}

describe('useStandalone', () => {
  it('is true for display-mode standalone', () => {
    mockViewport(390, { isStandalone: true });

    expect(readStandalone()).toBe(true);
  });

  it('is true for iOS navigator.standalone', () => {
    mockViewport(390);
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });

    expect(readStandalone()).toBe(true);
  });

  it('is false in a browser tab', () => {
    mockViewport(390);

    expect(readStandalone()).toBe(false);
  });
});
