import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { defineComponent, h, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import AppBar from '@/components/AppBar.vue';
import AppSheet from '@/components/AppSheet.vue';
import { copy } from '@/domain/copy';
import { routes } from '@/router';
import { mockViewport } from './mockMatchMedia';

beforeEach(() => {
  mockViewport(390);
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

async function mountBar(path = '/'): Promise<ReturnType<typeof mount>> {
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push(path);
  const wrapper = mount(AppBar, {
    global: { plugins: [createPinia(), router] },
    attachTo: document.body,
  });
  await flushPromises();
  return wrapper;
}

function menuButton(wrapper: ReturnType<typeof mount>): HTMLElement {
  return wrapper.get<HTMLElement>('button[aria-controls]').element;
}

async function openMenu(wrapper: ReturnType<typeof mount>): Promise<void> {
  await wrapper.get('button[aria-controls]').trigger('click');
  await flushPromises();
}

function pressEscape(): void {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
}

describe('NavMenu', () => {
  it('toggles the Menu button name and aria-expanded', async () => {
    const wrapper = await mountBar();
    const button = wrapper.get('button[aria-controls]');

    expect(button.attributes('aria-label')).toBe(copy.menu);
    expect(button.attributes('aria-expanded')).toBe('false');

    await openMenu(wrapper);

    expect(button.attributes('aria-label')).toBe(copy.closeMenu);
    expect(button.attributes('aria-expanded')).toBe('true');
    wrapper.unmount();
  });

  it('lists the four areas, focuses the first and marks the current area', async () => {
    const wrapper = await mountBar('/library/x');
    await openMenu(wrapper);
    const links = wrapper.findAll('nav a');

    expect(links.map((link) => link.text())).toEqual(['Lists', 'Library', 'Import', 'Settings']);
    expect(document.activeElement).toBe(links[0]?.element);
    expect(links.map((link) => link.attributes('aria-current'))).toEqual([
      undefined,
      'page',
      undefined,
      undefined,
    ]);
    expect(wrapper.get('button[aria-controls]').attributes('aria-controls')).toBe(
      wrapper.get('nav').attributes('id'),
    );
    wrapper.unmount();
  });

  it('closes on Escape and returns focus to the Menu button', async () => {
    const wrapper = await mountBar();
    menuButton(wrapper).focus();
    await openMenu(wrapper);

    pressEscape();
    await flushPromises();

    expect(wrapper.find('nav').exists()).toBe(false);
    expect(document.activeElement).toBe(menuButton(wrapper));
    wrapper.unmount();
  });

  it('closes on a click on the scrim', async () => {
    const wrapper = await mountBar();
    await openMenu(wrapper);

    await wrapper.get('.nav-menu__scrim').trigger('click');
    await flushPromises();

    expect(wrapper.find('nav').exists()).toBe(false);
    wrapper.unmount();
  });

  it('navigates and closes when an item is chosen', async () => {
    const wrapper = await mountBar();
    await openMenu(wrapper);

    await wrapper.findAll('nav a')[1]?.trigger('click');
    await flushPromises();

    expect(wrapper.find('nav').exists()).toBe(false);
    wrapper.unmount();
  });

  it('is a layer: Escape closes a sheet on top first, then the menu', async () => {
    const Harness = defineComponent({
      setup() {
        const isSheetOpen = ref(false);
        return () => [
          h(AppBar),
          h('button', { class: 'open-sheet', onClick: () => (isSheetOpen.value = true) }, 'Open'),
          h(AppSheet, {
            open: isSheetOpen.value,
            title: 'Sheet',
            'onUpdate:open': (value: boolean) => (isSheetOpen.value = value),
          }),
        ];
      },
    });
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push('/');
    const wrapper = mount(Harness, {
      global: { plugins: [createPinia(), router] },
      attachTo: document.body,
    });
    await flushPromises();
    await wrapper.get('button[aria-controls]').trigger('click');
    await flushPromises();
    await wrapper.get('.open-sheet').trigger('click');
    await flushPromises();
    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();

    pressEscape();
    await flushPromises();

    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(wrapper.find('nav').exists()).toBe(true);

    pressEscape();
    await flushPromises();

    expect(wrapper.find('nav').exists()).toBe(false);
    wrapper.unmount();
  });
});
