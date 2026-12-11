import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AppSheet from '@/components/AppSheet.vue';
import TextField from '@/components/TextField.vue';
import { mockMatchMedia } from './mockMatchMedia';

/** A page with an opener button and a sheet holding two fields, `footer-start` and `footer`. */
const Harness = defineComponent({
  props: { fullScreen: Boolean },
  setup(props, { expose }) {
    const open = ref(false);
    const closed = ref(0);
    expose({ open, closed });
    return () => [
      h('button', { onClick: () => (open.value = true) }, 'Open sheet'),
      h(
        AppSheet,
        {
          open: open.value,
          title: 'New section',
          fullScreen: props.fullScreen,
          'onUpdate:open': (value: boolean) => (open.value = value),
          onClose: () => (closed.value += 1),
        },
        {
          default: () => [h(TextField, { modelValue: '', label: 'Name', maxlength: 80 })],
          'footer-start': () => h('button', 'Delete'),
          footer: () => h('button', 'Save'),
        },
      ),
    ];
  },
});

function mountHarness(props: { fullScreen?: boolean } = {}): ReturnType<typeof mount> {
  return mount(Harness, { props, attachTo: document.body });
}

async function openSheet(wrapper: ReturnType<typeof mount>): Promise<HTMLElement> {
  const opener = wrapper.get('button');
  opener.element.focus();
  await opener.trigger('click');
  await nextTick();
  await nextTick();
  return opener.element;
}

function pressKey(key: string, options: KeyboardEventInit = {}): void {
  document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...options }));
}

function buttonNamed(name: string): HTMLElement | undefined {
  return Array.from(document.body.querySelectorAll('button')).find(
    (button) => button.textContent?.trim() === name || button.getAttribute('aria-label') === name,
  );
}

beforeEach(() => {
  mockMatchMedia(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
  document.body.style.overflow = '';
});

describe('AppSheet', () => {
  it('is a labelled modal dialog rendered in body', async () => {
    const wrapper = mountHarness();
    await openSheet(wrapper);

    const dialog = document.body.querySelector('[role="dialog"]');

    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(
      document.getElementById(dialog?.getAttribute('aria-labelledby') ?? '')?.textContent,
    ).toContain('New section');
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('renders nothing while closed', () => {
    const wrapper = mountHarness();

    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    wrapper.unmount();
  });

  it('moves focus inside when it opens', async () => {
    const wrapper = mountHarness();
    await openSheet(wrapper);

    const dialog = document.body.querySelector('[role="dialog"]');

    expect(dialog?.contains(document.activeElement)).toBe(true);
    wrapper.unmount();
  });

  it('wraps Tab from the last focusable element to the first', async () => {
    const wrapper = mountHarness();
    await openSheet(wrapper);
    const first = buttonNamed('Close');
    const last = buttonNamed('Save');
    last?.focus();

    pressKey('Tab');

    expect(document.activeElement).toBe(first);
    wrapper.unmount();
  });

  it('wraps Shift+Tab from the first focusable element to the last', async () => {
    const wrapper = mountHarness();
    await openSheet(wrapper);
    buttonNamed('Close')?.focus();

    pressKey('Tab', { shiftKey: true });

    expect(document.activeElement).toBe(buttonNamed('Save'));
    wrapper.unmount();
  });

  it('closes on Escape and returns focus to the opener', async () => {
    const wrapper = mountHarness();
    const opener = await openSheet(wrapper);

    pressKey('Escape');
    await nextTick();
    await nextTick();

    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect((wrapper.vm as unknown as { closed: number }).closed).toBe(1);
    expect(document.activeElement).toBe(opener);
    wrapper.unmount();
  });

  it('closes on backdrop click and returns focus to the opener', async () => {
    const wrapper = mountHarness();
    const opener = await openSheet(wrapper);

    document.body.querySelector<HTMLElement>('.app-sheet__scrim')?.click();
    await nextTick();
    await nextTick();

    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect((wrapper.vm as unknown as { closed: number }).closed).toBe(1);
    expect(document.activeElement).toBe(opener);
    wrapper.unmount();
  });

  it('closes with the × button, named Close', async () => {
    const wrapper = mountHarness();
    await openSheet(wrapper);

    buttonNamed('Close')?.click();
    await nextTick();

    expect((wrapper.vm as unknown as { closed: number }).closed).toBe(1);
    wrapper.unmount();
  });

  it('shows no Cancel below 1024 px', async () => {
    const wrapper = mountHarness();
    await openSheet(wrapper);

    expect(buttonNamed('Cancel')).toBeUndefined();
    wrapper.unmount();
  });

  it('shows Cancel between footer-start and footer from 1024 px', async () => {
    vi.unstubAllGlobals();
    mockMatchMedia(true);
    const wrapper = mountHarness();
    await openSheet(wrapper);

    const labels = Array.from(document.body.querySelectorAll('.app-sheet__footer button')).map(
      (button) => button.textContent?.trim(),
    );

    expect(labels).toEqual(['Delete', 'Cancel', 'Save']);
    wrapper.unmount();
  });

  it('shows Done instead of × for a full-screen sheet below 1024 px', async () => {
    const wrapper = mountHarness({ fullScreen: true });
    await openSheet(wrapper);

    expect(buttonNamed('Done')).toBeDefined();
    expect(buttonNamed('Close')).toBeUndefined();
    wrapper.unmount();
  });

  it('puts the sheet above the keyboard using the visual viewport', async () => {
    vi.stubGlobal('innerHeight', 800);
    vi.stubGlobal('visualViewport', {
      height: 400,
      offsetTop: 0,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    const wrapper = mountHarness();
    await openSheet(wrapper);

    expect(document.body.querySelector<HTMLElement>('.app-sheet__panel')?.style.bottom).toBe(
      '400px',
    );
    wrapper.unmount();
  });
});
