import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { afterEach, describe, expect, it } from 'vitest';

import RowMenu from '@/components/RowMenu.vue';

const ITEMS = [
  { id: 'edit', label: 'Edit' },
  { id: 'share', label: 'Share', disabled: true },
  { id: 'up', label: 'Move up' },
  { id: 'delete', label: 'Delete', danger: true },
];

function mountMenu(label = 'More actions for Dinner', items = ITEMS): ReturnType<typeof mount> {
  return mount(RowMenu, { props: { label, items }, attachTo: document.body });
}

async function settle(): Promise<void> {
  await nextTick();
  await nextTick();
}

async function openMenu(wrapper: ReturnType<typeof mount>): Promise<HTMLElement> {
  const button = wrapper.get('button');
  button.element.focus();
  await button.trigger('click');
  await settle();
  return button.element;
}

function menuItems(): HTMLElement[] {
  return Array.from(document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'));
}

function press(key: string): void {
  document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('RowMenu', () => {
  it('has a ⋮ button named by label with aria-haspopup', () => {
    const wrapper = mountMenu();
    const button = wrapper.get('button');

    expect(button.attributes('aria-label')).toBe('More actions for Dinner');
    expect(button.attributes('aria-haspopup')).toBe('menu');
    expect(button.attributes('aria-expanded')).toBe('false');
    wrapper.unmount();
  });

  it('toggles aria-expanded and renders the panel in body', async () => {
    const wrapper = mountMenu();
    await openMenu(wrapper);

    const menu = document.body.querySelector('[role="menu"]');

    expect(wrapper.get('button').attributes('aria-expanded')).toBe('true');
    expect(menu !== null && document.body.contains(menu)).toBe(true);
    expect(wrapper.element.contains(menu)).toBe(false);
    expect(wrapper.find('[role="menu"]').exists()).toBe(false);

    await wrapper.get('button').trigger('click');
    await settle();

    expect(wrapper.get('button').attributes('aria-expanded')).toBe('false');
    expect(document.body.querySelector('[role="menu"]')).toBeNull();
    wrapper.unmount();
  });

  it('focuses the first enabled item on open', async () => {
    const wrapper = mountMenu('More', [{ id: 'a', label: 'A', disabled: true }, ...ITEMS]);
    await openMenu(wrapper);

    expect(document.activeElement?.textContent?.trim()).toBe('Edit');
    wrapper.unmount();
  });

  it('moves with the arrow keys, skips disabled items and wraps', async () => {
    const wrapper = mountMenu();
    await openMenu(wrapper);

    press('ArrowDown');
    expect(document.activeElement?.textContent?.trim()).toBe('Move up');

    press('ArrowDown');
    expect(document.activeElement?.textContent?.trim()).toBe('Delete');

    press('ArrowDown');
    expect(document.activeElement?.textContent?.trim()).toBe('Edit');

    press('ArrowUp');
    expect(document.activeElement?.textContent?.trim()).toBe('Delete');
    wrapper.unmount();
  });

  it('jumps with Home and End', async () => {
    const wrapper = mountMenu();
    await openMenu(wrapper);

    press('End');
    expect(document.activeElement?.textContent?.trim()).toBe('Delete');

    press('Home');
    expect(document.activeElement?.textContent?.trim()).toBe('Edit');
    wrapper.unmount();
  });

  it('marks disabled items aria-disabled and does not select them', async () => {
    const wrapper = mountMenu();
    await openMenu(wrapper);
    const share = menuItems().find((item) => item.textContent?.trim() === 'Share');

    share?.click();

    expect(share?.getAttribute('aria-disabled')).toBe('true');
    expect(wrapper.emitted('select')).toBeUndefined();
    expect(document.body.querySelector('[role="menu"]')).not.toBeNull();
    wrapper.unmount();
  });

  it('renders a separator before the first danger item', async () => {
    const wrapper = mountMenu();
    await openMenu(wrapper);

    const separator = document.body.querySelector('[role="separator"]');

    expect(separator?.nextElementSibling?.textContent?.trim()).toBe('Delete');
    expect(document.body.querySelectorAll('[role="separator"]')).toHaveLength(1);
    wrapper.unmount();
  });

  it('has no separator without a danger item', async () => {
    const wrapper = mountMenu('More', [{ id: 'a', label: 'A' }]);
    await openMenu(wrapper);

    expect(document.body.querySelector('[role="separator"]')).toBeNull();
    wrapper.unmount();
  });

  it('emits select with the item id on Enter and closes', async () => {
    const wrapper = mountMenu();
    const button = await openMenu(wrapper);
    press('ArrowDown');

    press('Enter');
    await settle();

    expect(wrapper.emitted('select')).toEqual([['up']]);
    expect(document.body.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(button);
    wrapper.unmount();
  });

  it('emits select on click', async () => {
    const wrapper = mountMenu();
    await openMenu(wrapper);

    menuItems()[3]?.click();

    expect(wrapper.emitted('select')).toEqual([['delete']]);
    wrapper.unmount();
  });

  it('closes on Escape and returns focus to ⋮', async () => {
    const wrapper = mountMenu();
    const button = await openMenu(wrapper);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle();

    expect(document.body.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(button);
    wrapper.unmount();
  });

  it('closes on Tab and returns focus to ⋮', async () => {
    const wrapper = mountMenu();
    const button = await openMenu(wrapper);

    press('Tab');
    await settle();

    expect(document.body.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(button);
    wrapper.unmount();
  });

  it('closes when clicking outside', async () => {
    const wrapper = mountMenu();
    await openMenu(wrapper);

    document.body.click();
    await settle();

    expect(document.body.querySelector('[role="menu"]')).toBeNull();
    wrapper.unmount();
  });

  it('closes on page scroll', async () => {
    const wrapper = mountMenu();
    await openMenu(wrapper);

    document.dispatchEvent(new Event('scroll'));
    await settle();

    expect(document.body.querySelector('[role="menu"]')).toBeNull();
    wrapper.unmount();
  });

  it('closes on window resize', async () => {
    const wrapper = mountMenu();
    await openMenu(wrapper);

    window.dispatchEvent(new Event('resize'));
    await settle();

    expect(document.body.querySelector('[role="menu"]')).toBeNull();
    wrapper.unmount();
  });

  it('closes the first menu when a second one opens', async () => {
    const first = mountMenu('More actions for Dinner');
    const second = mountMenu('More actions for Lunch');
    await openMenu(first);
    expect(document.body.querySelectorAll('[role="menu"]')).toHaveLength(1);

    await openMenu(second);

    const menus = document.body.querySelectorAll('[role="menu"]');
    expect(menus).toHaveLength(1);
    expect(menus[0]?.getAttribute('aria-label')).toBe('More actions for Lunch');
    expect(first.get('button').attributes('aria-expanded')).toBe('false');
    first.unmount();
    second.unmount();
  });
});
