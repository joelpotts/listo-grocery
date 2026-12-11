import { readonly, ref } from 'vue';
import type { Ref } from 'vue';

import { getMeta, META_DEFAULTS, setMeta } from '@/db/metaRepo';
import type { Theme } from '@/domain/types';

const STORAGE_KEY = 'listo.theme';

/** Reads the mirrored theme; anything but 'light' or 'dark' (or blocked storage) is 'system'. */
function readStoredTheme(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

function writeStoredTheme(theme: Theme): void {
  try {
    if (theme === 'system') {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, theme);
    }
  } catch {
    // Storage may be blocked; the theme still applies for this visit and is kept in `meta`.
  }
}

function writeDataTheme(theme: Theme): void {
  if (theme === 'system') {
    delete document.documentElement.dataset.theme;
  } else {
    document.documentElement.dataset.theme = theme;
  }
}

// Starts from localStorage, synchronously, so it matches what public/theme-init.js applied.
const currentTheme = ref<Theme>(readStoredTheme());
const readonlyTheme = readonly(currentTheme);

/** Updates the ref, `localStorage` and `data-theme` without writing `meta`. */
function applyTheme(theme: Theme): void {
  currentTheme.value = theme;
  writeStoredTheme(theme);
  writeDataTheme(theme);
}

/** Saves the theme in `meta` and applies it at once (PLAN §12.3). */
async function setTheme(theme: Theme): Promise<void> {
  await setMeta('theme', theme);
  applyTheme(theme);
}

/**
 * Makes `meta.theme` (the source of truth) win over the `localStorage` mirror.
 * Never throws: when IndexedDB is unavailable the mirrored value stays.
 */
export async function initTheme(): Promise<void> {
  try {
    const saved = (await getMeta('theme')) ?? META_DEFAULTS.theme;
    if (saved !== currentTheme.value) {
      applyTheme(saved);
    }
  } catch (error) {
    if (import.meta.env.DEV) {
      console.warn('initTheme: could not read the saved theme', error);
    }
  }
}

/** The app-wide theme: one shared state for every caller (PLAN §12.3, P13). */
export function useTheme(): {
  theme: Readonly<Ref<Theme>>;
  setTheme: (theme: Theme) => Promise<void>;
  applyTheme: (theme: Theme) => void;
} {
  return { theme: readonlyTheme, setTheme, applyTheme };
}
