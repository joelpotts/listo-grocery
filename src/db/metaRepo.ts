import { db } from '@/db/schema';
import type { ListView, Theme } from '@/domain/types';

interface MetaValues {
  theme: Theme;
  listView: ListView;
  lastBackupAt: number;
  firstDataAt: number;
  backupReminderDismissedAt: number;
  installHintDismissed: boolean;
  persistRequested: boolean;
}

export type MetaKey = keyof MetaValues;
export type MetaValue<K extends MetaKey> = MetaValues[K];

/** Values to use when a key was never set (PLAN §6.4). */
export const META_DEFAULTS = { theme: 'system', listView: 'grouped' } as const;

/** Reads a setting; `undefined` when it was never set. */
export async function getMeta<K extends MetaKey>(key: K): Promise<MetaValue<K> | undefined> {
  const row = await db.meta.get(key);
  // The only writer is setMeta, which stores a MetaValue<K> under its own key.
  return row?.value as MetaValue<K> | undefined;
}

/** Stores a setting. */
export async function setMeta<K extends MetaKey>(key: K, value: MetaValue<K>): Promise<void> {
  await db.meta.put({ key, value });
}
