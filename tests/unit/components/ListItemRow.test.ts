import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import ListItemRow from '@/components/lists/ListItemRow.vue';
import type { HandleBindings } from '@/components/dragTypes';
import type { ListItem } from '@/domain/types';

const item = (overrides: Partial<ListItem> = {}): ListItem => ({
  id: 'item-rice',
  listId: 'list-1',
  name: 'Rice',
  nameKey: 'rice',
  quantity: 1,
  checked: false,
  sources: [],
  order: 0,
  createdAt: 1,
  updatedAt: 1,
  ...overrides,
});

const handle: HandleBindings = {
  itemName: 'Rice',
  lifted: false,
  disabled: false,
  hintId: 'hint',
  onKeydown: () => undefined,
  onBlur: () => undefined,
};

describe('ListItemRow', () => {
  it('has one button named after the item that emits edit', async () => {
    const wrapper = mount(ListItemRow, { props: { item: item() } });

    await wrapper.get('button.list-item-row__button').trigger('click');

    expect(wrapper.get('button.list-item-row__button').text()).toBe('Rice');
    expect(wrapper.emitted('edit')).toHaveLength(1);
  });

  it('shows the note and the source line with unique labels', () => {
    const wrapper = mount(ListItemRow, {
      props: {
        item: item({
          note: 'Arborio',
          sources: [
            { sectionName: 'Dinner', subsectionName: 'Risotto' },
            { sectionName: 'Dinner', subsectionName: 'Pasta' },
            { sectionName: 'Dinner', subsectionName: 'Risotto' },
          ],
        }),
      },
    });

    expect(wrapper.text()).toContain('Arborio');
    expect(wrapper.get('.list-item-row__source').text()).toBe('Risotto, Pasta');
  });

  it('has no source line for an ad-hoc item', () => {
    const wrapper = mount(ListItemRow, { props: { item: item() } });

    expect(wrapper.find('.list-item-row__source').exists()).toBe(false);
  });

  it('describes its button with the note and the source line', () => {
    const wrapper = mount(ListItemRow, {
      props: { item: item({ note: 'Arborio', sources: [{ sectionName: 'Dinner' }] }) },
    });

    const ids = (wrapper.get('button.list-item-row__button').attributes('aria-describedby') ?? '')
      .split(' ')
      .map((id) => wrapper.get(`[id="${id}"]`).text());

    expect(ids).toEqual(['Arborio', 'Dinner']);
  });

  it('renders the drag handle only when given handle bindings', () => {
    expect(
      mount(ListItemRow, { props: { item: item() } })
        .find('.drag-handle')
        .exists(),
    ).toBe(false);
    const withHandle = mount(ListItemRow, { props: { item: item(), handle } });

    expect(withHandle.get('.drag-handle').attributes('aria-label')).toBe('Reorder Rice');
  });

  it('emits changeQuantity with +1 and -1 from the stepper', async () => {
    const wrapper = mount(ListItemRow, { props: { item: item({ quantity: 5 }) } });

    await wrapper.get('[aria-label="Increase quantity of Rice"]').trigger('click');
    await wrapper.get('[aria-label="Decrease quantity of Rice"]').trigger('click');

    expect(wrapper.emitted('changeQuantity')).toEqual([[1], [-1]]);
  });

  it.each([
    { quantity: 1, label: 'Decrease quantity of Rice' },
    { quantity: 99, label: 'Increase quantity of Rice' },
  ])('disables "$label" at quantity $quantity', ({ quantity, label }) => {
    const wrapper = mount(ListItemRow, { props: { item: item({ quantity }) } });

    expect(wrapper.get(`[aria-label="${label}"]`).attributes('disabled')).toBeDefined();
  });
});
