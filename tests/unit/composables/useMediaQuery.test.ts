// @vitest-environment happy-dom
import { effectScope } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useMediaQuery } from '@/composables/useMediaQuery';
import { mockMatchMedia } from '../components/mockMatchMedia';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useMediaQuery', () => {
  it('starts with the current match and follows changes', () => {
    const media = mockMatchMedia(false);
    const scope = effectScope();
    const matches = scope.run(() => useMediaQuery('(min-width: 1024px)'));

    expect(matches?.value).toBe(false);

    media.setMatches(true);

    expect(matches?.value).toBe(true);
    scope.stop();
  });

  it('removes its listener when the scope is disposed', () => {
    const media = mockMatchMedia(false);
    const scope = effectScope();
    scope.run(() => useMediaQuery('(min-width: 1024px)'));

    scope.stop();

    expect(media.removeEventListener).toHaveBeenCalledTimes(1);
    expect(media.removeEventListener.mock.calls[0]?.[0]).toBe('change');
  });

  it('is false where matchMedia does not exist', () => {
    vi.stubGlobal('matchMedia', undefined);
    const scope = effectScope();

    expect(scope.run(() => useMediaQuery('(min-width: 1024px)'))?.value).toBe(false);
    scope.stop();
  });
});
