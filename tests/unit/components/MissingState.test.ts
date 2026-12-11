import { mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it } from 'vitest';

import MissingState from '@/components/MissingState.vue';
import { copy } from '@/domain/copy';

describe('MissingState', () => {
  it('renders the message as the h1 and one link-button', () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: { render: () => null } }],
    });

    const wrapper = mount(MissingState, {
      props: { message: copy.listMissing, actionLabel: copy.goToLists, to: '/' },
      global: { plugins: [router] },
    });

    expect(wrapper.get('h1').text()).toBe('This list no longer exists.');
    expect(wrapper.findAll('a')).toHaveLength(1);
    expect(wrapper.get('a').text()).toBe('Go to lists');
    expect(wrapper.get('a').attributes('href')).toBe('/');
  });
});
