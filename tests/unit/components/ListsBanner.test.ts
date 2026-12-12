import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ListsBanner from '@/components/settings/ListsBanner.vue';
import { BACKUP_REMINDER_AFTER_MS } from '@/domain/banners';
import { resetClock } from '@/db/clock';
import { getMeta, setMeta } from '@/db/metaRepo';
import { db } from '@/db/schema';
import { copy } from '@/domain/copy';
import { seedList } from '../helpers/builders';
import { fixedClock, resetDb } from '../helpers/db';

const canInstall = vi.hoisted(() => ({ value: false }));
const install = vi.hoisted(() => vi.fn());
const exportBackup = vi.hoisted(() => vi.fn());
vi.mock('@/composables/useInstallPrompt', async () => {
  const { computed } = await import('vue');
  return { useInstallPrompt: () => ({ canInstall: computed(() => canInstall.value), install }) };
});
vi.mock('@/composables/useBackupExport', () => ({ useBackupExport: () => ({ exportBackup }) }));

const START = new Date('2026-12-09T12:00:00').getTime();
const LATER = START + BACKUP_REMINDER_AFTER_MS + 1;

let wrapper: ReturnType<typeof mount> | undefined;

async function mountBanner(): Promise<void> {
  wrapper = mount(ListsBanner, { global: { plugins: [createPinia()] }, attachTo: document.body });
  await flushPromises();
}

const text = (): string => wrapper?.text() ?? '';

function buttonNamed(name: string): HTMLButtonElement | undefined {
  return Array.from(document.body.querySelectorAll('button')).find(
    (button) => button.getAttribute('aria-label') === name || button.textContent.trim() === name,
  );
}

/** Gives the live queries time to emit, for checks that nothing shows. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 50));

async function click(name: string): Promise<void> {
  buttonNamed(name)?.click();
  await flushPromises();
}

beforeEach(async () => {
  await resetDb();
  canInstall.value = false;
  install.mockReset().mockResolvedValue('dismissed');
  exportBackup.mockReset().mockResolvedValue('cancelled');
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = '';
  resetClock();
});

describe('ListsBanner backup reminder', () => {
  beforeEach(async () => {
    const clock = fixedClock(START);
    await seedList('Shopping', []);
    await setMeta('firstDataAt', START);
    clock.advance(BACKUP_REMINDER_AFTER_MS + 1);
  });

  it('renders nothing while the data is loading', () => {
    wrapper = mount(ListsBanner, { global: { plugins: [createPinia()] } });
    expect(text()).toBe('');
  });

  it('shows the reminder, and stays after a cancelled export', async () => {
    await mountBanner();
    await vi.waitFor(() => expect(text()).toContain(copy.backupReminder));

    await click(copy.exportBackup);

    expect(exportBackup).toHaveBeenCalledOnce();
    expect(text()).toContain(copy.backupReminder);
  });

  it('goes away once the export saved the backup', async () => {
    exportBackup.mockImplementation(async () => {
      await setMeta('lastBackupAt', LATER);
      return 'saved';
    });
    await mountBanner();
    await vi.waitFor(() => expect(text()).toContain(copy.backupReminder));

    await click(copy.exportBackup);
    await vi.waitFor(() => expect(text()).toBe(''));
  });

  it('× stores the dismissal time', async () => {
    await mountBanner();
    await vi.waitFor(() => expect(text()).toContain(copy.backupReminder));

    await click(copy.close);

    expect(await getMeta('backupReminderDismissedAt')).toBe(LATER);
    await vi.waitFor(() => expect(text()).toBe(''));
  });
});

describe('ListsBanner install hint', () => {
  beforeEach(async () => {
    fixedClock(START);
    await seedList('Shopping', []);
    canInstall.value = true;
  });

  it('shows nothing without a prompt', async () => {
    canInstall.value = false;
    await mountBanner();
    await settle();
    expect(text()).toBe('');
  });

  it.each(['accepted', 'dismissed', 'unavailable'] as const)(
    'Install calls install() and records the hint as dismissed (%s)',
    async (outcome) => {
      install.mockResolvedValue(outcome);
      await mountBanner();
      await vi.waitFor(() => expect(text()).toContain(copy.installPrompt));

      await click(copy.install);

      expect(install).toHaveBeenCalledOnce();
      expect(await getMeta('installHintDismissed')).toBe(true);
    },
  );

  it('× records the hint as dismissed', async () => {
    await mountBanner();
    await vi.waitFor(() => expect(text()).toContain(copy.installPrompt));

    await click(copy.close);

    expect(await getMeta('installHintDismissed')).toBe(true);
    expect(install).not.toHaveBeenCalled();
  });

  it('stays quiet when the dismissal cannot be saved', async () => {
    await mountBanner();
    await vi.waitFor(() => expect(text()).toContain(copy.installPrompt));
    vi.spyOn(db.meta, 'put').mockRejectedValue(new Error('refused'));

    await click(copy.close);
    await click(copy.install);

    expect(await getMeta('installHintDismissed')).toBeUndefined();
  });
});
