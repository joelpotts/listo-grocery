import { describe, expect, it } from 'vitest';

import { isIos } from '@/domain/platform';

describe('isIos', () => {
  it.each([
    ['an iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 'iPhone', 5, true],
    ['an iPad on iPadOS', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 5, true],
    ['a Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 0, false],
    ['an Android phone', 'Mozilla/5.0 (Linux; Android 14; Pixel 8)', 'Linux armv81', 5, false],
  ])('%s', (_name, userAgent, platform, maxTouchPoints, expected) => {
    expect(isIos({ userAgent, platform, maxTouchPoints })).toBe(expected);
  });
});
