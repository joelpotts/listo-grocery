import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import IconButton from '@/components/IconButton.vue';

describe('IconButton', () => {
  it('requires a label', () => {
    // @ts-expect-error label is required
    const p: InstanceType<typeof IconButton>['$props'] = { icon: 'add' };

    expect(p.icon).toBe('add');
  });

  it('renders aria-label from label', () => {
    const wrapper = mount(IconButton, { props: { label: 'Close', icon: 'close' } });

    expect(wrapper.attributes('aria-label')).toBe('Close');
    expect(wrapper.attributes('type')).toBe('button');
  });

  it('renders aria-expanded only when expanded is set', () => {
    const plain = mount(IconButton, { props: { label: 'More', icon: 'more' } });
    const closed = mount(IconButton, { props: { label: 'More', icon: 'more', expanded: false } });
    const open = mount(IconButton, { props: { label: 'More', icon: 'more', expanded: true } });

    expect(plain.attributes('aria-expanded')).toBeUndefined();
    expect(closed.attributes('aria-expanded')).toBe('false');
    expect(open.attributes('aria-expanded')).toBe('true');
  });

  it('renders aria-pressed only when pressed is set', () => {
    const plain = mount(IconButton, { props: { label: 'More', icon: 'more' } });
    const pressed = mount(IconButton, { props: { label: 'More', icon: 'more', pressed: true } });

    expect(plain.attributes('aria-pressed')).toBeUndefined();
    expect(pressed.attributes('aria-pressed')).toBe('true');
  });

  it('marks the circle and variant classes', () => {
    const wrapper = mount(IconButton, {
      props: { label: 'Add', icon: 'add', circle: true, variant: 'danger' },
    });

    expect(wrapper.classes()).toContain('icon-button--circle');
    expect(wrapper.classes()).toContain('icon-button--danger');
  });

  it('suppresses click when disabled', async () => {
    const wrapper = mount(IconButton, { props: { label: 'Add', icon: 'add', disabled: true } });

    await wrapper.trigger('click');

    expect(wrapper.emitted('click')).toBeUndefined();
  });

  it('emits click when enabled', async () => {
    const wrapper = mount(IconButton, { props: { label: 'Add', icon: 'add' } });

    await wrapper.trigger('click');

    expect(wrapper.emitted('click')).toHaveLength(1);
  });
});
