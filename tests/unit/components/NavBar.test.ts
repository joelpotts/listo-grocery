import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it } from 'vitest';

import NavBar from '@/components/NavBar.vue';
import { routes } from '@/router';

async function mountBar(path: string): Promise<ReturnType<typeof mount>> {
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push(path);
  const wrapper = mount(NavBar, { global: { plugins: [router] } });
  await flushPromises();
  return wrapper;
}

describe('NavBar', () => {
  it('has the logo link "Listo" and the four areas in order', async () => {
    const wrapper = await mountBar('/');

    expect(wrapper.get('a[aria-label="Listo"]').attributes('href')).toBe('/');
    expect(wrapper.findAll('li a').map((link) => link.text())).toEqual([
      'Lists',
      'Library',
      'Import',
      'Settings',
    ]);
  });

  it.each([
    { path: '/', current: 'Lists' },
    { path: '/lists/x', current: 'Lists' },
    { path: '/library/x', current: 'Library' },
    { path: '/settings', current: 'Settings' },
  ])('marks $current as current on $path', async ({ path, current }) => {
    const wrapper = await mountBar(path);

    const marked = wrapper.findAll('li a[aria-current="page"]');

    expect(marked.map((link) => link.text())).toEqual([current]);
  });

  it('marks nothing on an unknown path', async () => {
    const wrapper = await mountBar('/nope');

    expect(wrapper.findAll('[aria-current]')).toHaveLength(0);
  });
});
