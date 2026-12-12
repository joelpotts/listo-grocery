import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import AppShell from '@/components/AppShell.vue';
import { copy } from '@/domain/copy';
import { routes } from '@/router';
import { mockViewport } from './mockMatchMedia';

type ObserverCallback = (entries: ResizeObserverEntry[]) => void;

let observerCallback: ObserverCallback | undefined;
let disconnect: ReturnType<typeof vi.fn>;

beforeEach(() => {
  disconnect = vi.fn();
  class FakeResizeObserver {
    constructor(callback: ObserverCallback) {
      observerCallback = callback;
    }
    observe = vi.fn();
    disconnect = disconnect;
  }
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
  observerCallback = undefined;
  document.documentElement.style.removeProperty('--bottom-bar-height');
});

async function mountShell(path: string, widthPx: number): Promise<ReturnType<typeof mount>> {
  mockViewport(widthPx);
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push(path);
  const wrapper = mount(AppShell, {
    global: { plugins: [createPinia(), router] },
    attachTo: document.body,
  });
  await flushPromises();
  return wrapper;
}

function reportHeight(heightPx: number): void {
  const slot = document.getElementById('bottom-bar-slot');
  const entry = { target: slot, borderBoxSize: [{ blockSize: heightPx }] };
  observerCallback?.([entry as unknown as ResizeObserverEntry]);
}

describe('AppShell', () => {
  it('sets --bottom-bar-height from the observed slot', async () => {
    const wrapper = await mountShell('/', 390);

    reportHeight(72);
    expect(document.documentElement.style.getPropertyValue('--bottom-bar-height')).toBe('72px');

    reportHeight(0);
    expect(document.documentElement.style.getPropertyValue('--bottom-bar-height')).toBe('0px');
    wrapper.unmount();
  });

  it('removes the property and the observer when unmounted', async () => {
    const wrapper = await mountShell('/', 390);
    reportHeight(72);

    wrapper.unmount();

    expect(disconnect).toHaveBeenCalled();
    expect(document.documentElement.style.getPropertyValue('--bottom-bar-height')).toBe('');
  });

  it('shows the app bar below 768 px and the navbar from 768 px', async () => {
    const phone = await mountShell('/', 767);
    expect(phone.find('.app-bar').exists()).toBe(true);
    expect(phone.find('.navbar').exists()).toBe(false);
    phone.unmount();

    const desktop = await mountShell('/', 768);
    expect(desktop.find('.app-bar').exists()).toBe(false);
    expect(desktop.find('.navbar').exists()).toBe(true);
    desktop.unmount();
  });

  it('shows no navigation on a hideNav route', async () => {
    const wrapper = await mountShell('/lists/x/shop', 390);

    expect(wrapper.find('.app-bar').exists()).toBe(false);
    expect(wrapper.find('.navbar').exists()).toBe(false);
    expect(wrapper.find('button[aria-label="Menu"]').exists()).toBe(false);
    // The shop view itself is tested in ListShopView.test.ts; an unknown list is enough to show a heading.
    await vi.waitFor(() => expect(wrapper.get('main h1').text()).toBe(copy.listMissing));
    wrapper.unmount();
  });

  it('marks the page container as the toast anchor', async () => {
    const wrapper = await mountShell('/', 1280);

    expect(wrapper.find('main [data-toast-anchor]').exists()).toBe(true);
    wrapper.unmount();
  });
});
