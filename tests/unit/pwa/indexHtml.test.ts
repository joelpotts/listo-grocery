import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const html = readFileSync(new URL('../../../index.html', import.meta.url), 'utf8');

function countOf(pattern: RegExp): number {
  return html.match(pattern)?.length ?? 0;
}

describe('index.html head', () => {
  it('has the viewport and Apple meta tags', () => {
    expect(html).toContain(
      '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />',
    );
    expect(html).toContain('<meta name="apple-mobile-web-app-capable" content="yes" />');
    expect(html).toContain('<meta name="mobile-web-app-capable" content="yes" />');
    expect(html).toContain(
      '<meta name="apple-mobile-web-app-status-bar-style" content="default" />',
    );
    expect(html).toContain('<meta name="apple-mobile-web-app-title" content="Listo" />');
  });

  it('has a light and a dark theme-color', () => {
    expect(html).toContain(
      '<meta name="theme-color" content="#FFFFFF" media="(prefers-color-scheme: light)" />',
    );
    expect(html).toContain(
      '<meta name="theme-color" content="#181B18" media="(prefers-color-scheme: dark)" />',
    );
  });

  it('has exactly one icon link, the SVG, and the apple-touch-icon', () => {
    expect(countOf(/rel="icon"/g)).toBe(1);
    expect(html).toContain('<link rel="icon" href="/favicon.svg" type="image/svg+xml" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />');
  });

  it('keeps theme-init.js first and has no inline script', () => {
    expect(html.indexOf('<script')).toBe(html.indexOf('<script src="/theme-init.js">'));
    expect(countOf(/<script(?![^>]*\ssrc=)[^>]*>/g)).toBe(0);
  });
});
