import { describe, expect, it } from 'vitest';

import { placeMenu } from '@/components/menuPlacement';

const VIEWPORT = { width: 360, height: 640 };
const MENU = { width: 200, height: 160 };
const MARGIN = 16;

describe('placeMenu', () => {
  it('opens below the button with the right edges aligned', () => {
    const position = placeMenu({ top: 100, bottom: 144, right: 344 }, MENU, VIEWPORT, MARGIN);

    expect(position).toEqual({ top: 144, left: 144 });
  });

  it('flips above the button when it does not fit below', () => {
    const position = placeMenu({ top: 560, bottom: 604, right: 344 }, MENU, VIEWPORT, MARGIN);

    expect(position.top).toBe(400);
  });

  it('keeps the gutter on the left', () => {
    const position = placeMenu({ top: 100, bottom: 144, right: 100 }, MENU, VIEWPORT, MARGIN);

    expect(position.left).toBe(MARGIN);
  });

  it('keeps the gutter on the right', () => {
    const position = placeMenu({ top: 100, bottom: 144, right: 400 }, MENU, VIEWPORT, MARGIN);

    expect(position.left).toBe(VIEWPORT.width - MENU.width - MARGIN);
  });
});
