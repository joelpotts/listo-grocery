// @vitest-environment happy-dom
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ToastHost from '@/components/ToastHost.vue';
import { useToast } from '@/composables/useToast';
import { TOAST_ACTION_MS, TOAST_PLAIN_MS, useToastStore } from '@/stores/toast';

const action = { label: 'Undo', run: vi.fn() };

beforeEach(() => {
  vi.useFakeTimers();
  setActivePinia(createPinia());
});

afterEach(() => {
  vi.useRealTimers();
});

describe('toast durations', () => {
  it.each([
    ['without an action', undefined, TOAST_PLAIN_MS, 3000],
    ['with an action', action, TOAST_ACTION_MS, 5000],
  ])('a toast %s stays exactly its duration', (_name, toastAction, constant, expectedMs) => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const wrapper = mount(ToastHost, { global: { plugins: [pinia] } });
    const store = useToastStore();

    useToast().show({ message: 'Hello', ...(toastAction ? { action: toastAction } : {}) });
    vi.advanceTimersByTime(expectedMs - 1);
    expect(store.current?.message).toBe('Hello');

    vi.advanceTimersByTime(1);
    expect(store.current).toBeNull();
    expect(constant).toBe(expectedMs);
    wrapper.unmount();
  });

  it('lets a caller override the duration', () => {
    useToast().show({ message: 'Long', durationMs: 10_000 });

    expect(useToastStore().current?.durationMs).toBe(10_000);
  });
});

describe('useToast', () => {
  it('replaces the current toast immediately and returns increasing ids', () => {
    const { show } = useToast();

    const first = show({ message: 'One' });
    const second = show({ message: 'Two' });

    expect(second).toBeGreaterThan(first);
    expect(useToastStore().current).toMatchObject({ id: second, message: 'Two' });
  });

  it("the first toast's timer no longer hides the second", async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const wrapper = mount(ToastHost, { global: { plugins: [pinia] } });
    const { show } = useToast();

    show({ message: 'One' });
    vi.advanceTimersByTime(2000);
    show({ message: 'Two' });
    vi.advanceTimersByTime(2999);
    await flushPromises();

    expect(useToastStore().current?.message).toBe('Two');
    vi.advanceTimersByTime(1);
    expect(useToastStore().current).toBeNull();
    wrapper.unmount();
  });

  it('dismiss with an id only hides that toast', () => {
    const { show, dismiss } = useToast();
    const first = show({ message: 'One' });
    show({ message: 'Two' });

    dismiss(first);
    expect(useToastStore().current?.message).toBe('Two');

    dismiss();
    expect(useToastStore().current).toBeNull();
  });
});
