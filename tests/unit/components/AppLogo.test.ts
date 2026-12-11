import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import AppLogo from '@/components/AppLogo.vue';

describe('AppLogo', () => {
  it('draws the check in a rounded square with the brand colours', () => {
    const wrapper = mount(AppLogo);

    expect(wrapper.find('svg').attributes('aria-hidden')).toBe('true');
    expect(wrapper.find('rect').attributes()).toMatchObject({
      x: '0',
      y: '0',
      width: '24',
      height: '24',
      rx: '6',
      fill: 'var(--color-brand)',
    });
    expect(wrapper.find('path').attributes()).toMatchObject({
      d: 'M16.8 8.4 10.2 15 7.2 12',
      fill: 'none',
      stroke: 'var(--color-on-brand)',
      'stroke-width': '2.5',
    });
  });

  it('is 28 px by default and takes a size', () => {
    expect(mount(AppLogo).find('svg').attributes('width')).toBe('28');

    const svg = mount(AppLogo, { props: { size: 40 } }).find('svg');

    expect(svg.attributes('width')).toBe('40');
    expect(svg.attributes('height')).toBe('40');
  });
});
