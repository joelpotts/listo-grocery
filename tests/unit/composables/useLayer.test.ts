// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AppSheet from '@/components/AppSheet.vue';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import { mockMatchMedia } from '../components/mockMatchMedia';

/** A page whose sheet holds a "Delete" button that opens a confirm dialog. */
const Harness = defineComponent({
  setup(_props, { expose }) {
    const isSheetOpen = ref(false);
    const isDialogOpen = ref(false);
    expose({ isSheetOpen, isDialogOpen });
    return () => [
      h('button', { onClick: () => (isSheetOpen.value = true) }, 'Open sheet'),
      h(
        AppSheet,
        {
          open: isSheetOpen.value,
          title: 'Edit section',
          'onUpdate:open': (value: boolean) => (isSheetOpen.value = value),
        },
        {
          default: () =>
            h('button', { onClick: () => (isDialogOpen.value = true) }, 'Delete section'),
        },
      ),
      h(ConfirmDialog, {
        open: isDialogOpen.value,
        title: 'Delete section',
        message: 'Delete Dinner?',
        confirmLabel: 'Delete',
        danger: true,
        'onUpdate:open': (value: boolean) => (isDialogOpen.value = value),
      }),
    ];
  },
});

async function settle(): Promise<void> {
  await nextTick();
  await nextTick();
}

function pressEscape(): void {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
}

beforeEach(() => {
  mockMatchMedia(false);
  document.body.style.overflow = 'scroll';
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
  document.body.style.overflow = '';
});

describe('useLayer', () => {
  async function openBoth(): Promise<{
    wrapper: ReturnType<typeof mount>;
    deleteButton: HTMLElement;
  }> {
    const wrapper = mount(Harness, { attachTo: document.body });
    wrapper.get('button').element.focus();
    await wrapper.get('button').trigger('click');
    await settle();
    const deleteButton = Array.from(document.body.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === 'Delete section',
    );
    if (deleteButton === undefined) {
      throw new Error('delete button not found');
    }
    deleteButton.focus();
    deleteButton.click();
    await settle();
    return { wrapper, deleteButton };
  }

  it('renders a dialog opened from a sheet later in body', async () => {
    const { wrapper } = await openBoth();

    const sheet = document.body.querySelector('[role="dialog"]');
    const dialog = document.body.querySelector('[role="alertdialog"]');

    expect(sheet).not.toBeNull();
    expect(dialog).not.toBeNull();
    const bodyChildren = Array.from(document.body.children);
    const sheetRoot = sheet?.closest('body > *') ?? null;
    const dialogRoot = dialog?.closest('body > *') ?? null;

    expect(bodyChildren.indexOf(dialogRoot as Element)).toBeGreaterThan(
      bodyChildren.indexOf(sheetRoot as Element),
    );
    expect(bodyChildren.indexOf(sheetRoot as Element)).toBeGreaterThanOrEqual(0);
    wrapper.unmount();
  });

  it('closes the dialog on the first Escape and the sheet on the second', async () => {
    const { wrapper, deleteButton } = await openBoth();

    pressEscape();
    await settle();

    expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
    expect(document.activeElement).toBe(deleteButton);

    pressEscape();
    await settle();

    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    wrapper.unmount();
  });

  it('locks body scroll until the last layer closes, then restores the old value', async () => {
    const { wrapper } = await openBoth();
    expect(document.body.style.overflow).toBe('hidden');

    pressEscape();
    await settle();
    expect(document.body.style.overflow).toBe('hidden');

    pressEscape();
    await settle();
    expect(document.body.style.overflow).toBe('scroll');
    wrapper.unmount();
  });

  it('returns focus to the sheet opener after the sheet closes', async () => {
    const { wrapper } = await openBoth();

    pressEscape();
    await settle();
    pressEscape();
    await settle();

    expect(document.activeElement).toBe(wrapper.get('button').element);
    wrapper.unmount();
  });
});
