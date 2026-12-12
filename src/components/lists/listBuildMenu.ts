import type { IconName } from '@/components/icons';
import { copy } from '@/domain/copy';

/** What the ⋮ menu in the header of a list's build mode can ask for (PLAN §7.5.1). */
export type ListBuildMenuAction = 'rename' | 'duplicate' | 'share' | 'archive' | 'delete';

const ACTIONS: readonly ListBuildMenuAction[] = [
  'rename',
  'duplicate',
  'share',
  'archive',
  'delete',
];

/** True when a `RowMenu` item id is one of the build mode menu actions. */
export function isListBuildMenuAction(id: string): id is ListBuildMenuAction {
  return ACTIONS.some((action) => action === id);
}

/** The items of the build mode menu, in the order of PLAN §7.5.1 . */
export const LIST_BUILD_MENU_ITEMS: readonly {
  id: ListBuildMenuAction;
  label: string;
  icon: IconName;
  danger?: boolean;
}[] = [
  { id: 'rename', label: copy.menuRename, icon: 'edit' },
  { id: 'duplicate', label: copy.menuDuplicate, icon: 'copy' },
  { id: 'share', label: copy.menuShare, icon: 'share' },
  { id: 'archive', label: copy.menuArchive, icon: 'archive' },
  { id: 'delete', label: copy.delete, icon: 'delete', danger: true },
];
