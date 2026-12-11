import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { afterEach, describe, expect, it } from 'vitest';

import TypedConfirmDialog from '@/components/TypedConfirmDialog.vue';

function mountDialog(): ReturnType<typeof mount> {
  return mount(TypedConfirmDialog, {
    props: {
      open: true,
      title: 'Delete all data',
      message: 'Type delete to confirm.',
      confirmLabel: 'Delete',
      danger: true,
      word: 'delete',
      fieldLabel: 'Type delete',
    },
    attachTo: document.body,
  });
}

function confirmButton(): HTMLButtonElement {
  const button = Array.from(document.body.querySelectorAll('button')).find(
    (candidate) => candidate.textContent?.trim() === 'Delete',
  );
  if (button === undefined) {
    throw new Error('confirm button not found');
  }
  return button;
}

async function typeInField(text: string): Promise<void> {
  const input = document.body.querySelector('input');
  if (input === null) {
    throw new Error('field not found');
  }
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await nextTick();
}

afterEach(() => {
  document.body.innerHTML = '';
  document.body.style.overflow = '';
});

describe('TypedConfirmDialog', () => {
  it.each(['', 'delet', 'deletes'])('keeps confirm disabled for "%s"', async (text) => {
    const wrapper = mountDialog();
    await nextTick();

    await typeInField(text);

    expect(confirmButton().disabled).toBe(true);
    wrapper.unmount();
  });

  it.each(['delete', ' DELETE ', 'Delete'])('enables confirm for "%s"', async (text) => {
    const wrapper = mountDialog();
    await nextTick();

    await typeInField(text);

    expect(confirmButton().disabled).toBe(false);
    wrapper.unmount();
  });

  it('puts initial focus in the field, labelled by fieldLabel', async () => {
    const wrapper = mountDialog();
    await nextTick();
    await nextTick();

    const input = document.body.querySelector('input');

    expect(document.activeElement).toBe(input);
    expect(document.body.querySelector('label')?.textContent?.trim()).toBe('Type delete');
    wrapper.unmount();
  });

  it('emits confirm when the word matches', async () => {
    const wrapper = mountDialog();
    await nextTick();
    await typeInField('delete');

    confirmButton().click();

    expect(wrapper.emitted('confirm')).toHaveLength(1);
    wrapper.unmount();
  });
});
