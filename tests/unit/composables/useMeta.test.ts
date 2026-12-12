import 'fake-indexeddb/auto';
// @vitest-environment happy-dom
import { effectScope } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useMeta } from '@/composables/useMeta';
import { setMeta } from '@/db/metaRepo';

import { resetDb } from '../helpers/db';

beforeEach(resetDb);

describe('useMeta', () => {
  it('is undefined while loading, then every key, and follows writes', async () => {
    const scope = effectScope();
    const meta = scope.run(() => useMeta(['lastBackupAt', 'firstDataAt']));
    expect(meta?.value).toBeUndefined();

    await vi.waitFor(() =>
      expect(meta?.value).toEqual({ lastBackupAt: undefined, firstDataAt: undefined }),
    );
    expect(Object.keys(meta?.value ?? {})).toEqual(['lastBackupAt', 'firstDataAt']);

    await setMeta('lastBackupAt', 42);
    await vi.waitFor(() => expect(meta?.value?.lastBackupAt).toBe(42));
    scope.stop();
  });
});
