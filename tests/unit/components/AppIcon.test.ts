import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import AppIcon from '@/components/AppIcon.vue';
import { ICONS } from '@/components/icons';
import type { IconName } from '@/components/icons';

const ICON_NAMES = [
  'add',
  'archive',
  'back',
  'backup',
  'camera',
  'check',
  'chevron-down',
  'chevron-right',
  'close',
  'copy',
  'delete',
  'drag-handle',
  'edit',
  'error',
  'export',
  'file',
  'image',
  'import',
  'info',
  'install',
  'library',
  'link',
  'lists',
  'menu',
  'more',
  'move-down',
  'move-to',
  'move-up',
  'paste',
  'qr-code',
  'remove',
  'restore',
  'search',
  'section',
  'settings',
  'share',
  'sort',
  'source',
  'start-shopping',
  'upload',
] satisfies IconName[];

describe('ICONS', () => {
  it('has exactly the icons of the set, sorted by name', () => {
    const keys = Object.keys(ICONS);

    expect(keys).toEqual([...keys].sort());
    expect(keys).toEqual(ICON_NAMES);
  });

  it.each(ICON_NAMES)('%s has at least one element', (name) => {
    expect(ICONS[name].length).toBeGreaterThan(0);
  });
});

describe('AppIcon', () => {
  it('renders a hidden 24 px svg by default', () => {
    const svg = mount(AppIcon, { props: { name: 'add' } }).find('svg');

    expect(svg.attributes()).toMatchObject({
      'aria-hidden': 'true',
      width: '24',
      height: '24',
      viewBox: '0 0 24 24',
      stroke: 'currentColor',
      'stroke-width': '2',
    });
  });

  it('renders the requested size', () => {
    const svg = mount(AppIcon, { props: { name: 'add', size: 18 } }).find('svg');

    expect(svg.attributes('width')).toBe('18');
    expect(svg.attributes('height')).toBe('18');
  });

  it('renders the elements of the named icon', () => {
    const svg = mount(AppIcon, { props: { name: 'archive' } }).find('svg');

    const rendered = Array.from(svg.element.children).map((element) => [
      element.tagName.toLowerCase(),
      Object.fromEntries(Array.from(element.attributes).map((a) => [a.name, a.value])),
    ]);
    expect(rendered).toEqual(ICONS.archive.map(([tag, attrs]) => [tag, { ...attrs }]));
  });
});
