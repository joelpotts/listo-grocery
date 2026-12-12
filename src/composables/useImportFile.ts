import { MAX_JSON_FILE_BYTES, parseJsonFile } from '@/sharing/decode';
import { toImportErrorKind, useImportSessionStore } from '@/stores/importSession';

/**
 * Reads a chosen JSON file (a share file or a backup, PLAN §9.7, §10.3) into the import session:
 * the matching preview, or the error in the `alert` slot. Shared by the Import page and Settings.
 */
export function useImportFile(): { importFile(file: File): Promise<void> } {
  const session = useImportSessionStore();

  async function importFile(file: File): Promise<void> {
    if (file.size > MAX_JSON_FILE_BYTES) {
      session.showError('too_large', 'alert');
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      session.showError('unreadable', 'alert');
      return;
    }
    const parsed = parseJsonFile(text);
    if (!parsed.ok) {
      session.showError(toImportErrorKind(parsed.error.code), 'alert');
    } else if (parsed.value.kind === 'backup') {
      session.showBackup(parsed.value.backup);
    } else {
      session.showPreview(parsed.value.envelope, null, { fromLink: false });
    }
  }

  return { importFile };
}
