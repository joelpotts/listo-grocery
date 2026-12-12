// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useClipboard } from '@/composables/useClipboard';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('useClipboard', () => {
  it('writes with the clipboard API', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    expect(await useClipboard().write('hello')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('hello');
  });

  it('falls back to a hidden textarea when writeText rejects', async () => {
    vi.stubGlobal('navigator', {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error()) },
    });
    let copied = '';
    document.execCommand = vi.fn((command: string) => {
      copied = (document.activeElement as HTMLTextAreaElement).value;
      return command === 'copy';
    });

    expect(await useClipboard().write('hello')).toBe(true);
    expect(copied).toBe('hello');
    expect(document.querySelector('textarea')).toBeNull();
  });

  it('returns false when both paths fail', async () => {
    vi.stubGlobal('navigator', {});
    document.execCommand = vi.fn(() => false);

    expect(await useClipboard().write('hello')).toBe(false);
  });

  it('reads the clipboard, or null when it cannot', async () => {
    vi.stubGlobal('navigator', { clipboard: { readText: vi.fn().mockResolvedValue('pasted') } });
    const clipboard = useClipboard();
    expect(clipboard.canRead.value).toBe(true);
    expect(await clipboard.read()).toBe('pasted');

    vi.stubGlobal('navigator', { clipboard: { readText: vi.fn().mockRejectedValue(new Error()) } });
    expect(await useClipboard().read()).toBeNull();

    vi.stubGlobal('navigator', {});
    const none = useClipboard();
    expect(none.canRead.value).toBe(false);
    expect(await none.read()).toBeNull();
  });
});
