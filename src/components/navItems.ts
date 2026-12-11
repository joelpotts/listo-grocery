import type { IconName } from '@/components/icons';
import { copy } from '@/domain/copy';

/** The four main areas of the app (PLAN §7.1, D12). */
export type NavArea = 'lists' | 'library' | 'import' | 'settings';

export interface NavItem {
  area: NavArea;
  to: string;
  label: string;
  icon: IconName;
}

/** Shared by `NavMenu` (below 768 px) and `NavBar` (from 768 px), in display order. */
export const NAV_ITEMS: readonly NavItem[] = [
  { area: 'lists', to: '/', label: copy.navLists, icon: 'lists' },
  { area: 'library', to: '/library', label: copy.navLibrary, icon: 'library' },
  { area: 'import', to: '/import', label: copy.navImport, icon: 'import' },
  { area: 'settings', to: '/settings', label: copy.navSettings, icon: 'settings' },
];
