import { defineStore } from 'pinia';
import { ref, shallowRef } from 'vue';

import { copy } from '@/domain/copy';
import type { AppErrorCode } from '@/domain/types';
import { checkForUpdate } from '@/pwa';
import type { Backup } from '@/db/backup';
import type { Envelope } from '@/sharing/envelope';

/**
 * Every error the Import page can show. 'notListoQr' and 'noQrFound' are local to the page (not
 * `AppErrorCode`s); a new kind needs text in `copy.importErrors` or `typecheck` fails.
 */
export type ImportErrorKind =
  Extract<AppErrorCode, 'unreadable' | 'newer_version' | 'too_large'> | 'notListoQr' | 'noQrFound';

/** The Import page's error kind for a decoding error; anything unexpected reads as unreadable. */
export function toImportErrorKind(code: AppErrorCode): ImportErrorKind {
  return code === 'newer_version' || code === 'too_large' ? code : 'unreadable';
}

/** Where an error shows: under Paste code, or as an alert under the buttons. */
export type ImportErrorSlot = 'paste' | 'alert';

export interface ImportError {
  kind: ImportErrorKind;
  message: string;
  slot: ImportErrorSlot;
}

/**
 * What the Import page is showing (PLAN §9.6, §9.7): the decoded envelope once there is a preview,
 * and the error of the last input. Transient, never persisted. LST-27 (scanner, image upload) and
 * LST-28 (backups) extend it.
 */
export const useImportSessionStore = defineStore('importSession', () => {
  const envelope = shallowRef<Envelope | null>(null);
  /** A validated backup file waiting for Replace or Merge (LST-28); never set together with `envelope`. */
  const backup = shallowRef<Backup | null>(null);
  /** The "1.<compressed>" code, kept for "Copy code for the installed app". */
  const code = ref<string | null>(null);
  /** Opened through `/import#1.…`. */
  const fromLink = ref(false);
  const error = ref<ImportError | null>(null);

  /** Shows the preview of a decoded envelope and clears any error. */
  function showPreview(
    nextEnvelope: Envelope,
    nextCode: string | null,
    options: { fromLink: boolean },
  ): void {
    envelope.value = nextEnvelope;
    backup.value = null;
    code.value = nextCode;
    fromLink.value = options.fromLink;
    error.value = null;
  }

  /** Shows the preview of a backup file and clears any error. */
  function showBackup(nextBackup: Backup): void {
    backup.value = nextBackup;
    envelope.value = null;
    code.value = null;
    fromLink.value = false;
    error.value = null;
  }

  /** Shows the error text for `kind`; a newer version also asks the browser to look for an update. */
  function showError(kind: ImportErrorKind, slot: ImportErrorSlot): void {
    error.value = { kind, message: copy.importErrors[kind], slot };
    if (kind === 'newer_version') {
      void checkForUpdate();
    }
  }

  function clearError(): void {
    error.value = null;
  }

  /** Back to the input page with nothing kept. */
  function reset(): void {
    envelope.value = null;
    backup.value = null;
    code.value = null;
    fromLink.value = false;
    error.value = null;
  }

  return {
    envelope,
    backup,
    code,
    fromLink,
    error,
    showPreview,
    showBackup,
    showError,
    clearError,
    reset,
  };
});
