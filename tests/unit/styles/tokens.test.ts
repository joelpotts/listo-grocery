import { describe, expect, it } from 'vitest';

import { readTokenSets } from './tokenCss';

const COLOUR = [
  '--color-page',
  '--color-card',
  '--color-bg',
  '--color-surface',
  '--color-surface-2',
  '--color-sheet',
  '--color-border',
  '--color-control',
  '--color-text',
  '--color-text-muted',
  '--color-accent',
  '--color-on-accent',
  '--color-accent-text',
  '--color-accent-subtle',
  '--color-danger',
  '--color-danger-fill',
  '--color-danger-subtle',
  '--color-focus',
  '--color-toast-bg',
  '--color-toast-text',
  '--color-toast-action',
  '--color-toast-outline',
  '--color-on-danger',
  '--color-scrim',
  '--color-disabled-bg',
  '--color-disabled-text',
  '--color-qr-dark',
  '--color-qr-light',
  '--color-brand',
  '--color-on-brand',
];
const TYPE = [
  '--font-sans',
  '--type-page-title',
  '--type-page-title-compact',
  '--tracking-page-title',
  '--type-app-bar',
  '--type-card-title',
  '--type-shop-item',
  '--type-sheet-title',
  '--type-body',
  '--type-button',
  '--type-secondary',
  '--type-small',
  '--type-group-heading',
];
const SPACING = [
  '--space-4',
  '--space-8',
  '--space-12',
  '--space-16',
  '--space-20',
  '--space-24',
  '--space-32',
  '--space-48',
  '--gutter',
];
const RADII = [
  '--radius-sm',
  '--radius-control',
  '--radius-lg',
  '--radius-card',
  '--radius-sheet',
  '--radius-full',
];
const LAYOUT = [
  '--tap-min',
  '--row-min',
  '--row-shop',
  '--app-bar-height',
  '--navbar-height',
  '--page-max',
  '--content-max',
  '--library-column',
  '--master-width',
  '--settings-max',
  '--dialog-width',
  '--stepper-width',
  '--confirm-width',
];
const SIZES = [
  '--border-width',
  '--field-height',
  '--button-height',
  '--button-height-lg',
  '--segment-height',
  '--stepper-circle',
  '--checkbox-shop',
  '--icon-size',
];
const LAYERS = ['--z-bar', '--z-menu-panel', '--z-sheet', '--z-popover', '--z-toast'];
const ELEVATION = [
  '--shadow-sheet',
  '--shadow-raised',
  '--shadow-popover',
  '--shadow-toast',
  '--border-raised',
];
const MOTION = [
  '--duration',
  '--duration-tick-fill',
  '--duration-tick-collapse',
  '--duration-highlight',
];

const EXPECTED = [
  ...COLOUR,
  ...TYPE,
  ...SPACING,
  ...RADII,
  ...LAYOUT,
  ...SIZES,
  ...LAYERS,
  ...ELEVATION,
  ...MOTION,
];
const THEMED = [...COLOUR, ...ELEVATION];

describe('tokens.css', () => {
  const sets = readTokenSets();

  it('defines exactly the expected token names, in group order', () => {
    expect([...sets.light.keys()]).toEqual(EXPECTED);
  });

  it.each([
    ['data-theme="dark"', sets.darkAttribute],
    ['prefers-color-scheme: dark', sets.darkSystem],
  ])('gives every Colour and Elevation token a dark value in %s', (_label, dark) => {
    expect([...dark.keys()].filter((name) => !THEMED.includes(name))).toEqual([]);
    expect(THEMED.filter((name) => !dark.has(name))).toEqual([]);
  });

  it('keeps the two dark sets identical', () => {
    expect(sets.darkSystem).toEqual(sets.darkAttribute);
  });

  it('sets the colour scheme with each theme and follows the system only without data-theme="light"', () => {
    expect(sets.css).toMatch(/:root\s*\{\s*color-scheme: light;/);
    expect(sets.css).toMatch(/:root\[data-theme='dark'\]\s*\{\s*color-scheme: dark;/);
    expect(sets.css).toMatch(
      /@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme='light'\]\)\s*\{\s*color-scheme: dark;/,
    );
  });

  it('zeroes every duration under prefers-reduced-motion', () => {
    expect([...sets.reducedMotion.keys()]).toEqual(MOTION);
    expect([...sets.reducedMotion.values()].every((value) => value === '0ms')).toBe(true);
  });
});
