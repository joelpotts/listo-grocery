import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useImportFile } from '@/composables/useImportFile';
import { copy } from '@/domain/copy';
import { checkForUpdate } from '@/pwa';
import { MAX_JSON_FILE_BYTES } from '@/sharing/decode';
import { useImportSessionStore } from '@/stores/importSession';
import backupV1 from '../../fixtures/backup-v1.json';

vi.mock('@/pwa', () => ({ checkForUpdate: vi.fn(() => Promise.resolve()) }));

const shareFileJson = '{"v":1,"t":"section","d":{"n":"Garden","i":[["Seeds"]],"s":[]}}';

function fileOf(text: string, size?: number): { file: File; read: ReturnType<typeof vi.fn> } {
  const file = new File([text], 'file.json', { type: 'application/json' });
  const read = vi.fn(() => Promise.resolve(text));
  Object.defineProperty(file, 'text', { value: read });
  if (size !== undefined) {
    Object.defineProperty(file, 'size', { value: size });
  }
  return { file, read };
}

describe('useImportFile', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.mocked(checkForUpdate).mockClear();
  });

  it('shows too_large without reading a file over 10 MB', async () => {
    const { file, read } = fileOf('{}', MAX_JSON_FILE_BYTES + 1);

    await useImportFile().importFile(file);

    expect(read).not.toHaveBeenCalled();
    expect(useImportSessionStore().error).toEqual({
      kind: 'too_large',
      message: copy.importErrors.too_large,
      slot: 'alert',
    });
  });

  it('reads a file of exactly 10 MB', async () => {
    const { file, read } = fileOf(shareFileJson, MAX_JSON_FILE_BYTES);

    await useImportFile().importFile(file);

    expect(read).toHaveBeenCalledOnce();
    expect(useImportSessionStore().envelope?.d.n).toBe('Garden');
  });

  it('shows unreadable when the file cannot be read', async () => {
    const { file, read } = fileOf('{}');
    read.mockRejectedValue(new Error('gone'));

    await useImportFile().importFile(file);

    expect(useImportSessionStore().error?.kind).toBe('unreadable');
    expect(useImportSessionStore().error?.slot).toBe('alert');
  });

  it('shows unreadable for text that is not JSON', async () => {
    await useImportFile().importFile(fileOf('not json').file);

    expect(useImportSessionStore().error?.message).toBe(copy.importErrors.unreadable);
  });

  it('shows the newer-version text and checks for an update once for a v2 backup', async () => {
    const newer = JSON.stringify({ ...backupV1, v: 2 });

    await useImportFile().importFile(fileOf(newer).file);

    expect(useImportSessionStore().error?.message).toBe(copy.importErrors.newer_version);
    expect(checkForUpdate).toHaveBeenCalledOnce();
  });

  it('shows the backup preview for a backup', async () => {
    await useImportFile().importFile(fileOf(JSON.stringify(backupV1)).file);

    const session = useImportSessionStore();
    expect(session.backup?.data.sections).toHaveLength(3);
    expect(session.envelope).toBeNull();
    expect(session.error).toBeNull();
  });

  it('shows the share preview for an envelope', async () => {
    await useImportFile().importFile(fileOf(shareFileJson).file);

    const session = useImportSessionStore();
    expect(session.envelope?.d.n).toBe('Garden');
    expect(session.code).toBeNull();
    expect(session.fromLink).toBe(false);
    expect(session.backup).toBeNull();
  });
});
