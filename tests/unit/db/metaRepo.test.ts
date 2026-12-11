import { beforeEach, describe, expect, it } from 'vitest';

import { META_DEFAULTS, getMeta, setMeta } from '@/db/metaRepo';
import { resetDb } from '../helpers/db';

beforeEach(resetDb);

describe('metaRepo', () => {
  it('returns undefined for keys that were never set', async () => {
    expect(await getMeta('theme')).toBeUndefined();
    expect(await getMeta('lastBackupAt')).toBeUndefined();
  });

  it('round-trips every key type', async () => {
    await setMeta('theme', 'dark');
    await setMeta('listView', 'flat');
    await setMeta('lastBackupAt', 1_700_000_000_000);
    await setMeta('firstDataAt', 1_700_000_000_001);
    await setMeta('backupReminderDismissedAt', 1_700_000_000_002);
    await setMeta('installHintDismissed', true);
    await setMeta('persistRequested', false);

    expect(await getMeta('theme')).toBe('dark');
    expect(await getMeta('listView')).toBe('flat');
    expect(await getMeta('lastBackupAt')).toBe(1_700_000_000_000);
    expect(await getMeta('firstDataAt')).toBe(1_700_000_000_001);
    expect(await getMeta('backupReminderDismissedAt')).toBe(1_700_000_000_002);
    expect(await getMeta('installHintDismissed')).toBe(true);
    expect(await getMeta('persistRequested')).toBe(false);
  });

  it('overwrites an existing value', async () => {
    await setMeta('theme', 'dark');
    await setMeta('theme', 'light');

    expect(await getMeta('theme')).toBe('light');
  });

  it('has the documented defaults', () => {
    expect(META_DEFAULTS).toEqual({ theme: 'system', listView: 'grouped' });
  });
});
