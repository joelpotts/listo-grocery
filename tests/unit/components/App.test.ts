import { mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it } from 'vitest';

import App from '@/App.vue';
import { routes } from '@/router';

describe('App', () => {
  it('renders the Listo heading on the home route', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push('/');
    await router.isReady();

    const wrapper = mount(App, { global: { plugins: [router] } });
    await router.isReady();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(wrapper.find('h1').text()).toBe('Listo');
  });
});
