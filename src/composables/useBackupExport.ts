import { useToast } from '@/composables/useToast';
import { backupFileName, buildBackup, serializeBackup } from '@/db/backup';
import { now } from '@/db/clock';
import { setMeta } from '@/db/metaRepo';
import { copy } from '@/domain/copy';

/** What an export ended with; `cancelled` means the user closed the share sheet. */
export type ExportOutcome = 'saved' | 'cancelled' | 'failed';

const SHARE_TITLE = 'Listo backup';
/** Safari and some Firefox versions read the file after `click()` returns, so the URL lives this long. */
export const REVOKE_DOWNLOAD_URL_MS = 60_000;

/** The backup of the current data as a JSON file named for today. */
async function buildBackupFile(): Promise<File> {
  const text = serializeBackup(await buildBackup());
  return new File([text], backupFileName(new Date(now())), { type: 'application/json' });
}

const isAbortError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError';

/** Shares the file where the browser can; `unshared` sends the caller on to the download. */
async function shareFile(file: File): Promise<'saved' | 'cancelled' | 'unshared'> {
  if (navigator.canShare?.({ files: [file] }) !== true) {
    return 'unshared';
  }
  try {
    await navigator.share({ files: [file], title: SHARE_TITLE });
    return 'saved';
  } catch (error) {
    // PLAN §10.2: AbortError is the user closing the sheet; any other failure falls back to a download.
    return isAbortError(error) ? 'cancelled' : 'unshared';
  }
}

/** Downloads the file through a temporary link; the URL is revoked later. @throws when the browser refuses. */
function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DOWNLOAD_URL_MS);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
}

/** The file is saved either way, so a failed `lastBackupAt` write doesn't make the export fail. */
async function recordBackupTime(): Promise<void> {
  try {
    await setMeta('lastBackupAt', now());
  } catch (error) {
    if (import.meta.env.DEV) {
      console.warn('exportBackup: could not record lastBackupAt', error);
    }
  }
}

/** Builds the file, then shares or downloads it; `failed` when either step throws. */
async function saveBackupFile(): Promise<ExportOutcome> {
  try {
    const file = await buildBackupFile();
    const shared = await shareFile(file);
    if (shared !== 'unshared') {
      return shared;
    }
    downloadFile(file);
    return 'saved';
  } catch {
    // Reported to the user as the "Couldn't save the backup" toast (or by the caller when silent).
    return 'failed';
  }
}

/**
 * Export backup (PLAN §10.2): shares the backup file where possible, else downloads it, then
 * records `lastBackupAt` and toasts. `silent` skips both toasts; Replace all uses it (LST-28).
 */
export function useBackupExport(): {
  exportBackup(options?: { silent?: boolean }): Promise<ExportOutcome>;
} {
  const toast = useToast();

  async function exportBackup(options: { silent?: boolean } = {}): Promise<ExportOutcome> {
    const outcome = await saveBackupFile();
    if (outcome === 'saved') {
      await recordBackupTime();
    }
    if (!options.silent && outcome !== 'cancelled') {
      toast.show({ message: outcome === 'saved' ? copy.backupSaved : copy.backupSaveFailed });
    }
    return outcome;
  }

  return { exportBackup };
}
