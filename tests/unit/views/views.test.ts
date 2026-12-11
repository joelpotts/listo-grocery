import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import App from '@/App.vue';
import { routes } from '@/router';
import { mockViewport } from '../components/mockMatchMedia';

afterEach(() => {
  vi.unstubAllGlobals();
});

async function mountApp(path: string, widthPx: number): Promise<ReturnType<typeof mount>> {
  mockViewport(widthPx);
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push(path);
  const wrapper = mount(App, {
    global: { plugins: [createPinia(), router] },
    attachTo: document.body,
  });
  await flushPromises();
  return wrapper;
}

describe('placeholder views', () => {
  it.each([
    { path: '/', title: 'Lists' },
    { path: '/lists/x', title: 'List' },
    { path: '/lists/x/shop', title: 'Shopping' },
    { path: '/archive', title: 'Archive' },
    { path: '/library', title: 'Library' },
    { path: '/library/x', title: 'Section' },
    { path: '/import', title: 'Import' },
    { path: '/settings', title: 'Settings' },
  ])('$path has the single heading "$title"', async ({ path, title }) => {
    const wrapper = await mountApp(path, 390);

    const headings = wrapper.findAll('h1');
    expect(headings.map((heading) => heading.text())).toEqual([title]);
    wrapper.unmount();
  });

  it('shows the library and its section headers as h1 and h2 from 1024 px', async () => {
    const wrapper = await mountApp('/library/x', 1280);

    expect(wrapper.findAll('h1').map((heading) => heading.text())).toEqual(['Library']);
    expect(wrapper.findAll('h2').map((heading) => heading.text())).toEqual(['Section']);
    wrapper.unmount();
  });

  it('shows only the section as h1 below 1024 px', async () => {
    const wrapper = await mountApp('/library/x', 800);

    expect(wrapper.findAll('h1').map((heading) => heading.text())).toEqual(['Section']);
    expect(wrapper.findAll('h2')).toHaveLength(0);
    wrapper.unmount();
  });

  it('shows the not-found sentence and a Go to lists link', async () => {
    const wrapper = await mountApp('/nope', 390);

    expect(wrapper.get('h1').text()).toBe("This page doesn't exist.");
    expect(wrapper.get('main a').text()).toBe('Go to lists');
    expect(wrapper.get('main a').attributes('href')).toBe('/');
    wrapper.unmount();
  });
});
