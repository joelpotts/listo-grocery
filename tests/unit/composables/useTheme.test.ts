// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getMeta, setMeta } from '@/db/metaRepo';
import { resetDb } from '../helpers/db';

const STORAGE_KEY = 'listo.theme';

/** Loads a fresh copy of the module, because the shared theme ref starts from localStorage once. */
async function loadUseTheme(): Promise<typeof import('@/composables/useTheme')> {
  vi.resetModules();
  return import('@/composables/useTheme');
}

beforeEach(async () => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  await resetDb();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.doUnmock('@/db/metaRepo');
});

describe('useTheme', () => {
  it('starts as system without a stored theme', async () => {
    const { useTheme } = await loadUseTheme();

    expect(useTheme().theme.value).toBe('system');
  });

  it.each(['light', 'dark'] as const)(
    'starts as %s from localStorage before initTheme',
    async (stored) => {
      localStorage.setItem(STORAGE_KEY, stored);
      const { useTheme } = await loadUseTheme();

      expect(useTheme().theme.value).toBe(stored);
    },
  );

  it('treats an unknown stored value as system', async () => {
    localStorage.setItem(STORAGE_KEY, 'purple');
    const { useTheme } = await loadUseTheme();

    expect(useTheme().theme.value).toBe('system');
  });

  it('setTheme("dark") writes meta, localStorage and data-theme', async () => {
    const { useTheme } = await loadUseTheme();
    const { theme, setTheme } = useTheme();

    await setTheme('dark');

    expect(await getMeta('theme')).toBe('dark');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(theme.value).toBe('dark');
  });

  it('setTheme("system") removes data-theme and the stored mirror', async () => {
    const { useTheme } = await loadUseTheme();
    const { theme, setTheme } = useTheme();
    await setTheme('light');

    await setTheme('system');

    expect(await getMeta('theme')).toBe('system');
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    expect(theme.value).toBe('system');
  });

  it('applyTheme updates the ref, localStorage and data-theme but not meta', async () => {
    const { useTheme } = await loadUseTheme();
    const { theme, applyTheme } = useTheme();

    applyTheme('light');

    expect(theme.value).toBe('light');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(await getMeta('theme')).toBeUndefined();
  });

  it('shares one state between callers', async () => {
    const { useTheme } = await loadUseTheme();

    await useTheme().setTheme('dark');

    expect(useTheme().theme.value).toBe('dark');
  });

  it('still applies the theme when localStorage is blocked', async () => {
    const { useTheme } = await loadUseTheme();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    await useTheme().setTheme('dark');

    expect(useTheme().theme.value).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});

describe('initTheme', () => {
  it('lets meta.theme win over localStorage', async () => {
    localStorage.setItem(STORAGE_KEY, 'dark');
    await setMeta('theme', 'light');
    const { initTheme, useTheme } = await loadUseTheme();

    await initTheme();

    expect(useTheme().theme.value).toBe('light');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('falls back to system when meta has no theme', async () => {
    localStorage.setItem(STORAGE_KEY, 'dark');
    document.documentElement.dataset.theme = 'dark';
    const { initTheme, useTheme } = await loadUseTheme();

    await initTheme();

    expect(useTheme().theme.value).toBe('system');
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });

  it('resolves and keeps the localStorage value when getMeta rejects', async () => {
    localStorage.setItem(STORAGE_KEY, 'dark');
    vi.resetModules();
    vi.doMock('@/db/metaRepo', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/db/metaRepo')>()),
      getMeta: () => Promise.reject(new Error('IndexedDB is unavailable')),
    }));
    const { initTheme, useTheme } = await import('@/composables/useTheme');
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await expect(initTheme()).resolves.toBeUndefined();

    expect(useTheme().theme.value).toBe('dark');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('dark');
  });
});
