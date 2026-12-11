import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import CollapsibleRow from '@/components/CollapsibleRow.vue';

function mountRow(expanded: boolean): ReturnType<typeof mount> {
  return mount(CollapsibleRow, {
    props: { expanded },
    slots: {
      leading: '<button class="handle">Reorder Risotto</button>',
      summary: '<span class="name">Risotto</span> <span class="count">3 items</span>',
      actions: '<button class="more">More</button>',
      default: '<p class="content">Rice</p>',
    },
  });
}

describe('CollapsibleRow', () => {
  it('has a toggle with aria-expanded and aria-controls', async () => {
    const wrapper = mountRow(true);
    const toggle = wrapper.get('.collapsible-row__toggle');

    expect(toggle.attributes('aria-label')).toBeUndefined();
    expect(toggle.text()).toBe('Risotto 3 items');
    expect(toggle.attributes('aria-expanded')).toBe('true');
    expect(wrapper.get('.content').element.parentElement?.id).toBe(
      toggle.attributes('aria-controls'),
    );
  });

  it('does not render the content when collapsed', () => {
    const wrapper = mountRow(false);

    expect(wrapper.get('.collapsible-row__toggle').attributes('aria-expanded')).toBe('false');
    expect(wrapper.find('.content').exists()).toBe(false);
  });

  it('emits update:expanded when the toggle is clicked', async () => {
    const wrapper = mountRow(false);

    await wrapper.get('.collapsible-row__toggle').trigger('click');

    expect(wrapper.emitted('update:expanded')).toEqual([[true]]);
  });

  it('shows a chevron right when collapsed and down when expanded', async () => {
    const collapsed = mountRow(false);
    const expanded = mountRow(true);

    expect(collapsed.get('.collapsible-row__toggle svg').html()).not.toBe(
      expanded.get('.collapsible-row__toggle svg').html(),
    );
  });

  it('orders leading, toggle and actions, with neither slot inside the toggle', () => {
    const wrapper = mountRow(false);
    const bar = wrapper.get('.collapsible-row__bar').element;
    const children = Array.from(bar.children);
    const toggle = wrapper.get('.collapsible-row__toggle').element;

    expect(children.map((child) => child.className)).toEqual([
      'handle',
      'collapsible-row__toggle',
      'more',
    ]);
    expect(toggle.querySelector('.handle')).toBeNull();
    expect(toggle.querySelector('.more')).toBeNull();
    expect(toggle.querySelector('.name')).not.toBeNull();
  });
});
