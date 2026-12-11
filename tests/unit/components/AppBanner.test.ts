import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

import AppBanner from '@/components/AppBanner.vue';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('AppBanner', () => {
  it('renders the message and the action slot', () => {
    const wrapper = mount(AppBanner, {
      props: { message: 'Install Listo to use it offline.', dismissLabel: 'Close' },
      slots: { action: '<button>Install</button>' },
    });

    expect(wrapper.text()).toContain('Install Listo to use it offline.');
    expect(wrapper.findAll('button').map((button) => button.text())).toContain('Install');
  });

  it('is a status with a × named dismissLabel that emits dismiss', async () => {
    const wrapper = mount(AppBanner, { props: { message: 'Hello', dismissLabel: 'Close' } });

    await wrapper.get('button[aria-label="Close"]').trigger('click');

    expect(wrapper.attributes('role')).toBe('status');
    expect(wrapper.emitted('dismiss')).toHaveLength(1);
  });

  it('has no × and no role when it is not dismissible, and logs no warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const wrapper = mount(AppBanner, {
      props: { message: 'Archived 2 Dec 2026', dismissible: false },
    });

    expect(wrapper.find('button').exists()).toBe(false);
    expect(wrapper.attributes('role')).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns in development when dismissible without a dismissLabel', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    mount(AppBanner, { props: { message: 'Hello' } });

    expect(warn).toHaveBeenCalledTimes(1);
  });
});
