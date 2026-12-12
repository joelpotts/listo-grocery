import type { IconName } from '@/components/icons';
import { copy } from '@/domain/copy';

/** What the ⋮ menu of a list row or card can ask for (PLAN §7.4). */
export type ListMenuAction = 'share' | 'duplicate' | 'archive' | 'moveUp' | 'moveDown' | 'delete';

const ACTIONS: readonly ListMenuAction[] = [
  'share',
  'duplicate',
  'archive',
  'moveUp',
  'moveDown',
  'delete',
];

/** True when a `RowMenu` item id is one of the list menu actions. */
export function isListMenuAction(id: string): id is ListMenuAction {
  return ACTIONS.some((action) => action === id);
}

interface ListMenuItem {
  id: ListMenuAction;
  label: string;
  icon: IconName;
  danger?: boolean;
  disabled?: boolean;
}

/** The items of a list's menu; Move up is disabled on the first list, Move down on the last. */
export function listMenuItems(position: { isFirst: boolean; isLast: boolean }): ListMenuItem[] {
  return [
    { id: 'share', label: copy.menuShare, icon: 'share' },
    { id: 'duplicate', label: copy.menuDuplicate, icon: 'copy' },
    { id: 'archive', label: copy.menuArchive, icon: 'archive' },
    { id: 'moveUp', label: copy.moveUp, icon: 'move-up', disabled: position.isFirst },
    { id: 'moveDown', label: copy.moveDown, icon: 'move-down', disabled: position.isLast },
    { id: 'delete', label: copy.delete, icon: 'delete', danger: true },
  ];
}
