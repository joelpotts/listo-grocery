import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const STANDARD_RECT = '<rect width="512" height="512" rx="128" fill="#12813C"/>';
const MASKABLE_RECT = '<rect width="512" height="512" fill="#12813C"/>';

function readSvg(path: string): string {
  return readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');
}

describe('icon sources', () => {
  it.each(['scripts/icon-sources/icon.svg', 'public/icons/icon.svg', 'public/favicon.svg'])(
    '%s is the standard placeholder (D17)',
    (path) => {
      const svg = readSvg(path);
      expect(svg).toContain('viewBox="0 0 512 512"');
      expect(svg).toContain(STANDARD_RECT);
      expect(svg).not.toContain('<polyline');
    },
  );

  it('the maskable source is full bleed with no mark', () => {
    const svg = readSvg('scripts/icon-sources/icon-maskable.svg');
    expect(svg).toContain('viewBox="0 0 512 512"');
    expect(svg).toContain(MASKABLE_RECT);
    expect(svg).not.toContain('rx=');
    expect(svg).not.toContain('<polyline');
  });
});
