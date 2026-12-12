import { flushPromises, mount } from '@vue/test-utils';
import { readFileSync } from 'node:fs';
import { defineComponent, h, nextTick, ref } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import QrFullScreen from '@/components/sharing/QrFullScreen.vue';
import { copy } from '@/domain/copy';

vi.mock('qrcode', () => ({
  toDataURL: vi.fn(() => Promise.resolve('data:image/png;base64,AAAA')),
}));

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

function mountOverlay(): { open: ReturnType<typeof ref<boolean>>; opener: HTMLButtonElement } {
  const open = ref(false);
  const Parent = defineComponent({
    setup: () => () => [
      h('button', { class: 'opener', onClick: () => (open.value = true) }, 'Show'),
      h(QrFullScreen, {
        open: open.value,
        text: 'link',
        'onUpdate:open': (value: boolean) => (open.value = value),
      }),
    ],
  });
  wrapper = mount(Parent, { attachTo: document.body });
  return { open, opener: wrapper.get('.opener').element as HTMLButtonElement };
}

async function openOverlay(): Promise<ReturnType<typeof mountOverlay>> {
  const mounted = mountOverlay();
  mounted.opener.focus();
  mounted.opener.click();
  await flushPromises();
  await nextTick();
  return mounted;
}

describe('QrFullScreen', () => {
  it('is a modal dialog named "QR code" with a Close button', async () => {
    await openOverlay();

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog?.getAttribute('aria-label')).toBe(copy.shareQrDialog);
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(dialog?.querySelector(`button[aria-label="${copy.close}"]`)).not.toBeNull();
  });

  it('sizes the code to the smaller viewport side minus 48 px', async () => {
    vi.stubGlobal('innerWidth', 390);
    vi.stubGlobal('innerHeight', 844);

    await openOverlay();

    const style = document.body.querySelector('.qr-code')?.getAttribute('style');
    expect(style).toContain('width: 342px');
  });

  it.each([
    ['Escape', () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))],
    ['a tap', () => document.body.querySelector<HTMLElement>('.qr-full-screen')?.click()],
    [
      'Close',
      () => document.body.querySelector<HTMLElement>(`[aria-label="${copy.close}"]`)?.click(),
    ],
  ])('closes with %s and returns focus to the opener', async (_name, close) => {
    const { open, opener } = await openOverlay();

    close();
    await flushPromises();
    await nextTick();

    expect(open.value).toBe(false);
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('stays white with black controls in both themes (the QR tokens do not change)', () => {
    const css = readFileSync('src/styles/tokens.css', 'utf8');
    const lights = css.match(/--color-qr-light: (#[0-9a-f]{6});/g) ?? [];
    const darks = css.match(/--color-qr-dark: (#[0-9a-f]{6});/g) ?? [];

    expect(new Set(lights)).toEqual(new Set(['--color-qr-light: #ffffff;']));
    expect(new Set(darks)).toEqual(new Set(['--color-qr-dark: #000000;']));
    expect(lights.length).toBeGreaterThanOrEqual(2);
  });
});
