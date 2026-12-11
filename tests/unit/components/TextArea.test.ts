import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import TextArea from '@/components/TextArea.vue';

function mountArea(props: Record<string, unknown> = {}): ReturnType<typeof mount> {
  return mount(TextArea, {
    props: { modelValue: '', label: 'Note', maxlength: 200, ...props },
    attachTo: document.body,
  });
}

describe('TextArea', () => {
  it('links the label, sets maxlength and starts at three rows', () => {
    const wrapper = mountArea();
    const area = wrapper.get('textarea');

    expect(wrapper.get('label').attributes('for')).toBe(area.attributes('id'));
    expect(area.attributes('maxlength')).toBe('200');
    expect(area.attributes('rows')).toBe('3');
    wrapper.unmount();
  });

  it('keeps a hidden label in the DOM', () => {
    const wrapper = mountArea({ hideLabel: true });

    expect(wrapper.get('label').classes()).toContain('visually-hidden');
    wrapper.unmount();
  });

  it('emits update:modelValue while typing', async () => {
    const wrapper = mountArea();

    await wrapper.get('textarea').setValue('Grated');

    expect(wrapper.emitted('update:modelValue')).toEqual([['Grated']]);
    wrapper.unmount();
  });

  it.each([
    [189, false],
    [190, true],
    [200, true],
  ])('with %i characters unfocused: counter shown is %s', (length, isShown) => {
    const wrapper = mountArea({ modelValue: 'a'.repeat(length) });

    expect(wrapper.find('.text-field__counter').exists()).toBe(isShown);
    wrapper.unmount();
  });

  it('shows the counter while focused', async () => {
    const wrapper = mountArea({ modelValue: 'Grated' });

    await wrapper.get('textarea').trigger('focus');

    expect(wrapper.get('.text-field__counter').text()).toBe('6 / 200');
    wrapper.unmount();
  });

  it('turns the counter danger at 200 / 200', () => {
    const wrapper = mountArea({ modelValue: 'a'.repeat(200) });

    expect(wrapper.get('.text-field__counter').text()).toBe('200 / 200');
    expect(wrapper.get('.text-field__counter').classes()).toContain('text-field__counter--limit');
    wrapper.unmount();
  });

  it('sets aria-invalid and aria-describedby only with an error', async () => {
    const wrapper = mountArea();
    expect(wrapper.get('textarea').attributes('aria-invalid')).toBeUndefined();
    expect(wrapper.get('textarea').attributes('aria-describedby')).toBeUndefined();

    await wrapper.setProps({ error: 'Use 200 characters or fewer.' });

    expect(wrapper.get('textarea').attributes('aria-invalid')).toBe('true');
    expect(wrapper.get('textarea').attributes('aria-describedby')).toBe(
      wrapper.get('.field-shell__error').attributes('id'),
    );
    wrapper.unmount();
  });
});
