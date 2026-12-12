// @vitest-environment happy-dom
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { REVOKE_DOWNLOAD_URL_MS, useBackupExport } from '@/composables/useBackupExport';
import { resetClock } from '@/db/clock';
import { getMeta } from '@/db/metaRepo';
import { db } from '@/db/schema';
import { copy } from '@/domain/copy';
import { useToastStore } from '@/stores/toast';

import { seedList } from '../helpers/builders';
import { fixedClock, resetDb } from '../helpers/db';

const NOON_9_DEC = new Date(2026, 11, 9, 12).getTime();
const FILE_NAME = 'listo-backup-2026-12-09.json';
const BLOB_URL = 'blob:listo/backup';

interface Browser {
  share: ReturnType<typeof vi.fn>;
  clickedLinks: { download: string; href: string; isInBody: boolean }[];
  revokeObjectURL: ReturnType<typeof vi.fn>;
}

/** Stubs `navigator` (share when `canShare` is given), object URLs and link clicks. */
function stubBrowser(options: {
  canShare?: boolean;
  shareError?: unknown;
  downloadError?: Error;
}): Browser {
  const share = vi.fn(() =>
    options.shareError === undefined ? Promise.resolve() : Promise.reject(options.shareError),
  );
  vi.stubGlobal(
    'navigator',
    options.canShare === undefined ? {} : { canShare: () => options.canShare, share },
  );
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
    if (options.downloadError !== undefined) {
      throw options.downloadError;
    }
    return BLOB_URL;
  });
  const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  const clickedLinks: Browser['clickedLinks'] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    clickedLinks.push({
      download: this.download,
      href: this.getAttribute('href') ?? '',
      isInBody: document.body.contains(this),
    });
  });
  return { share, clickedLinks, revokeObjectURL };
}

const toastMessage = (): string | undefined => useToastStore().current?.message;

beforeEach(async () => {
  await resetDb();
  fixedClock(NOON_9_DEC);
  setActivePinia(createPinia());
  await seedList('Shopping 9 Dec', [{ name: 'Rice', checked: true }]);
});
afterEach(() => {
  resetClock();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('useBackupExport', () => {
  it('shares one backup file named for today with the title "Listo backup"', async () => {
    const browser = stubBrowser({ canShare: true });

    const outcome = await useBackupExport().exportBackup();

    expect(outcome).toBe('saved');
    expect(browser.share).toHaveBeenCalledOnce();
    const [shared] = browser.share.mock.calls[0] as [{ files: File[]; title: string }];
    expect(shared.title).toBe('Listo backup');
    expect(shared.files).toHaveLength(1);
    expect(shared.files[0]?.name).toBe(FILE_NAME);
    expect(shared.files[0]?.type).toBe('application/json');
    expect(JSON.parse(await shared.files[0]!.text())).toMatchObject({
      app: 'listo',
      kind: 'backup',
      v: 1,
      exportedAt: NOON_9_DEC,
    });
    expect(browser.clickedLinks).toEqual([]);
    expect(await getMeta('lastBackupAt')).toBe(NOON_9_DEC);
    expect(toastMessage()).toBe(copy.backupSaved);
  });

  it('returns cancelled without a toast or lastBackupAt when the share sheet is closed', async () => {
    const browser = stubBrowser({
      canShare: true,
      shareError: new DOMException('Share canceled', 'AbortError'),
    });

    const outcome = await useBackupExport().exportBackup();

    expect(outcome).toBe('cancelled');
    expect(browser.clickedLinks).toEqual([]);
    expect(await getMeta('lastBackupAt')).toBeUndefined();
    expect(toastMessage()).toBeUndefined();
  });

  it.each([
    ['share rejects with another error', { canShare: true, shareError: new TypeError('nope') }],
    ['the browser has no canShare', {}],
    ['canShare is false', { canShare: false }],
  ])('downloads the file when %s', async (_name, options) => {
    const browser = stubBrowser(options);

    const outcome = await useBackupExport().exportBackup();

    expect(outcome).toBe('saved');
    expect(browser.clickedLinks).toEqual([{ download: FILE_NAME, href: BLOB_URL, isInBody: true }]);
    expect(document.querySelector('a')).toBeNull();
    expect(await getMeta('lastBackupAt')).toBe(NOON_9_DEC);
    expect(toastMessage()).toBe(copy.backupSaved);
  });

  it('revokes the download URL only after REVOKE_DOWNLOAD_URL_MS, not right after the click', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const browser = stubBrowser({});

    expect(await useBackupExport().exportBackup()).toBe('saved');

    expect(browser.clickedLinks).toHaveLength(1);
    expect(browser.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(REVOKE_DOWNLOAD_URL_MS - 1);
    expect(browser.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(browser.revokeObjectURL).toHaveBeenCalledExactlyOnceWith(BLOB_URL);
    expect(REVOKE_DOWNLOAD_URL_MS).toBe(60_000);
  });

  it("still returns 'saved' with the saved toast when recording lastBackupAt fails", async () => {
    stubBrowser({});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(db.meta, 'put').mockRejectedValueOnce(new Error('boom'));

    const outcome = await useBackupExport().exportBackup();

    expect(outcome).toBe('saved');
    expect(toastMessage()).toBe(copy.backupSaved);
    expect(await getMeta('lastBackupAt')).toBeUndefined();
    expect(warn).toHaveBeenCalledOnce();
  });

  it.each([
    [
      'building the backup throws',
      (): void => {
        stubBrowser({ canShare: true });
        vi.spyOn(db.lists, 'toArray').mockRejectedValueOnce(new Error('boom'));
      },
    ],
    [
      'the download throws after a share error',
      (): void => {
        stubBrowser({
          canShare: true,
          shareError: new Error('nope'),
          downloadError: new Error('blocked'),
        });
      },
    ],
  ])('returns failed with the failure toast when %s', async (_name, arrange) => {
    arrange();

    const outcome = await useBackupExport().exportBackup();

    expect(outcome).toBe('failed');
    expect(await getMeta('lastBackupAt')).toBeUndefined();
    expect(toastMessage()).toBe(copy.backupSaveFailed);
    expect(copy.backupSaveFailed).toBe("Couldn't save the backup. Try again.");
  });

  it.each([
    ['saved', {}],
    ['failed', { downloadError: new Error('blocked') }],
  ] as const)('with silent: true returns %s without a toast', async (expected, options) => {
    stubBrowser(options);

    const outcome = await useBackupExport().exportBackup({ silent: true });

    expect(outcome).toBe(expected);
    expect(toastMessage()).toBeUndefined();
    expect(await getMeta('lastBackupAt')).toBe(expected === 'saved' ? NOON_9_DEC : undefined);
  });

  it('shows "Backup saved" for 3 seconds', async () => {
    stubBrowser({});

    await useBackupExport().exportBackup();

    expect(copy.backupSaved).toBe('Backup saved');
    expect(useToastStore().current?.durationMs).toBe(3000);
  });
});
