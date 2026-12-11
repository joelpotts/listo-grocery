import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

import QuantityStepper from '@/components/QuantityStepper.vue';

function mountStepper(modelValue: number, disabled = false): ReturnType<typeof mount> {
  return mount(QuantityStepper, { props: { modelValue, itemName: 'Rice', disabled } });
}

function buttons(wrapper: ReturnType<typeof mount>): {
  decrease: HTMLButtonElement;
  increase: HTMLButtonElement;
} {
  return {
    decrease: wrapper.get('button[aria-label="Decrease quantity of Rice"]')
      .element as HTMLButtonElement,
    increase: wrapper.get('button[aria-label="Increase quantity of Rice"]')
      .element as HTMLButtonElement,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('QuantityStepper', () => {
  it.each([
    { value: 1, decreaseDisabled: true, increaseDisabled: false },
    { value: 2, decreaseDisabled: false, increaseDisabled: false },
    { value: 98, decreaseDisabled: false, increaseDisabled: false },
    { value: 99, decreaseDisabled: false, increaseDisabled: true },
  ])('disables the right buttons at $value', ({ value, decreaseDisabled, increaseDisabled }) => {
    const { decrease, increase } = buttons(mountStepper(value));

    expect(decrease.disabled).toBe(decreaseDisabled);
    expect(increase.disabled).toBe(increaseDisabled);
  });

  it('names the buttons after the item', () => {
    const { decrease, increase } = buttons(mountStepper(5));

    expect(decrease.getAttribute('aria-label')).toBe('Decrease quantity of Rice');
    expect(increase.getAttribute('aria-label')).toBe('Increase quantity of Rice');
  });

  it('shows the value in a polite live region', () => {
    const value = mountStepper(7).get('.quantity-stepper__value');

    expect(value.text()).toBe('7');
    expect(value.attributes('aria-live')).toBe('polite');
  });

  it('emits 99 when + is clicked at 98', async () => {
    const wrapper = mountStepper(98);

    await wrapper.get('button[aria-label="Increase quantity of Rice"]').trigger('click');

    expect(wrapper.emitted('update:modelValue')).toEqual([[99]]);
  });

  it('emits 1 when − is clicked at 2', async () => {
    const wrapper = mountStepper(2);

    await wrapper.get('button[aria-label="Decrease quantity of Rice"]').trigger('click');

    expect(wrapper.emitted('update:modelValue')).toEqual([[1]]);
  });

  it('emits nothing from a disabled button', async () => {
    const atMin = mountStepper(1);
    const atMax = mountStepper(99);

    await atMin.get('button[aria-label="Decrease quantity of Rice"]').trigger('click');
    await atMax.get('button[aria-label="Increase quantity of Rice"]').trigger('click');

    expect(atMin.emitted('update:modelValue')).toBeUndefined();
    expect(atMax.emitted('update:modelValue')).toBeUndefined();
  });

  it('disables both buttons when disabled', () => {
    const { decrease, increase } = buttons(mountStepper(5, true));

    expect(decrease.disabled).toBe(true);
    expect(increase.disabled).toBe(true);
  });

  it.each([
    { value: 0, shown: '1', decreaseDisabled: true, increaseDisabled: false },
    { value: 100, shown: '99', decreaseDisabled: false, increaseDisabled: true },
    { value: 2.6, shown: '3', decreaseDisabled: false, increaseDisabled: false },
    { value: Number.NaN, shown: '1', decreaseDisabled: true, increaseDisabled: false },
  ])(
    'shows $value as $shown without throwing',
    ({ value, shown, decreaseDisabled, increaseDisabled }) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

      const wrapper = mountStepper(value);
      const { decrease, increase } = buttons(wrapper);

      expect(wrapper.get('.quantity-stepper__value').text()).toBe(shown);
      expect(decrease.disabled).toBe(decreaseDisabled);
      expect(increase.disabled).toBe(increaseDisabled);
      expect(warn).toHaveBeenCalledWith(
        'QuantityStepper: modelValue must be an integer 1–99',
        value,
      );
    },
  );

  it('steps from the clamped value', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const wrapper = mountStepper(100);

    await wrapper.get('button[aria-label="Decrease quantity of Rice"]').trigger('click');

    expect(wrapper.emitted('update:modelValue')).toEqual([[98]]);
  });

  it('does not warn for a valid value', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    mountStepper(50);

    expect(warn).not.toHaveBeenCalled();
  });
});
