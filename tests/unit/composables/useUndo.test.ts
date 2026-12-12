// @vitest-environment happy-dom
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ToastHost from '@/components/ToastHost.vue';
import { useToast } from '@/composables/useToast';
import { useUndo } from '@/composables/useUndo';
import { deleteSection } from '@/db/libraryRepo';
import { db } from '@/db/schema';
import * as snapshots from '@/db/snapshots';
import { copy } from '@/domain/copy';
import { useToastStore } from '@/stores/toast';
import { useUndoStore } from '@/stores/undo';
import { seedLibrary } from '../helpers/builders';
import { resetDb } from '../helpers/db';

async function readTables(): Promise<unknown> {
  return {
    sections: await db.sections.toArray(),
    subsections: await db.subsections.toArray(),
    items: await db.items.toArray(),
  };
}

function setup(): { wrapper: ReturnType<typeof mount>; toasts: ReturnType<typeof useToastStore> } {
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(ToastHost, { global: { plugins: [pinia] }, attachTo: document.body });
  return { wrapper, toasts: useToastStore() };
}

beforeEach(async () => {
  vi.restoreAllMocks();
  await resetDb();
});

describe('useUndo', () => {
  it('restores the tables, then shows Restored without an action', async () => {
    const { wrapper, toasts } = setup();
    await seedLibrary({ Dinner: { Risotto: ['Rice'] } });
    const before = await readTables();
    const section = (await db.sections.toArray())[0];
    const snapshot = await deleteSection(section?.id ?? '');
    expect(await readTables()).not.toEqual(before);
    const restore = vi.spyOn(snapshots, 'restoreSnapshot');

    useUndo().offer(snapshot, 'Deleted Dinner');
    await nextTick();
    expect(toasts.current).toMatchObject({ message: 'Deleted Dinner' });
    expect(wrapper.get('button').text()).toBe(copy.undo);
    await wrapper.get('button').trigger('click');
    await flushPromises();

    expect(restore).toHaveBeenCalledTimes(1);
    expect(restore).toHaveBeenCalledWith(snapshot);
    expect(await readTables()).toEqual(before);
    expect(toasts.current?.message).toBe(copy.restored);
    expect(toasts.current?.action).toBeUndefined();
    expect(useUndoStore().pending).toBeNull();
    wrapper.unmount();
  });

  it('drops the snapshot when any other toast replaces the undo toast', async () => {
    const { wrapper, toasts } = setup();
    const restore = vi.spyOn(snapshots, 'restoreSnapshot');

    useUndo().offer({ label: 'x', put: {} }, 'Deleted');
    expect(useUndoStore().pending).not.toBeNull();
    useToast().show({ message: 'Something else' });
    await flushPromises();

    expect(useUndoStore().pending).toBeNull();
    expect(wrapper.find('button').exists()).toBe(false);
    expect(restore).not.toHaveBeenCalled();
    expect(toasts.current?.message).toBe('Something else');
    wrapper.unmount();
  });

  it('drops the snapshot when the undo toast times out', () => {
    vi.useFakeTimers();
    const { wrapper } = setup();

    useUndo().offer({ label: 'x', put: {} }, 'Deleted');
    vi.advanceTimersByTime(5000);

    expect(useUndoStore().pending).toBeNull();
    vi.useRealTimers();
    wrapper.unmount();
  });

  it("shows Couldn't undo that. when the restore rejects", async () => {
    const { wrapper, toasts } = setup();
    vi.spyOn(snapshots, 'restoreSnapshot').mockRejectedValueOnce(new Error('boom'));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    useUndo().offer({ label: 'x', put: {} }, 'Deleted');
    await nextTick();
    await wrapper.get('button').trigger('click');
    await flushPromises();

    expect(toasts.current?.message).toBe(copy.undoFailed);
    expect(toasts.current?.action).toBeUndefined();
    wrapper.unmount();
  });
});
