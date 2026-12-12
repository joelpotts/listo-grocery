import { describe, expect, it } from 'vitest';

import type { ImportChoice } from '@/domain/types';
import { effectiveChoice } from '@/sharing/importOutcome';

describe('effectiveChoice', () => {
  it.each<[ImportChoice, string | undefined, string, boolean, ImportChoice]>([
    ['merge', 'a', 'a', false, 'merge'],
    ['merge', 'a', 'b', false, 'new'],
    ['merge', undefined, 'b', false, 'new'],
    ['replace', 'a', 'b', true, 'replace'],
    ['replace', 'a', 'b', false, 'new'],
    ['new', undefined, 'b', false, 'new'],
    ['keepBoth', 'a', 'b', false, 'keepBoth'],
  ])(
    'tapped %s (clash %s, saved %s, snapshot %s) reads as %s',
    (tapped, clashId, savedId, hasSnapshot, expected) => {
      expect(effectiveChoice(tapped, { clashId, savedId, hasSnapshot })).toBe(expected);
    },
  );
});
