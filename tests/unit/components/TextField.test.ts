import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import TextField from '@/components/TextField.vue';

function mountField(props: Record<string, unknown> = {}): ReturnType<typeof mount> {
  return mount(TextField, {
    props: { modelValue: '', label: 'Name', maxlength: 80, ...props },
    attachTo: document.body,
  });
}

describe('TextField', () => {
  it('links the label to the input', () => {
    const wrapper = mountField();
    const input = wrapper.get('input');

    expect(wrapper.get('label').attributes('for')).toBe(input.attributes('id'));
    expect(wrapper.get('label').text()).toBe('Name');
    wrapper.unmount();
  });

  it('keeps a hidden label in the DOM', () => {
    const wrapper = mountField({ hideLabel: true });

    expect(wrapper.get('label').classes()).toContain('visually-hidden');
    expect(wrapper.get('label').attributes('for')).toBe(wrapper.get('input').attributes('id'));
    wrapper.unmount();
  });

  it('passes type, inputmode and autocomplete to the input', () => {
    const wrapper = mountField({ type: 'search', inputmode: 'search', autocomplete: 'name' });
    const input = wrapper.get('input');

    expect(input.attributes('type')).toBe('search');
    expect(input.attributes('inputmode')).toBe('search');
    expect(input.attributes('autocomplete')).toBe('name');
    wrapper.unmount();
  });

  it('turns autocomplete off by default', () => {
    const wrapper = mountField();

    expect(wrapper.get('input').attributes('autocomplete')).toBe('off');
    wrapper.unmount();
  });

  it('sets the native maxlength', () => {
    const wrapper = mountField();

    expect(wrapper.get('input').attributes('maxlength')).toBe('80');
    wrapper.unmount();
  });

  it('emits update:modelValue while typing', async () => {
    const wrapper = mountField();

    await wrapper.get('input').setValue('Rice');

    expect(wrapper.emitted('update:modelValue')).toEqual([['Rice']]);
    wrapper.unmount();
  });

  it('emits enter on Enter', async () => {
    const wrapper = mountField();

    await wrapper.get('input').trigger('keydown', { key: 'Enter' });

    expect(wrapper.emitted('enter')).toHaveLength(1);
    wrapper.unmount();
  });

  it('focuses on mount with autofocus', () => {
    const wrapper = mountField({ autofocus: true, modelValue: 'Rice' });
    const input = wrapper.get('input').element;

    expect(document.activeElement).toBe(input);
    wrapper.unmount();
  });

  describe('counter', () => {
    it.each([
      [69, false],
      [70, true],
      [80, true],
    ])('with %i characters unfocused: shown is %s', (length, isShown) => {
      const wrapper = mountField({ modelValue: 'a'.repeat(length) });

      expect(wrapper.find('.text-field__counter').exists()).toBe(isShown);
      wrapper.unmount();
    });

    it('shows while focused and hides after blur', async () => {
      const wrapper = mountField({ modelValue: 'Rice' });

      await wrapper.get('input').trigger('focus');
      expect(wrapper.get('.text-field__counter').text()).toBe('4 / 80');

      await wrapper.get('input').trigger('blur');
      expect(wrapper.find('.text-field__counter').exists()).toBe(false);
      wrapper.unmount();
    });

    it('is aria-hidden', () => {
      const wrapper = mountField({ modelValue: 'a'.repeat(75) });

      expect(wrapper.get('.text-field__counter').attributes('aria-hidden')).toBe('true');
      wrapper.unmount();
    });

    it('turns danger at the limit only', () => {
      const atLimit = mountField({ modelValue: 'a'.repeat(80) });
      const below = mountField({ modelValue: 'a'.repeat(79) });

      expect(atLimit.get('.text-field__counter').text()).toBe('80 / 80');
      expect(atLimit.get('.text-field__counter').classes()).toContain('text-field__counter--limit');
      expect(below.get('.text-field__counter').classes()).not.toContain(
        'text-field__counter--limit',
      );
      atLimit.unmount();
      below.unmount();
    });
  });

  describe('error', () => {
    it('sets aria-invalid and points aria-describedby at the message', () => {
      const wrapper = mountField({ error: 'Enter a name.' });
      const input = wrapper.get('input');
      const message = wrapper.get('.field-shell__error');

      expect(input.attributes('aria-invalid')).toBe('true');
      expect(input.attributes('aria-describedby')).toBe(message.attributes('id'));
      expect(message.text()).toBe('Enter a name.');
      wrapper.unmount();
    });

    it('has neither attribute without an error', () => {
      const wrapper = mountField();
      const input = wrapper.get('input');

      expect(input.attributes('aria-invalid')).toBeUndefined();
      expect(input.attributes('aria-describedby')).toBeUndefined();
      wrapper.unmount();
    });
  });
});
