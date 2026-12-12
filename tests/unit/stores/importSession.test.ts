import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { copy } from '@/domain/copy';
import { checkForUpdate } from '@/pwa';
import { useImportSessionStore } from '@/stores/importSession';

import { listEnvelope } from '../../fixtures/share-codes';

vi.mock('@/pwa', () => ({ checkForUpdate: vi.fn(() => Promise.resolve()) }));

beforeEach(() => {
  setActivePinia(createPinia());
  vi.mocked(checkForUpdate).mockClear();
});

describe('importSession store', () => {
  it('holds a preview and clears the error', () => {
    const session = useImportSessionStore();
    session.showError('unreadable', 'paste');

    session.showPreview(listEnvelope, '1.abc', { fromLink: true });

    expect(session.envelope).toEqual(listEnvelope);
    expect(session.code).toBe('1.abc');
    expect(session.fromLink).toBe(true);
    expect(session.error).toBeNull();
  });

  it.each(['unreadable', 'newer_version', 'too_large'] as const)(
    'looks up the text for %s',
    (kind) => {
      const session = useImportSessionStore();

      session.showError(kind, 'alert');

      expect(session.error).toEqual({ kind, message: copy.importErrors[kind], slot: 'alert' });
    },
  );

  it('asks for an update only for a newer version', () => {
    const session = useImportSessionStore();

    session.showError('unreadable', 'paste');
    expect(checkForUpdate).not.toHaveBeenCalled();
    session.showError('newer_version', 'paste');

    expect(checkForUpdate).toHaveBeenCalledTimes(1);
  });

  it('resets everything', () => {
    const session = useImportSessionStore();
    session.showPreview(listEnvelope, '1.abc', { fromLink: true });
    session.showError('too_large', 'alert');

    session.reset();

    expect(session.envelope).toBeNull();
    expect(session.code).toBeNull();
    expect(session.fromLink).toBe(false);
    expect(session.error).toBeNull();
  });
});
