import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import App from '@/App.vue';
import { routes } from '@/router';
import { mockViewport } from './mockMatchMedia';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('renders the Lists heading on the home route', async () => {
    mockViewport(390);
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push('/');
    await router.isReady();

    const wrapper = mount(App, {
      global: { plugins: [createPinia(), router] },
      attachTo: document.body,
    });
    await flushPromises();

    expect(wrapper.get('h1').text()).toBe('Lists');
    wrapper.unmount();
  });
});
