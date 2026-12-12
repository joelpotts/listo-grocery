// @vitest-environment happy-dom
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';

import { usePickerStore } from '@/stores/picker';
import { mockViewport } from '../components/mockMatchMedia';

function createStore(widthPx: number): ReturnType<typeof usePickerStore> {
  mockViewport(widthPx);
  setActivePinia(createPinia());
  return usePickerStore();
}

describe('usePickerStore', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('starts with the sheet closed and the column open', () => {
    const picker = createStore(1280);

    expect(picker.isSheetOpen).toBe(false);
    expect(picker.isColumnOpen).toBe(true);
  });

  it('opens and closes the sheet below 1024 px', () => {
    const picker = createStore(390);

    picker.open();
    expect(picker.isSheetOpen).toBe(true);
    expect(picker.isColumnOpen).toBe(true);

    picker.close();
    expect(picker.isSheetOpen).toBe(false);
  });

  it('opens, closes and toggles the column from 1024 px', () => {
    const picker = createStore(1280);

    picker.close();
    expect(picker.isColumnOpen).toBe(false);
    expect(picker.isSheetOpen).toBe(false);

    picker.toggle();
    expect(picker.isColumnOpen).toBe(true);
    picker.toggle();
    expect(picker.isColumnOpen).toBe(false);
    picker.open();
    expect(picker.isColumnOpen).toBe(true);
  });

  it('ignores toggle below 1024 px', () => {
    const picker = createStore(390);

    picker.toggle();

    expect(picker.isSheetOpen).toBe(false);
    expect(picker.isColumnOpen).toBe(true);
  });
});
