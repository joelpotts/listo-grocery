// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useShare } from '@/composables/useShare';

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubNavigator(overrides: Record<string, unknown>): void {
  vi.stubGlobal('navigator', { ...overrides });
}

describe('useShare', () => {
  it('reports canShare from navigator.share', () => {
    stubNavigator({});
    expect(useShare().canShare.value).toBe(false);

    stubNavigator({ share: vi.fn() });
    expect(useShare().canShare.value).toBe(true);
  });

  it('reports canShareFiles from navigator.canShare', () => {
    stubNavigator({});
    expect(useShare().canShareFiles([])).toBe(false);

    stubNavigator({ canShare: () => true });
    expect(useShare().canShareFiles([])).toBe(true);

    stubNavigator({ canShare: () => false });
    expect(useShare().canShareFiles([])).toBe(false);
  });

  it('returns shared, cancelled or failed', async () => {
    const share = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new DOMException('closed', 'AbortError'))
      .mockRejectedValueOnce(new DOMException('no', 'NotAllowedError'));
    stubNavigator({ share });
    const sharing = useShare();

    expect(await sharing.share({ title: 'Listo: Dinner' })).toBe('shared');
    expect(await sharing.share({ title: 'Listo: Dinner' })).toBe('cancelled');
    expect(await sharing.share({ title: 'Listo: Dinner' })).toBe('failed');
  });
});
