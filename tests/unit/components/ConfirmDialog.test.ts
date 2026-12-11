import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { afterEach, describe, expect, it } from 'vitest';

import ConfirmDialog from '@/components/ConfirmDialog.vue';

function mountDialog(props: Record<string, unknown> = {}): ReturnType<typeof mount> {
  return mount(ConfirmDialog, {
    props: {
      open: true,
      title: 'Delete section',
      message: 'Delete Dinner and its 2 subsections and 5 items?',
      confirmLabel: 'Delete',
      ...props,
    },
    attachTo: document.body,
  });
}

function buttonNamed(name: string): HTMLButtonElement | undefined {
  return Array.from(document.body.querySelectorAll('button')).find(
    (button) => button.textContent?.trim() === name,
  );
}

afterEach(() => {
  document.body.innerHTML = '';
  document.body.style.overflow = '';
});

describe('ConfirmDialog', () => {
  it('is an alertdialog labelled by its title and described by its message', async () => {
    const wrapper = mountDialog();
    await nextTick();
    const dialog = document.body.querySelector('[role="alertdialog"]');

    expect(
      document.getElementById(dialog?.getAttribute('aria-labelledby') ?? '')?.textContent,
    ).toContain('Delete section');
    expect(
      document.getElementById(dialog?.getAttribute('aria-describedby') ?? '')?.textContent,
    ).toContain('Delete Dinner and its 2 subsections and 5 items?');
    wrapper.unmount();
  });

  it('puts initial focus on Cancel', async () => {
    const wrapper = mountDialog();
    await nextTick();
    await nextTick();

    expect(document.activeElement).toBe(buttonNamed('Cancel'));
    wrapper.unmount();
  });

  it('emits cancel and closes on Escape', async () => {
    const wrapper = mountDialog();
    await nextTick();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await nextTick();

    expect(wrapper.emitted('cancel')).toHaveLength(1);
    expect(wrapper.emitted('update:open')).toEqual([[false]]);
    wrapper.unmount();
  });

  it('emits cancel on backdrop click', async () => {
    const wrapper = mountDialog();
    await nextTick();

    document.body.querySelector<HTMLElement>('.confirm-dialog__scrim')?.click();

    expect(wrapper.emitted('cancel')).toHaveLength(1);
    wrapper.unmount();
  });

  it('emits confirm and closes with the confirm button', async () => {
    const wrapper = mountDialog();
    await nextTick();

    buttonNamed('Delete')?.click();

    expect(wrapper.emitted('confirm')).toHaveLength(1);
    expect(wrapper.emitted('update:open')).toEqual([[false]]);
    wrapper.unmount();
  });

  it('uses the danger variant when danger is set', async () => {
    const wrapper = mountDialog({ danger: true });
    await nextTick();

    expect(buttonNamed('Delete')?.classList.contains('app-button--danger')).toBe(true);
    wrapper.unmount();
  });

  it('uses the primary variant otherwise', async () => {
    const wrapper = mountDialog({ confirmLabel: 'Archive' });
    await nextTick();

    expect(buttonNamed('Archive')?.classList.contains('app-button--primary')).toBe(true);
    wrapper.unmount();
  });

  it('renders nothing while closed', () => {
    const wrapper = mountDialog({ open: false });

    expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
    wrapper.unmount();
  });
});
