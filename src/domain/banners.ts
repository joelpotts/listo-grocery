/** The backup reminder and the dismissal pause last this long (PLAN §10.6, D6). */
export const BACKUP_REMINDER_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

/** What `pickBanner` needs to know (PLAN §7.4). */
export interface BannerInput {
  now: number;
  /** At least one section or list (active or archived). */
  hasData: boolean;
  /** All lists, active or archived. */
  listCount: number;
  lastBackupAt?: number;
  firstDataAt?: number;
  backupReminderDismissedAt?: number;
  canInstall: boolean;
  installHintDismissed?: boolean;
}

const isOlderThanReminder = (now: number, at: number): boolean =>
  now - at > BACKUP_REMINDER_AFTER_MS;

function isBackupDue(input: BannerInput): boolean {
  const lastSavedAt = input.lastBackupAt ?? input.firstDataAt;
  if (!input.hasData || lastSavedAt === undefined || !isOlderThanReminder(input.now, lastSavedAt)) {
    return false;
  }
  const dismissedAt = input.backupReminderDismissedAt;
  return dismissedAt === undefined || isOlderThanReminder(input.now, dismissedAt);
}

function isInstallHintDue(input: BannerInput): boolean {
  return input.canInstall && input.installHintDismissed !== true && input.listCount >= 1;
}

/** The one banner to show on the Lists screen; the backup reminder wins over the install hint. */
export function pickBanner(input: BannerInput): 'backup' | 'install' | null {
  if (isBackupDue(input)) {
    return 'backup';
  }
  return isInstallHintDue(input) ? 'install' : null;
}
