// @vitest-environment happy-dom
import { effectScope } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useBreakpoints } from '@/composables/useBreakpoints';
import { mockViewport } from '../components/mockMatchMedia';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useBreakpoints', () => {
  it.each([
    { width: 767, isNavbar: false, isWide: false },
    { width: 768, isNavbar: true, isWide: false },
    { width: 1023, isNavbar: true, isWide: false },
    { width: 1024, isNavbar: true, isWide: true },
  ])('at $width px: isNavbar $isNavbar, isWide $isWide', ({ width, isNavbar, isWide }) => {
    mockViewport(width);
    const scope = effectScope();
    const result = scope.run(() => useBreakpoints());

    expect(result?.isNavbar.value).toBe(isNavbar);
    expect(result?.isWide.value).toBe(isWide);
    scope.stop();
  });

  it('follows a change of width', () => {
    const viewport = mockViewport(390);
    const scope = effectScope();
    const result = scope.run(() => useBreakpoints());

    viewport.setWidth(1280);

    expect(result?.isNavbar.value).toBe(true);
    expect(result?.isWide.value).toBe(true);
    scope.stop();
  });
});
