import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { describe, expect, it } from 'vitest';

import SegmentedControl from '@/components/SegmentedControl.vue';

const OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function mountControl(modelValue = 'system'): ReturnType<typeof mount> {
  return mount(SegmentedControl, {
    props: { modelValue, options: OPTIONS, label: 'Theme' },
    attachTo: document.body,
  });
}

describe('SegmentedControl', () => {
  it('is a radiogroup named by label with one radio per option', () => {
    const wrapper = mountControl();

    expect(wrapper.attributes('role')).toBe('radiogroup');
    expect(wrapper.attributes('aria-label')).toBe('Theme');
    expect(wrapper.findAll('[role="radio"]').map((radio) => radio.text())).toEqual([
      'System',
      'Light',
      'Dark',
    ]);
    wrapper.unmount();
  });

  it('checks the selected segment and gives only it tabindex 0', () => {
    const wrapper = mountControl('light');
    const radios = wrapper.findAll('[role="radio"]');

    expect(radios.map((radio) => radio.attributes('aria-checked'))).toEqual([
      'false',
      'true',
      'false',
    ]);
    expect(radios.map((radio) => radio.attributes('tabindex'))).toEqual(['-1', '0', '-1']);
    wrapper.unmount();
  });

  it('moves the selection with → and emits update:modelValue', async () => {
    const wrapper = mountControl();

    await wrapper.findAll('[role="radio"]')[0]?.trigger('keydown', { key: 'ArrowRight' });

    expect(wrapper.emitted('update:modelValue')).toEqual([['light']]);
    wrapper.unmount();
  });

  it('wraps with ← from the first segment and → from the last', async () => {
    const wrapper = mountControl();
    await wrapper.findAll('[role="radio"]')[0]?.trigger('keydown', { key: 'ArrowLeft' });
    await wrapper.setProps({ modelValue: 'dark' });
    await wrapper.findAll('[role="radio"]')[2]?.trigger('keydown', { key: 'ArrowRight' });

    expect(wrapper.emitted('update:modelValue')).toEqual([['dark'], ['system']]);
    wrapper.unmount();
  });

  it('moves with ↓ and ↑ too', async () => {
    const wrapper = mountControl('light');
    const light = wrapper.findAll('[role="radio"]')[1];

    await light?.trigger('keydown', { key: 'ArrowDown' });
    await light?.trigger('keydown', { key: 'ArrowUp' });

    expect(wrapper.emitted('update:modelValue')).toEqual([['dark'], ['system']]);
    wrapper.unmount();
  });

  it('moves focus to the newly selected segment', async () => {
    const wrapper = mountControl();
    await wrapper.findAll('[role="radio"]')[0]?.trigger('keydown', { key: 'ArrowRight' });
    await wrapper.setProps({ modelValue: 'light' });
    await nextTick();

    expect(document.activeElement).toBe(wrapper.findAll('[role="radio"]')[1]?.element);
    wrapper.unmount();
  });

  it('selects a segment on click', async () => {
    const wrapper = mountControl();

    await wrapper.findAll('[role="radio"]')[2]?.trigger('click');

    expect(wrapper.emitted('update:modelValue')).toEqual([['dark']]);
    wrapper.unmount();
  });
});
