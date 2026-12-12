import type { IconName } from '@/components/icons';
import { copy } from '@/domain/copy';

/** What the ⋮ menu of an archived list can ask for (PLAN §7.7, §7.8). */
export type ArchiveMenuAction = 'duplicate' | 'restore' | 'delete';

interface ArchiveMenuItem {
  id: ArchiveMenuAction;
  label: string;
  icon: IconName;
  danger?: boolean;
}

/** The menu items of an archived list, in order; Delete follows the divider. */
export const ARCHIVE_MENU_ITEMS: readonly ArchiveMenuItem[] = [
  { id: 'duplicate', label: copy.duplicateAsNew, icon: 'copy' },
  { id: 'restore', label: copy.restore, icon: 'restore' },
  { id: 'delete', label: copy.delete, icon: 'delete', danger: true },
];

/** True when a `RowMenu` item id is one of the archive menu actions. */
export function isArchiveMenuAction(id: string): id is ArchiveMenuAction {
  return ARCHIVE_MENU_ITEMS.some((item) => item.id === id);
}
