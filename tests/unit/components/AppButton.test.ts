import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import AppButton from '@/components/AppButton.vue';

const VARIANTS = ['primary', 'secondary', 'danger', 'ghost', 'neutral'] as const;

function makeRouter(): ReturnType<typeof createRouter> {
  return createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/lists', component: { template: '<div />' } }],
  });
}

describe('AppButton', () => {
  it.each(VARIANTS)('renders the %s variant class', (variant) => {
    const wrapper = mount(AppButton, { props: { variant }, slots: { default: 'Go' } });

    expect(wrapper.classes()).toContain(`app-button--${variant}`);
  });

  it('is a secondary medium button by default', () => {
    const wrapper = mount(AppButton, { slots: { default: 'Go' } });

    expect(wrapper.classes()).toContain('app-button--secondary');
    expect(wrapper.classes()).not.toContain('app-button--lg');
    expect(wrapper.attributes('type')).toBe('button');
  });

  it('marks the large size', () => {
    const wrapper = mount(AppButton, { props: { size: 'lg' }, slots: { default: 'Go' } });

    expect(wrapper.classes()).toContain('app-button--lg');
  });

  it('emits click when enabled', async () => {
    const wrapper = mount(AppButton, { slots: { default: 'Go' } });

    await wrapper.trigger('click');

    expect(wrapper.emitted('click')).toHaveLength(1);
  });

  it('sets the disabled attribute and suppresses click', async () => {
    const wrapper = mount(AppButton, { props: { disabled: true }, slots: { default: 'Go' } });

    await wrapper.trigger('click');

    expect(wrapper.attributes('disabled')).toBeDefined();
    expect(wrapper.emitted('click')).toBeUndefined();
  });

  it('renders aria-pressed when pressed is set', () => {
    const wrapper = mount(AppButton, { props: { pressed: true }, slots: { default: 'Go' } });

    expect(wrapper.attributes('aria-pressed')).toBe('true');
  });

  it('has no aria-pressed when pressed is not set', () => {
    const wrapper = mount(AppButton, { slots: { default: 'Go' } });

    expect(wrapper.attributes('aria-pressed')).toBeUndefined();
  });

  it('renders the icon slot before the label', () => {
    const wrapper = mount(AppButton, {
      slots: { icon: '<i class="leading" />', default: 'Go' },
    });

    expect(wrapper.element.firstElementChild?.querySelector('.leading')).not.toBeNull();
    expect(wrapper.text()).toBe('Go');
  });

  it('renders a link with the resolved href when it has `to`', async () => {
    const router = makeRouter();
    await router.push('/lists');
    const wrapper = mount(AppButton, {
      props: { to: '/lists' },
      slots: { default: 'Lists' },
      global: { plugins: [router] },
    });

    expect(wrapper.element.tagName).toBe('A');
    expect(wrapper.attributes('href')).toBe('/lists');
  });

  it('renders a disabled button, not a link, with `to` and `disabled`', async () => {
    const router = makeRouter();
    await router.push('/lists');
    const wrapper = mount(AppButton, {
      props: { to: '/lists', disabled: true },
      slots: { default: 'Lists' },
      global: { plugins: [router] },
    });

    expect(wrapper.element.tagName).toBe('BUTTON');
    expect(wrapper.attributes('disabled')).toBeDefined();
    expect(wrapper.find('a').exists()).toBe(false);
  });
});
