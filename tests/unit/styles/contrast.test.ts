import { describe, expect, it } from 'vitest';

import { readTokenSets } from './tokenCss';

/** WCAG 2.1 relative luminance of a `#rrggbb` colour. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
  const [red = 0, green = 0, blue = 0] = channels.map((value) =>
    value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** WCAG 2.1 contrast ratio between two `#rrggbb` colours. */
function contrast(foreground: string, background: string): number {
  const [lighter = 0, darker = 0] = [luminance(foreground), luminance(background)].sort(
    (a, b) => b - a,
  );
  return (lighter + 0.05) / (darker + 0.05);
}

const TEXT_PAIRS: [string, string, number][] = [
  ['--color-text', '--color-card', 4.5],
  ['--color-text', '--color-page', 4.5],
  ['--color-text-muted', '--color-card', 4.5],
  ['--color-text-muted', '--color-page', 4.5],
  ['--color-accent-text', '--color-card', 4.5],
  ['--color-accent-text', '--color-page', 4.5],
  ['--color-on-accent', '--color-accent', 4.5],
  ['--color-danger', '--color-card', 4.5],
  ['--color-on-danger', '--color-danger-fill', 4.5],
  ['--color-toast-text', '--color-toast-bg', 4.5],
  ['--color-toast-action', '--color-toast-bg', 4.5],
  ['--color-control', '--color-bg', 3],
  ['--color-focus', '--color-page', 3],
];

const sets = readTokenSets();
const themes: [string, Map<string, string>][] = [
  ['light', sets.light],
  ['dark', new Map([...sets.light, ...sets.darkAttribute])],
];

describe('colour contrast (WCAG 2.1)', () => {
  describe.each(themes)('%s theme', (_theme, tokens) => {
    it.each(TEXT_PAIRS)('%s on %s is at least %s : 1', (foreground, background, minimum) => {
      const foregroundHex = tokens.get(foreground);
      const backgroundHex = tokens.get(background);

      expect(foregroundHex).toMatch(/^#[0-9a-f]{6}$/);
      expect(backgroundHex).toMatch(/^#[0-9a-f]{6}$/);
      expect(contrast(foregroundHex ?? '', backgroundHex ?? '')).toBeGreaterThanOrEqual(minimum);
    });
  });
});
