import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import BottomBar from '@/components/BottomBar.vue';
import { mockViewport } from './mockMatchMedia';

let slot: HTMLElement;

beforeEach(() => {
  slot = document.createElement('div');
  slot.id = 'bottom-bar-slot';
  document.body.append(slot);
});

afterEach(() => {
  slot.remove();
  vi.unstubAllGlobals();
});

function mountBar(): ReturnType<typeof mount> {
  return mount(BottomBar, { slots: { default: '<button>New list</button>' } });
}

describe('BottomBar', () => {
  it('renders its slot into #bottom-bar-slot below 1024 px', async () => {
    mockViewport(1023);

    const wrapper = mountBar();
    await wrapper.vm.$nextTick();

    expect(slot.querySelector('button')?.textContent).toBe('New list');
    wrapper.unmount();
  });

  it('renders nothing from 1024 px', async () => {
    mockViewport(1024);

    const wrapper = mountBar();
    await wrapper.vm.$nextTick();

    expect(slot.children).toHaveLength(0);
    expect(wrapper.text()).toBe('');
    wrapper.unmount();
  });

  it('moves into the slot when the viewport narrows', async () => {
    const viewport = mockViewport(1280);
    const wrapper = mountBar();

    viewport.setWidth(800);
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    expect(slot.querySelector('button')?.textContent).toBe('New list');
    wrapper.unmount();
  });
});
