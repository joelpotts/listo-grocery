import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import draggable from 'vuedraggable';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import DragHandle from '@/components/DragHandle.vue';
import DragList from '@/components/DragList.vue';
import type { HandleBindings } from '@/components/dragTypes';

import { mockMatchMedia } from './mockMatchMedia';

interface Row {
  id: string;
  name: string;
}

type Mover = () => void;

const ROWS: Row[] = ['A', 'B', 'C', 'D'].map((name) => ({ id: name, name }));

let moves: Record<string, { up: Mover; down: Mover }> = {};
const mounted: VueWrapper[] = [];

/** A parent that owns `items` and renders a DragHandle in the slot, like a real screen. */
function mountList(
  props: { layout?: 'list' | 'grid'; disabled?: boolean } = {},
  rows: Row[] = ROWS,
): { wrapper: VueWrapper; items: ReturnType<typeof ref<Row[]>>; reorders: string[][] } {
  const items = ref<Row[]>(rows);
  const reorders: string[][] = [];
  moves = {};
  const Parent = defineComponent({
    setup() {
      return () =>
        h(
          DragList<Row>,
          {
            items: items.value,
            label: 'Sections',
            itemName: (row: Row) => row.name,
            onReorder: (ids: string[]) => reorders.push(ids),
            ...props,
          },
          {
            item: ({
              item,
              handle,
              moveUp,
              moveDown,
            }: {
              item: Row;
              handle: HandleBindings;
              moveUp: Mover;
              moveDown: Mover;
            }) => {
              moves[item.id] = { up: moveUp, down: moveDown };
              return h('div', { class: 'row' }, [h(DragHandle, handle), h('span', item.name)]);
            },
          },
        );
    },
  });
  const wrapper = mount(Parent, { attachTo: document.body });
  mounted.push(wrapper);
  return { wrapper, items, reorders };
}

function handleOf(wrapper: VueWrapper, name: string): HTMLButtonElement {
  const element = wrapper.find<HTMLButtonElement>(`button[aria-label="Reorder ${name}"]`).element;
  return element;
}

async function press(wrapper: VueWrapper, name: string, key: string): Promise<void> {
  await wrapper.get(`button[aria-label="Reorder ${name}"]`).trigger('keydown', { key });
  await nextTick();
  await nextTick();
}

function announcement(wrapper: VueWrapper): string {
  return wrapper.get('[aria-live="polite"]').text();
}

function order(wrapper: VueWrapper): string[] {
  return wrapper.findAll('li .row span').map((span) => span.text());
}

beforeEach(() => {
  mockMatchMedia(false);
});

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => {
    wrapper.unmount();
  });
});

describe('DragList keyboard', () => {
  it('lifts, moves and drops with announcements, emitting the full new order', async () => {
    const { wrapper, reorders } = mountList();
    handleOf(wrapper, 'B').focus();

    await press(wrapper, 'B', ' ');
    expect(announcement(wrapper)).toBe(
      'Picked up B. Use the arrow keys to move it, Space to drop, Escape to cancel.',
    );

    await press(wrapper, 'B', 'ArrowDown');
    expect(announcement(wrapper)).toBe('B, position 3 of 4.');
    expect(order(wrapper)).toEqual(['A', 'C', 'B', 'D']);

    await press(wrapper, 'B', ' ');
    expect(reorders).toEqual([['A', 'C', 'B', 'D']]);
    expect(announcement(wrapper)).toBe('Dropped B at position 3 of 4.');
  });

  it('renders from items again after a drop until the parent passes the new order', async () => {
    const { wrapper, items } = mountList();
    await press(wrapper, 'B', ' ');
    await press(wrapper, 'B', 'ArrowDown');
    await press(wrapper, 'B', ' ');

    expect(order(wrapper)).toEqual(['A', 'B', 'C', 'D']);

    items.value = ['A', 'C', 'B', 'D'].map((name) => ({ id: name, name }));
    await nextTick();

    expect(order(wrapper)).toEqual(['A', 'C', 'B', 'D']);
  });

  it('cancels with Escape: no reorder, announcement, order unchanged', async () => {
    const { wrapper, reorders } = mountList();
    await press(wrapper, 'B', ' ');
    await press(wrapper, 'B', 'ArrowDown');

    await press(wrapper, 'B', 'Escape');

    expect(reorders).toEqual([]);
    expect(announcement(wrapper)).toBe('Cancelled. B is back at position 2 of 4.');
    expect(order(wrapper)).toEqual(['A', 'B', 'C', 'D']);
  });

  it('cancels when focus moves to another element', async () => {
    const { wrapper, reorders } = mountList();
    handleOf(wrapper, 'B').focus();
    await press(wrapper, 'B', ' ');
    await press(wrapper, 'B', 'ArrowDown');

    handleOf(wrapper, 'D').focus();
    await nextTick();
    await nextTick();

    expect(reorders).toEqual([]);
    expect(announcement(wrapper)).toBe('Cancelled. B is back at position 2 of 4.');
    expect(order(wrapper)).toEqual(['A', 'B', 'C', 'D']);
    expect(handleOf(wrapper, 'B').getAttribute('aria-pressed')).toBe('false');
  });

  it('keeps the lift when its own move re-focuses the handle', async () => {
    const { wrapper } = mountList();
    handleOf(wrapper, 'B').focus();
    await press(wrapper, 'B', ' ');

    await press(wrapper, 'B', 'ArrowDown');
    await press(wrapper, 'B', 'ArrowDown');

    expect(document.activeElement).toBe(handleOf(wrapper, 'B'));
    expect(handleOf(wrapper, 'B').getAttribute('aria-pressed')).toBe('true');
    expect(announcement(wrapper)).toBe('B, position 4 of 4.');
  });

  it('ignores the blur that its own move causes', async () => {
    const { wrapper } = mountList();
    const handle = handleOf(wrapper, 'B');
    handle.focus();
    await press(wrapper, 'B', ' ');

    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    handle.dispatchEvent(new FocusEvent('blur'));
    await nextTick();
    await nextTick();

    expect(handle.getAttribute('aria-pressed')).toBe('true');
    expect(announcement(wrapper)).toBe('B, position 3 of 4.');
  });

  it('cancels the lift when items change, following the new items', async () => {
    const { wrapper, items, reorders } = mountList();
    await press(wrapper, 'B', ' ');
    await press(wrapper, 'B', 'ArrowDown');

    items.value = [...ROWS, { id: 'E', name: 'E' }];
    await nextTick();
    await nextTick();

    expect(reorders).toEqual([]);
    expect(announcement(wrapper)).toBe('Cancelled. B is back at position 2 of 5.');
    expect(order(wrapper)).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(handleOf(wrapper, 'B').getAttribute('aria-pressed')).toBe('false');
  });

  it('announces nothing when the lifted item was removed', async () => {
    const { wrapper, items } = mountList();
    await press(wrapper, 'B', ' ');
    const before = announcement(wrapper);

    items.value = ROWS.filter((row) => row.id !== 'B');
    await nextTick();
    await nextTick();

    expect(announcement(wrapper)).toBe(before);
    expect(order(wrapper)).toEqual(['A', 'C', 'D']);
  });

  it('stops at the ends and treats ← and → like ↑ and ↓', async () => {
    const { wrapper } = mountList();
    await press(wrapper, 'A', 'Enter');

    await press(wrapper, 'A', 'ArrowUp');
    expect(announcement(wrapper)).toBe('A, position 1 of 4.');

    await press(wrapper, 'A', 'ArrowRight');
    expect(announcement(wrapper)).toBe('A, position 2 of 4.');

    await press(wrapper, 'A', 'ArrowLeft');
    expect(announcement(wrapper)).toBe('A, position 1 of 4.');
  });

  it('does not emit when dropped where it started', async () => {
    const { wrapper, reorders } = mountList();
    await press(wrapper, 'B', ' ');
    await press(wrapper, 'B', ' ');

    expect(reorders).toEqual([]);
    expect(announcement(wrapper)).toBe('Dropped B at position 2 of 4.');
  });

  it('ignores arrow keys when not lifted', async () => {
    const { wrapper, reorders } = mountList();
    await press(wrapper, 'B', 'ArrowDown');

    expect(order(wrapper)).toEqual(['A', 'B', 'C', 'D']);
    expect(reorders).toEqual([]);
    expect(announcement(wrapper)).toBe('');
  });

  it('names the handle and describes it by the hint', async () => {
    const { wrapper } = mountList();
    const handle = handleOf(wrapper, 'B');
    const hint = document.getElementById(handle.getAttribute('aria-describedby') ?? '');

    expect(hint?.textContent).toBe('Press Space to pick up, then use the arrow keys to move it.');
    expect(handle.getAttribute('aria-pressed')).toBe('false');

    await press(wrapper, 'B', ' ');
    expect(handle.getAttribute('aria-pressed')).toBe('true');
  });
});

describe('DragList moveUp and moveDown', () => {
  it('emits nothing for moveUp on the first and moveDown on the last item', async () => {
    const { reorders } = mountList();

    moves.A?.up();
    moves.D?.down();

    expect(reorders).toEqual([]);
  });

  it('swaps one place and announces the position', () => {
    const { wrapper, reorders } = mountList();

    moves.A?.down();

    expect(reorders).toEqual([['B', 'A', 'C', 'D']]);
    return nextTick().then(() => {
      expect(announcement(wrapper)).toBe('A, position 2 of 4.');
    });
  });
});

describe('DragList disabled', () => {
  it('renders no handles and moveDown does nothing', () => {
    const { wrapper, reorders } = mountList({ disabled: true });

    moves.A?.down();

    expect(wrapper.findAll('button')).toHaveLength(0);
    expect(reorders).toEqual([]);
  });
});

describe('DragList structure', () => {
  it('renders a labelled list with one item per row', () => {
    const { wrapper } = mountList();

    expect(wrapper.get('ul').attributes('aria-label')).toBe('Sections');
    expect(wrapper.findAll('ul > li')).toHaveLength(4);
  });

  it('uses a vertical drop bar in grid layout and a line in list layout', () => {
    const grid = mountList({ layout: 'grid' }).wrapper;
    const list = mountList().wrapper;

    expect(grid.findComponent(draggable).vm.$attrs['ghost-class']).toBe(
      'drag-list__drop--vertical',
    );
    expect(list.findComponent(draggable).vm.$attrs['ghost-class']).toBe(
      'drag-list__drop--horizontal',
    );
  });

  it('turns the animation off under reduced motion', () => {
    mockMatchMedia(true);
    const { wrapper } = mountList();

    expect(wrapper.findComponent(draggable).vm.$attrs.animation).toBe(0);
  });
});
