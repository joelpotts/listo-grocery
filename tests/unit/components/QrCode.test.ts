import { flushPromises, mount } from '@vue/test-utils';
import { toDataURL } from 'qrcode';
import { afterEach, describe, expect, it, vi } from 'vitest';

import QrCode from '@/components/QrCode.vue';

vi.mock('qrcode', () => ({
  toDataURL: vi.fn(() => Promise.resolve('data:image/png;base64,AAAA')),
}));

afterEach(() => {
  vi.mocked(toDataURL).mockClear();
});

describe('QrCode', () => {
  it('renders black on white with error correction M and a 4 module margin', async () => {
    const wrapper = mount(QrCode, {
      props: { text: 'https://example.test/import#1.abc', label: 'Show' },
    });
    await flushPromises();

    expect(toDataURL).toHaveBeenCalledWith('https://example.test/import#1.abc', {
      errorCorrectionLevel: 'M',
      margin: 4,
      width: 640,
      color: { dark: '#000000', light: '#FFFFFF' },
    });
    const image = wrapper.get('img');
    expect(image.attributes('src')).toBe('data:image/png;base64,AAAA');
    expect(image.attributes('alt')).toBe('');
  });

  it('names the button with the label', () => {
    const wrapper = mount(QrCode, { props: { text: 'a', label: 'Show QR code full screen' } });

    expect(wrapper.get('button').attributes('aria-label')).toBe('Show QR code full screen');
  });

  it('is capped at 320 px without a size', () => {
    const style = mount(QrCode, { props: { text: 'a', label: 'Show' } })
      .get('button')
      .attributes('style');

    expect(style).toContain('max-width: 320px');
    expect(style).toContain('width: 100%');
  });

  it('renders the given size', () => {
    const style = mount(QrCode, { props: { text: 'a', label: 'Show', size: 200 } })
      .get('button')
      .attributes('style');

    expect(style).toContain('width: 200px');
    expect(style).toContain('height: 200px');
    expect(style).not.toContain('max-width');
  });

  it('emits expand on click', async () => {
    const wrapper = mount(QrCode, { props: { text: 'a', label: 'Show' } });

    await wrapper.get('button').trigger('click');

    expect(wrapper.emitted('expand')).toHaveLength(1);
  });

  it('renders again when the text changes', async () => {
    const wrapper = mount(QrCode, { props: { text: 'a', label: 'Show' } });
    await flushPromises();

    await wrapper.setProps({ text: 'b' });
    await flushPromises();

    expect(toDataURL).toHaveBeenCalledTimes(2);
  });
});
