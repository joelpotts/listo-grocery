import { describe, expect, it } from 'vitest';

import { BACKUP_REMINDER_AFTER_MS, pickBanner } from '@/domain/banners';
import type { BannerInput } from '@/domain/banners';

const NOW = 1_800_000_000_000;
const DUE = BACKUP_REMINDER_AFTER_MS + 1;

const base: BannerInput = { now: NOW, hasData: true, listCount: 1, canInstall: false };

describe('pickBanner', () => {
  it.each<[string, Partial<BannerInput>, 'backup' | 'install' | null]>([
    ['firstDataAt older than 30 days', { firstDataAt: NOW - DUE }, 'backup'],
    ['firstDataAt exactly 30 days ago', { firstDataAt: NOW - BACKUP_REMINDER_AFTER_MS }, null],
    ['no firstDataAt and no lastBackupAt', {}, null],
    [
      'lastBackupAt wins over an old firstDataAt',
      { firstDataAt: NOW - 2 * DUE, lastBackupAt: NOW - 1000 },
      null,
    ],
    ['an old lastBackupAt', { firstDataAt: NOW - 1000, lastBackupAt: NOW - DUE }, 'backup'],
    [
      'dismissed exactly 30 days ago',
      { firstDataAt: NOW - 3 * DUE, backupReminderDismissedAt: NOW - BACKUP_REMINDER_AFTER_MS },
      null,
    ],
    [
      'dismissed 30 days and 1 ms ago',
      { firstDataAt: NOW - 3 * DUE, backupReminderDismissedAt: NOW - DUE },
      'backup',
    ],
    ['no data', { hasData: false, listCount: 0, firstDataAt: NOW - DUE }, null],
    ['install hint with a list and a prompt', { canInstall: true }, 'install'],
    ['install hint without a prompt', { canInstall: false }, null],
    ['install hint without a list', { canInstall: true, listCount: 0 }, null],
    ['install hint dismissed', { canInstall: true, installHintDismissed: true }, null],
    ['both due: the backup reminder wins', { canInstall: true, firstDataAt: NOW - DUE }, 'backup'],
    [
      'backup dismissed, install due',
      { canInstall: true, firstDataAt: NOW - 3 * DUE, backupReminderDismissedAt: NOW - 1000 },
      'install',
    ],
  ])('%s', (_name, overrides, expected) => {
    expect(pickBanner({ ...base, ...overrides })).toBe(expected);
  });
});
