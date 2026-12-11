import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import EmptyState from '@/components/EmptyState.vue';

describe('EmptyState', () => {
  it('renders the message', () => {
    const wrapper = mount(EmptyState, {
      props: { message: 'Lists you finish shopping end up here.' },
    });

    expect(wrapper.text()).toBe('Lists you finish shopping end up here.');
    expect(wrapper.find('button').exists()).toBe(false);
  });

  it('renders the action slot', () => {
    const wrapper = mount(EmptyState, {
      props: { message: 'Make a list.' },
      slots: { action: '<button>New list</button>' },
    });

    expect(wrapper.get('button').text()).toBe('New list');
  });
});
