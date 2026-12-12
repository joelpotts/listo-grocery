import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const CHECK =
  '<polyline points="153.6,256 217.6,320 358.4,179.2" fill="none" stroke="#FFFFFF" stroke-width="53.33" stroke-linecap="round" stroke-linejoin="round"/>';
const STANDARD_RECT = '<rect width="512" height="512" rx="128" fill="#12813C"/>';
const MASKABLE_RECT = '<rect width="512" height="512" fill="#12813C"/>';

function readSvg(path: string): string {
  return readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');
}

describe('icon sources', () => {
  it.each(['scripts/icon-sources/icon.svg', 'public/icons/icon.svg', 'public/favicon.svg'])(
    '%s is the standard mark',
    (path) => {
      const svg = readSvg(path);
      expect(svg).toContain('viewBox="0 0 512 512"');
      expect(svg).toContain(STANDARD_RECT);
      expect(svg).toContain(CHECK);
    },
  );

  it('the maskable source is full bleed with the same check', () => {
    const svg = readSvg('scripts/icon-sources/icon-maskable.svg');
    expect(svg).toContain('viewBox="0 0 512 512"');
    expect(svg).toContain(MASKABLE_RECT);
    expect(svg).not.toContain('rx=');
    expect(svg).toContain(CHECK);
  });
});
