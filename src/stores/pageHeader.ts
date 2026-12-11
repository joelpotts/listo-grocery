import { defineStore } from 'pinia';
import { computed, shallowRef } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

/** What the app bar's Back button does: exactly one of the two is set. */
export interface AppBarBack {
  to?: RouteLocationRaw;
  onBack?: () => void;
}

interface PageHeaderEntry {
  id: symbol;
  back: AppBarBack | null;
}

/**
 * Tells `AppBar` what the page's `PageHeader` wants in the bar (LST-03). Internal:
 * views never use it. The last registered entry is the active one.
 */
export const usePageHeaderStore = defineStore('pageHeader', () => {
  const entries = shallowRef<readonly PageHeaderEntry[]>([]);

  /** The Back action of the active header, or `null` when the logo should show. */
  const activeBack = computed(() => entries.value[entries.value.length - 1]?.back ?? null);

  function register(id: symbol, back: AppBarBack | null): void {
    entries.value = [...entries.value, { id, back }];
  }

  function update(id: symbol, back: AppBarBack | null): void {
    entries.value = entries.value.map((entry) => (entry.id === id ? { id, back } : entry));
  }

  function unregister(id: symbol): void {
    entries.value = entries.value.filter((entry) => entry.id !== id);
  }

  return { activeBack, register, update, unregister };
});
