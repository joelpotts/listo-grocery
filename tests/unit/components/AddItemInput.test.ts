import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import AddItemInput from '@/components/AddItemInput.vue';

function mountInput(props: Record<string, unknown> = {}): ReturnType<typeof mount> {
  return mount(AddItemInput, {
    props: { label: 'Add item to Risotto', placeholder: 'Add item…', ...props },
    attachTo: document.body,
  });
}

describe('AddItemInput', () => {
  it('names the input by its label', () => {
    const wrapper = mountInput();

    expect(wrapper.get('label').text()).toBe('Add item to Risotto');
    expect(wrapper.get('input').attributes('placeholder')).toBe('Add item…');
    expect(wrapper.get('input').attributes('maxlength')).toBe('80');
    wrapper.unmount();
  });

  it('emits the trimmed text on Enter and keeps focus', async () => {
    const wrapper = mountInput();
    const input = wrapper.get('input');
    input.element.focus();

    await input.setValue('  Rice ');
    await input.trigger('keydown', { key: 'Enter' });

    expect(wrapper.emitted('submit')).toEqual([['Rice']]);
    expect(document.activeElement).toBe(input.element);
    wrapper.unmount();
  });

  it('clear(text) keeps what was typed after that text was submitted', async () => {
    const wrapper = mountInput();
    const input = wrapper.get('input');
    await input.setValue('Eggs');

    (wrapper.vm as unknown as { clear: (submitted?: string) => void }).clear('Milk');
    await wrapper.vm.$nextTick();

    expect((input.element as HTMLInputElement).value).toBe('Eggs');
    (wrapper.vm as unknown as { clear: (submitted?: string) => void }).clear('Eggs');
    await wrapper.vm.$nextTick();
    expect((input.element as HTMLInputElement).value).toBe('');
    wrapper.unmount();
  });

  it('emits nothing for whitespace-only text', async () => {
    const wrapper = mountInput();
    const input = wrapper.get('input');

    await input.setValue('   ');
    await input.trigger('keydown', { key: 'Enter' });

    expect(wrapper.emitted('submit')).toBeUndefined();
    wrapper.unmount();
  });

  it('emits input on every edit', async () => {
    const wrapper = mountInput();

    await wrapper.get('input').setValue('Ri');

    expect(wrapper.emitted('input')).toEqual([['Ri']]);
    wrapper.unmount();
  });

  it('empties the field with clear()', async () => {
    const wrapper = mountInput();
    const input = wrapper.get('input');
    await input.setValue('Rice');

    (wrapper.vm as unknown as { clear: () => void }).clear();
    await wrapper.vm.$nextTick();

    expect(input.element.value).toBe('');
    wrapper.unmount();
  });

  it('keeps the text when the owner shows an error', async () => {
    const wrapper = mountInput();
    await wrapper.get('input').setValue('Parmesan');
    await wrapper.get('input').trigger('keydown', { key: 'Enter' });

    await wrapper.setProps({ error: 'Parmesan is already in Risotto.' });

    expect(wrapper.get('input').element.value).toBe('Parmesan');
    expect(wrapper.get('input').attributes('aria-invalid')).toBe('true');
    expect(wrapper.get('input').attributes('aria-describedby')).toBe(
      wrapper.get('.field-shell__error').attributes('id'),
    );
    wrapper.unmount();
  });

  it('has no aria-invalid or aria-describedby without an error', () => {
    const wrapper = mountInput();

    expect(wrapper.get('input').attributes('aria-invalid')).toBeUndefined();
    expect(wrapper.get('input').attributes('aria-describedby')).toBeUndefined();
    wrapper.unmount();
  });
});
