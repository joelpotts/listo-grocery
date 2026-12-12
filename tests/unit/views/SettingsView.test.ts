import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import type { Pinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';
import type { Router } from 'vue-router';

import App from '@/App.vue';
import { resetClock } from '@/db/clock';
import { getMeta, setMeta } from '@/db/metaRepo';
import { db } from '@/db/schema';
import { copy } from '@/domain/copy';
import { formatDate } from '@/domain/format';
import { routes } from '@/router';
import { useTheme } from '@/composables/useTheme';
import { useToastStore } from '@/stores/toast';
import { useUndoStore } from '@/stores/undo';
import { useUndo } from '@/composables/useUndo';
import { seedLibrary, seedList } from '../helpers/builders';
import { readDataTables, resetDb } from '../helpers/db';
import { mockViewport } from '../components/mockMatchMedia';

const canInstall = vi.hoisted(() => ({ value: false, isInstalled: false }));
const install = vi.hoisted(() => vi.fn());
vi.mock('@/composables/useInstallPrompt', async () => {
  const { computed } = await import('vue');
  return {
    captureInstallPrompt: vi.fn(),
    useInstallPrompt: () => ({
      canInstall: computed(() => canInstall.value),
      isInstalled: computed(() => canInstall.isInstalled),
      install,
    }),
  };
});

const NOON_9_DEC_2026 = new Date('2026-12-09T12:00:00').getTime();
const PHONE_WIDTH_PX = 390;

let wrapper: ReturnType<typeof mount> | undefined;
let router: Router;
let pinia: Pinia;

async function mountSettings(options: { isStandalone?: boolean } = {}): Promise<void> {
  mockViewport(PHONE_WIDTH_PX, options);
  router = createRouter({ history: createWebHistory(), routes });
  await router.push('/settings');
  pinia = createPinia();
  setActivePinia(pinia);
  wrapper = mount(App, { global: { plugins: [pinia, router] }, attachTo: document.body });
  await vi.waitFor(() => expect(document.querySelector('.settings-view')).not.toBeNull());
  await flushPromises();
}

const text = (): string => document.body.textContent;

function buttonNamed(name: string): HTMLButtonElement | undefined {
  return Array.from(document.body.querySelectorAll('button')).find(
    (button) => button.textContent.trim() === name,
  );
}

function typeInto(value: string): void {
  const input = document.querySelector<HTMLInputElement>('[role="alertdialog"] input');
  if (input === null) {
    throw new Error('the confirm field is not open');
  }
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

async function openDeleteDialog(): Promise<void> {
  buttonNamed(copy.deleteAllData)?.click();
  await vi.waitFor(() => expect(document.querySelector('[role="alertdialog"]')).not.toBeNull());
}

function confirmButton(): HTMLButtonElement | undefined {
  return Array.from(
    document.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button'),
  ).find((button) => button.textContent.trim() === copy.delete);
}

beforeEach(async () => {
  await resetDb();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  canInstall.value = false;
  canInstall.isInstalled = false;
  install.mockReset();
  history.replaceState(null, '', '/');
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = '';
  resetClock();
  vi.restoreAllMocks();
});

describe('SettingsView', () => {
  it('shows the five cards in order', async () => {
    await mountSettings();

    const headings = Array.from(document.querySelectorAll('.settings-view h2')).map((heading) =>
      heading.textContent.trim(),
    );
    expect(headings).toEqual(['Backup', 'Appearance', 'Install', 'Data', 'About']);
  });

  it('shows the last backup, never or a date', async () => {
    await mountSettings();
    expect(text()).toContain('Last backup: never');
    wrapper?.unmount();

    await setMeta('lastBackupAt', NOON_9_DEC_2026);
    await mountSettings();
    expect(text()).toContain('Last backup: 9 Dec 2026');
  });

  it('applies the Dark theme at once and stores it', async () => {
    await mountSettings();

    document.querySelector<HTMLElement>('[role="radio"][aria-checked="false"]:last-child')?.click();
    await vi.waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));

    expect(await getMeta('theme')).toBe('dark');
    expect(localStorage.getItem('listo.theme')).toBe('dark');
  });

  describe('Install card', () => {
    it('says Listo is installed when standalone, even with a prompt', async () => {
      canInstall.value = true;
      await mountSettings({ isStandalone: true });
      expect(text()).toContain(copy.installed);
      expect(buttonNamed(copy.installApp)).toBeUndefined();
    });

    it('says Listo is installed after the prompt was accepted in this tab', async () => {
      canInstall.isInstalled = true;
      await mountSettings();
      expect(text()).toContain(copy.installed);
    });

    it('offers Install app when the prompt is available', async () => {
      canInstall.value = true;
      await mountSettings();
      expect(text()).toContain(copy.installPrompt);
      buttonNamed(copy.installApp)?.click();
      expect(install).toHaveBeenCalledOnce();
    });

    it('shows the Safari steps on iOS', async () => {
      vi.stubGlobal('navigator', {
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
        platform: 'iPhone',
        maxTouchPoints: 5,
      });
      await mountSettings();
      expect(text()).toContain(copy.installIos);
      vi.unstubAllGlobals();
    });

    it('points to the browser otherwise', async () => {
      await mountSettings();
      expect(text()).toContain(copy.installBrowser);
    });
  });

  it('shows the version and build date', async () => {
    await mountSettings();
    expect(text()).toContain(`Version ${__APP_VERSION__} · Built ${formatDate(__BUILD_DATE__)}`);
    expect(text()).toContain(copy.aboutPrivacy);
  });

  describe('Delete all data', () => {
    it('enables Delete only for the word, and focuses the field', async () => {
      await mountSettings();
      await openDeleteDialog();

      await vi.waitFor(() => expect(document.activeElement?.tagName).toBe('INPUT'));
      for (const [value, enabled] of [
        ['', false],
        ['delet', false],
        ['deletee', false],
        ['delete', true],
        [' DELETE ', true],
        ['Delete', true],
      ] as const) {
        typeInto(value);
        await flushPromises();
        expect(confirmButton()?.disabled, value).toBe(!enabled);
      }
    });

    it('clears everything, resets the theme, goes to / and drops the undo snapshot', async () => {
      await seedLibrary({ Dinner: ['Rice'] });
      await seedList('Shopping', [{ name: 'Milk' }]);
      await setMeta('theme', 'dark');
      await mountSettings();
      await useTheme().setTheme('dark');
      useUndo().offer({ label: 'Deleted Dinner', put: {} }, 'Deleted Dinner');
      expect(useUndoStore().pending).not.toBeNull();
      await openDeleteDialog();

      typeInto('delete');
      await flushPromises();
      confirmButton()?.click();
      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/'));
      await flushPromises();

      for (const rows of Object.values(await readDataTables())) {
        expect(rows).toEqual([]);
      }
      expect(await db.meta.toArray()).toEqual([]);
      expect(localStorage.getItem('listo.theme')).toBeNull();
      expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
      expect(useToastStore().current?.message).toBe(copy.allDataDeleted);
      expect(useUndoStore().pending).toBeNull();
    });

    it('drops the undo and its toast before anything is deleted', async () => {
      await mountSettings();
      useUndo().offer({ label: 'Deleted Dinner', put: {} }, 'Deleted Dinner');
      let release: () => void = () => undefined;
      vi.spyOn(db.meta, 'clear').mockReturnValue(
        new Promise<void>((resolve) => {
          release = resolve;
        }) as ReturnType<typeof db.meta.clear>,
      );
      await openDeleteDialog();

      typeInto('delete');
      await flushPromises();
      confirmButton()?.click();
      await flushPromises();

      expect(useUndoStore().pending).toBeNull();
      expect(useToastStore().current).toBeNull();
      release();
    });

    it('keeps the page quiet when saving the theme fails', async () => {
      await mountSettings();
      vi.spyOn(db.meta, 'put').mockRejectedValue(new Error('refused'));

      document
        .querySelector<HTMLElement>('[role="radio"][aria-checked="false"]:last-child')
        ?.click();
      await flushPromises();

      expect(document.documentElement.dataset.theme).toBeUndefined();
    });

    it('stays on /settings with a toast when nothing could be deleted', async () => {
      await seedLibrary({ Dinner: ['Rice'] });
      await mountSettings();
      const before = await readDataTables();
      vi.spyOn(db.meta, 'clear').mockRejectedValue(new Error('refused'));
      await openDeleteDialog();

      typeInto('delete');
      await flushPromises();
      confirmButton()?.click();
      await vi.waitFor(() =>
        expect(useToastStore().current?.message).toBe(copy.deleteAllDataFailed),
      );

      expect(router.currentRoute.value.path).toBe('/settings');
      expect(document.querySelector('[role="alertdialog"]')).toBeNull();
      expect(await readDataTables()).toEqual(before);
    });
  });
});

describe('Settings Import backup', () => {
  it('lands on /import with the unreadable text in the alert slot for an unreadable file', async () => {
    await mountSettings();
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (input === null) {
      throw new Error('No file input');
    }
    Object.defineProperty(input, 'files', {
      value: [new File(['not json'], 'x.json', { type: 'application/json' })],
      configurable: true,
    });

    input.dispatchEvent(new Event('change'));

    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/import'));
    await vi.waitFor(() =>
      expect(document.querySelector('[role="alert"]')?.textContent).toContain(
        copy.importErrors.unreadable,
      ),
    );
  });

  it('stays put when the user left Settings while the file was read', async () => {
    await mountSettings();
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (input === null) {
      throw new Error('No file input');
    }
    let finishReading: (text: string) => void = () => undefined;
    const file = new File(['x'], 'x.json', { type: 'application/json' });
    Object.defineProperty(file, 'text', {
      value: () => new Promise<string>((resolve) => (finishReading = resolve)),
    });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    await router.push('/library');
    await flushPromises();
    const push = vi.spyOn(router, 'push');

    finishReading('not json');
    await flushPromises();

    expect(push).not.toHaveBeenCalled();
  });

  it('opens the file picker from the Import backup button', async () => {
    await mountSettings();
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);

    buttonNamed(copy.importBackup)?.click();

    expect(click).toHaveBeenCalledOnce();
    expect(input?.accept).toBe('.json,application/json');
  });
});
