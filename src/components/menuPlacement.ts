export interface MenuSize {
  width: number;
  height: number;
}

export interface Viewport {
  width: number;
  height: number;
}

export interface MenuPosition {
  top: number;
  left: number;
}

/** Plain rectangle (a `DOMRect` has these fields), so tests don't need a DOM. */
export interface TriggerRect {
  top: number;
  bottom: number;
  right: number;
}

/**
 * Places a popover below its trigger with the right edges aligned (PLAN §8.3, D12).
 * It flips above the trigger when it doesn't fit below, and stays `margin` away from the viewport's sides.
 */
export function placeMenu(
  trigger: TriggerRect,
  menu: MenuSize,
  viewport: Viewport,
  margin: number,
): MenuPosition {
  const fitsBelow = trigger.bottom + menu.height <= viewport.height;
  const top = fitsBelow ? trigger.bottom : Math.max(0, trigger.top - menu.height);
  const maxLeft = Math.max(margin, viewport.width - menu.width - margin);
  const left = Math.min(Math.max(margin, trigger.right - menu.width), maxLeft);

  return { top, left };
}
