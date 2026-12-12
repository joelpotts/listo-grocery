import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import type { Router } from 'vue-router';

import type { ExportOutcome } from '@/composables/useBackupExport';
import * as backupModule from '@/db/backup';
import type { Backup } from '@/db/backup';
import { resetClock } from '@/db/clock';
import { copy } from '@/domain/copy';
import { useImportSessionStore } from '@/stores/importSession';
import * as maintenance from '@/db/maintenance';
import { useToastStore } from '@/stores/toast';
import { useUndoStore } from '@/stores/undo';
import ImportView from '@/views/ImportView.vue';
import backupV1 from '../../fixtures/backup-v1.json';
import { mockViewport } from '../components/mockMatchMedia';
import { seedLibrary } from '../helpers/builders';
import { readDataTables, resetDb } from '../helpers/db';

const exportBackup = vi.hoisted(() => vi.fn<() => Promise<ExportOutcome>>());
vi.mock('@/composables/useBackupExport', () => ({ useBackupExport: () => ({ exportBackup }) }));
vi.mock('@/pwa', () => ({ checkForUpdate: vi.fn(() => Promise.resolve()) }));
vi.mock('@/import/qrScanner', () => ({
  hasCamera: vi.fn(() => Promise.resolve(true)),
  scanImage: vi.fn(),
  createScanner: vi.fn(),
}));
vi.mock('@/db/backup', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/db/backup')>();
  return {
    ...actual,
    replaceAllData: vi.fn(actual.replaceAllData),
    mergeBackup: vi.fn(actual.mergeBackup),
  };
});

const backup = backupV1 as unknown as Backup;
const stub = { render: () => null };

let wrapper: ReturnType<typeof mount> | undefined;
let router: Router;
let titleTarget: HTMLElement;
let actionsTarget: HTMLElement;

async function mountPreview(): Promise<void> {
  mockViewport(360, { isStandalone: false });
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: stub },
      { path: '/import', component: stub },
    ],
  });
  await router.push('/import');
  const pinia = createPinia();
  setActivePinia(pinia);
  wrapper = mount(ImportView, { global: { plugins: [pinia, router] }, attachTo: document.body });
  useImportSessionStore().showBackup(backup);
  await flushPromises();
}

const buttonNamed = (name: string): HTMLButtonElement | undefined =>
  Array.from(document.body.querySelectorAll('button')).find(
    (button) => button.textContent.trim() === name,
  );

async function click(name: string): Promise<void> {
  const button = buttonNamed(name);
  if (button === undefined) {
    throw new Error(`No button named ${name}`);
  }
  button.click();
  await flushPromises();
}

const dialogText = (): string => document.querySelector('[role="alertdialog"]')?.textContent ?? '';
const toastMessage = (): string | undefined => useToastStore().current?.message;
const expectToast = (message: string): Promise<void> =>
  vi.waitFor(() => expect(toastMessage()).toBe(message));

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

beforeEach(async () => {
  await resetDb();
  titleTarget = document.createElement('div');
  titleTarget.id = 'app-bar-title';
  actionsTarget = document.createElement('div');
  actionsTarget.id = 'app-bar-actions';
  document.body.append(titleTarget, actionsTarget);
  exportBackup.mockReset();
  vi.mocked(backupModule.replaceAllData).mockReset();
  vi.mocked(backupModule.mergeBackup).mockReset();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  titleTarget.remove();
  actionsTarget.remove();
  resetClock();
  vi.restoreAllMocks();
});

describe('ImportView backup preview', () => {
  it('shows the summary and both actions', async () => {
    await mountPreview();

    expect(document.body.textContent).toContain(
      'Backup from 9 Dec 2026: 3 sections, 2 subsections, 7 items, 2 lists.',
    );
    expect(document.body.textContent).toContain(copy.restoreBackupTitle);
    expect(buttonNamed(copy.replaceAllMyData)).toBeDefined();
    expect(buttonNamed(copy.mergeBackupButton)).toBeDefined();
  });

  it('goes back to the input page with Back', async () => {
    await mountPreview();

    await click(copy.back);

    expect(useImportSessionStore().backup).toBeNull();
    expect(document.body.textContent).toContain(copy.importChooseFile);
  });
});

describe('Replace all my data', () => {
  it('confirms with the current counts and starts on Cancel', async () => {
    await seedLibrary({ Dinner: { Risotto: ['Rice'] } });
    await mountPreview();

    await click(copy.replaceAllMyData);

    expect(dialogText()).toContain(copy.replaceAllDataTitle);
    expect(dialogText()).toContain('Your 1 section will be deleted.');
    const focused = document.activeElement?.textContent.trim();
    expect(focused).toBe(copy.cancel);
  });

  it('on an empty database shows the short message and replaces without exporting', async () => {
    await mountPreview();

    await click(copy.replaceAllMyData);
    expect(dialogText()).toContain(copy.replaceConfirm({ sections: 0, lists: 0 }));
    expect(dialogText()).not.toContain('deleted');
    await click(copy.replaceConfirmButton);

    await expectToast(copy.backupRestored);
    expect(exportBackup).not.toHaveBeenCalled();
    expect((await readDataTables()).sections).toHaveLength(3);
    expect(router.currentRoute.value.path).toBe('/');
  });

  it('Cancel changes nothing', async () => {
    await mountPreview();
    await click(copy.replaceAllMyData);

    await click(copy.cancel);

    expect(backupModule.replaceAllData).not.toHaveBeenCalled();
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
  });

  it.each<ExportOutcome>(['cancelled', 'failed'])(
    'an export that is %s replaces nothing and keeps the preview',
    async (outcome) => {
      await seedLibrary({ Dinner: { Risotto: ['Rice'] } });
      const before = await readDataTables();
      exportBackup.mockResolvedValue(outcome);
      await mountPreview();

      await click(copy.replaceAllMyData);
      await click(copy.replaceConfirmButton);

      await expectToast(copy.replaceNotDone);
      expect(copy.replaceNotDone).toBe(
        'Nothing was replaced. Save a backup of your current data first.',
      );
      expect(await readDataTables()).toEqual(before);
      expect(exportBackup).toHaveBeenCalledWith({ silent: true });
      expect(buttonNamed(copy.replaceAllMyData)?.disabled).toBe(false);
      expect(router.currentRoute.value.path).toBe('/import');
    },
  );

  it('replaces after a saved export and goes to the lists with the restored toast', async () => {
    await seedLibrary({ Dinner: { Risotto: ['Rice'] } });
    exportBackup.mockResolvedValue('saved');
    await mountPreview();

    await click(copy.replaceAllMyData);
    await click(copy.replaceConfirmButton);

    await expectToast(copy.backupRestored);
    expect(useToastStore().current?.action).toBeUndefined();
    const { sections } = await readDataTables();
    expect((sections ?? []).map((section) => (section as { id: string }).id).sort()).toEqual([
      'sec-breakfast',
      'sec-cleaning',
      'sec-dinner',
    ]);
    expect(router.currentRoute.value.path).toBe('/');
  });

  it('shows the same toast and keeps the preview when the write rejects', async () => {
    vi.mocked(backupModule.replaceAllData).mockRejectedValue(new Error('write failed'));
    await mountPreview();

    await click(copy.replaceAllMyData);
    await click(copy.replaceConfirmButton);

    await expectToast(copy.replaceNotDone);
    expect(buttonNamed(copy.replaceAllMyData)).toBeDefined();
    expect(buttonNamed(copy.replaceAllMyData)?.disabled).toBe(false);
  });

  it('disables both buttons while it runs', async () => {
    const pending = deferred<'replaced'>();
    vi.mocked(backupModule.replaceAllData).mockReturnValue(pending.promise);
    await mountPreview();

    await click(copy.replaceAllMyData);
    await click(copy.replaceConfirmButton);

    expect(buttonNamed(copy.replaceAllMyData)?.disabled).toBe(true);
    expect(buttonNamed(copy.mergeBackupButton)?.disabled).toBe(true);
    pending.resolve('replaced');
    await flushPromises();
  });
});

describe('Replace all my data, safety', () => {
  it('drops a pending Undo before replacing', async () => {
    exportBackup.mockResolvedValue('saved');
    await mountPreview();
    const toastId = useToastStore().show({ message: 'Deleted Dinner' });
    useUndoStore().set({ toastId, snapshot: {} as never });

    await click(copy.replaceAllMyData);
    await click(copy.replaceConfirmButton);

    await expectToast(copy.backupRestored);
    expect(useUndoStore().pending).toBeNull();
    expect((await readDataTables()).sections).toHaveLength(3);
  });

  it('shows the not-replaced toast and no dialog when counting the data rejects', async () => {
    vi.spyOn(maintenance, 'countData').mockRejectedValue(new Error('read failed'));
    await mountPreview();

    await click(copy.replaceAllMyData);

    await expectToast(copy.replaceNotDone);
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
  });

  it('puts focus back on Replace all my data after a cancelled export', async () => {
    await seedLibrary({ Dinner: { Risotto: ['Rice'] } });
    exportBackup.mockResolvedValue('cancelled');
    await mountPreview();

    await click(copy.replaceAllMyData);
    await click(copy.replaceConfirmButton);

    await expectToast(copy.replaceNotDone);
    await vi.waitFor(() => expect(document.activeElement).toBe(buttonNamed(copy.replaceAllMyData)));
  });

  it('does not pull the user back to the lists when they left while it ran', async () => {
    const pending = deferred<'replaced'>();
    vi.mocked(backupModule.replaceAllData).mockReturnValue(pending.promise);
    await mountPreview();
    await click(copy.replaceAllMyData);
    await click(copy.replaceConfirmButton);

    const push = vi.spyOn(router, 'push');
    wrapper?.unmount();
    wrapper = undefined;
    pending.resolve('replaced');
    await flushPromises();

    expect(push).not.toHaveBeenCalled();
    expect(toastMessage()).toBe(copy.backupRestored);
  });
});

describe('Merge', () => {
  it('does not pull the user back to the lists when they left while it ran', async () => {
    const pending = deferred<void>();
    vi.mocked(backupModule.mergeBackup).mockReturnValue(pending.promise);
    await mountPreview();
    await click(copy.mergeBackupButton);

    const push = vi.spyOn(router, 'push');
    wrapper?.unmount();
    wrapper = undefined;
    pending.resolve();
    await flushPromises();

    expect(push).not.toHaveBeenCalled();
    expect(toastMessage()).toBe(copy.backupMerged);
  });

  it('merges, goes to the lists and shows the merged toast', async () => {
    await mountPreview();

    await click(copy.mergeBackupButton);

    await expectToast(copy.backupMerged);
    expect(useToastStore().current?.action).toBeUndefined();
    expect((await readDataTables()).sections).toHaveLength(3);
    expect(router.currentRoute.value.path).toBe('/');
  });

  it('shows the failure toast and keeps the preview when the write rejects', async () => {
    vi.mocked(backupModule.mergeBackup).mockRejectedValue(new Error('write failed'));
    await mountPreview();

    await click(copy.mergeBackupButton);

    await expectToast(copy.mergeBackupFailed);
    expect(buttonNamed(copy.mergeBackupButton)?.disabled).toBe(false);
    expect(router.currentRoute.value.path).toBe('/import');
  });

  it('disables both buttons while it runs', async () => {
    const pending = deferred<void>();
    vi.mocked(backupModule.mergeBackup).mockReturnValue(pending.promise);
    await mountPreview();

    await click(copy.mergeBackupButton);

    expect(buttonNamed(copy.replaceAllMyData)?.disabled).toBe(true);
    expect(buttonNamed(copy.mergeBackupButton)?.disabled).toBe(true);
    pending.resolve();
    await flushPromises();
  });
});
