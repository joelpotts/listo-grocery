import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { defineComponent, h, nextTick, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';

import ShareSheet from '@/components/sharing/ShareSheet.vue';
import { copy } from '@/domain/copy';
import * as encode from '@/sharing/encode';
import type { Envelope } from '@/sharing/envelope';
import type { ShareTarget } from '@/sharing/shareTarget';
import { useToastStore } from '@/stores/toast';
import { mockMatchMedia } from './mockMatchMedia';

vi.mock('qrcode', () => ({
  toDataURL: vi.fn(() => Promise.resolve('data:image/png;base64,AAAA')),
}));

vi.mock('@/sharing/encode', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/sharing/encode')>();
  return {
    ...actual,
    listToEnvelope: vi.fn(),
    sectionToEnvelope: vi.fn(),
    subsectionToEnvelope: vi.fn(),
    encodeEnvelope: vi.fn(),
  };
});

const listToEnvelope = encode.listToEnvelope as Mock;
const sectionToEnvelope = encode.sectionToEnvelope as Mock;
const subsectionToEnvelope = encode.subsectionToEnvelope as Mock;
const encodeEnvelope = encode.encodeEnvelope as Mock;

function listEnvelope(name: string, itemCount: number): Envelope {
  return {
    v: 1,
    t: 'list',
    d: { n: name, i: Array.from({ length: itemCount }, (_, i) => [`Item ${i}`, 1]) },
  };
}

function sectionEnvelope(name: string, direct: number, subsections: number[]): Envelope {
  const items = (count: number): [string][] =>
    Array.from({ length: count }, (_, i) => [`Item ${i}`]);
  return {
    v: 1,
    t: 'section',
    d: {
      n: name,
      i: items(direct),
      s: subsections.map((count, i) => ({ n: `Sub ${i}`, i: items(count) })),
    },
  };
}

/** Makes the stubbed encoder return a code that gives a link of exactly `length` characters. */
function linkOfLength(length: number): void {
  const prefix = encode.buildShareLink('').length;
  encodeEnvelope.mockReturnValue('x'.repeat(length - prefix));
}

const target: ShareTarget = { kind: 'list', id: 'list-1' };

interface Harness {
  opened: ReturnType<typeof ref<boolean>>;
  opener: HTMLButtonElement;
}

let wrapper: ReturnType<typeof mount> | undefined;

function mountSheet(shareTarget: ShareTarget = target, isOpenAtStart = true): Harness {
  const opened = ref(isOpenAtStart);
  const Parent = defineComponent({
    setup: () => () => [
      h('button', { class: 'opener', onClick: () => (opened.value = true) }, 'Open'),
      h(ShareSheet, {
        open: opened.value,
        target: shareTarget,
        'onUpdate:open': (value: boolean) => (opened.value = value),
      }),
    ],
  });
  wrapper = mount(Parent, { attachTo: document.body });
  return { opened, opener: wrapper.get('.opener').element as HTMLButtonElement };
}

async function settle(): Promise<void> {
  await flushPromises();
  await nextTick();
}

function button(name: string): HTMLButtonElement | null {
  return (
    Array.from(document.body.querySelectorAll('button')).find(
      (candidate) => candidate.textContent.trim() === name,
    ) ?? null
  );
}

function buttonLabels(): string[] {
  return Array.from(document.body.querySelectorAll('.app-sheet__body .app-button')).map((element) =>
    element.textContent.trim(),
  );
}

function primaryLabels(): string[] {
  return Array.from(document.body.querySelectorAll('.app-sheet__body .app-button--primary')).map(
    (element) => element.textContent.trim(),
  );
}

function bodyText(): string {
  return (
    document.body.querySelector('.app-sheet__body')?.textContent.replace(/\s+/g, ' ').trim() ?? ''
  );
}

function qrButton(): HTMLButtonElement | null {
  return document.body.querySelector<HTMLButtonElement>(
    `button[aria-label="${copy.shareQrFullScreen}"]`,
  );
}

function checkbox(): HTMLInputElement | null {
  return document.body.querySelector<HTMLInputElement>('input[type="checkbox"]');
}

beforeEach(() => {
  setActivePinia(createPinia());
  mockMatchMedia(false);
  listToEnvelope.mockReset();
  sectionToEnvelope.mockReset();
  subsectionToEnvelope.mockReset();
  encodeEnvelope.mockReset();
  linkOfLength(200);
  vi.stubGlobal('navigator', {
    share: vi.fn().mockResolvedValue(undefined),
    clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = '';
  useToastStore().dismiss();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ShareSheet loading', () => {
  it('shows only the title bar until the reads resolve, then reads twice for a list', async () => {
    let resolveAll: (value: Envelope) => void = () => undefined;
    let resolveUnticked: (value: Envelope) => void = () => undefined;
    listToEnvelope.mockImplementation(
      (_id: string, options: { onlyUnticked: boolean }) =>
        new Promise<Envelope>((resolve) => {
          if (options.onlyUnticked) {
            resolveUnticked = resolve;
          } else {
            resolveAll = resolve;
          }
        }),
    );

    mountSheet();
    await nextTick();

    expect(document.body.querySelector('.app-sheet__title')?.textContent).toBe(copy.menuShare);
    expect(document.body.querySelector('.app-sheet__body')?.children).toHaveLength(0);

    resolveAll(listEnvelope('Dinner', 3));
    resolveUnticked(listEnvelope('Dinner', 3));
    await settle();

    expect(document.body.querySelector('.app-sheet__title')?.textContent).toBe('Share Dinner');
    expect(listToEnvelope).toHaveBeenCalledTimes(2);
    expect(listToEnvelope).toHaveBeenCalledWith('list-1', { onlyUnticked: false });
    expect(listToEnvelope).toHaveBeenCalledWith('list-1', { onlyUnticked: true });
  });

  it('reads once per opening, not on every change', async () => {
    sectionToEnvelope.mockResolvedValue(sectionEnvelope('Dinner', 1, [2]));
    const { opened } = mountSheet({ kind: 'section', id: 'sec-1' });
    await settle();
    expect(sectionToEnvelope).toHaveBeenCalledTimes(1);

    opened.value = false;
    await settle();
    opened.value = true;
    await settle();

    expect(sectionToEnvelope).toHaveBeenCalledTimes(2);
  });

  it('closes when the target no longer exists', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    sectionToEnvelope.mockRejectedValue(new Error('sectionToEnvelope: not found'));

    const { opened } = mountSheet({ kind: 'section', id: 'gone' });
    await settle();

    expect(opened.value).toBe(false);
  });
});

describe('ShareSheet modes', () => {
  beforeEach(() => {
    listToEnvelope.mockResolvedValue(listEnvelope('Dinner', 6));
  });

  it.each([
    [1800, true, [copy.shareButton, copy.shareCopyLink, copy.shareSaveFile], copy.shareButton, ''],
    [
      1801,
      false,
      [copy.shareButton, copy.shareCopyLink, copy.shareSaveFile],
      copy.shareButton,
      copy.shareTooLargeForQr,
    ],
    [
      30000,
      false,
      [copy.shareButton, copy.shareCopyLink, copy.shareSaveFile],
      copy.shareButton,
      copy.shareTooLargeForQr,
    ],
    [30001, false, [copy.shareSaveFile], copy.shareSaveFile, copy.shareTooLargeForLink],
  ])(
    'a link of %i characters: QR %s, buttons %j, primary %s',
    async (length, hasQr, buttons, primary, text) => {
      linkOfLength(length);

      mountSheet();
      await settle();

      expect(qrButton() !== null).toBe(hasQr);
      expect(buttonLabels().filter((label) => label !== '')).toEqual(buttons);
      expect(primaryLabels()).toEqual([primary]);
      expect(bodyText().includes(text)).toBe(true);
      if (text === '') {
        expect(bodyText().includes('Too large')).toBe(false);
      }
    },
  );

  it('makes Copy link primary without navigator.share and hides Share…', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn() } });

    mountSheet();
    await settle();

    expect(buttonLabels()).toEqual([copy.shareCopyLink, copy.shareSaveFile]);
    expect(primaryLabels()).toEqual([copy.shareCopyLink]);
  });

  it('shows "There is nothing to share." for a section holding two empty subsections', async () => {
    sectionToEnvelope.mockResolvedValue(sectionEnvelope('Dinner', 0, [0, 0]));

    mountSheet({ kind: 'section', id: 'sec-1' });
    await settle();

    expect(bodyText()).toBe(copy.shareNothing);
    expect(document.body.querySelectorAll('.app-sheet__body button')).toHaveLength(0);
    expect(encodeEnvelope).not.toHaveBeenCalled();
  });

  it('summarises a section with subsections and items', async () => {
    sectionToEnvelope.mockResolvedValue(sectionEnvelope('Dinner', 1, [2, 2]));

    mountSheet({ kind: 'section', id: 'sec-1' });
    await settle();

    expect(bodyText().startsWith('2 subsections · 5 items')).toBe(true);
  });
});

describe('ShareSheet only unticked items', () => {
  beforeEach(() => {
    listToEnvelope.mockImplementation((_id: string, options: { onlyUnticked: boolean }) =>
      Promise.resolve(listEnvelope('Weekly', options.onlyUnticked ? 5 : 6)),
    );
    encodeEnvelope.mockImplementation(
      (envelope: Envelope) => `1.items${JSON.stringify(envelope).length}`,
    );
  });

  it('is on when the sheet opens, and switching it changes the summary and the link', async () => {
    mountSheet();
    await settle();

    expect(checkbox()?.checked).toBe(true);
    expect(bodyText().startsWith('5 items')).toBe(true);
    const linkWithUnticked = encodeEnvelope.mock.results.at(-1)?.value as string;

    checkbox()?.click();
    await settle();

    expect(checkbox()?.checked).toBe(false);
    expect(bodyText().startsWith('6 items')).toBe(true);
    const linkWithAll = encodeEnvelope.mock.results.at(-1)?.value as string;
    expect(linkWithAll).not.toBe(linkWithUnticked);
    expect(listToEnvelope).toHaveBeenCalledTimes(2);
  });

  it('is hidden when the list has no ticked items', async () => {
    listToEnvelope.mockImplementation(() => Promise.resolve(listEnvelope('Weekly', 4)));

    mountSheet();
    await settle();

    expect(checkbox()).toBeNull();
  });

  it('is hidden for sections and subsections', async () => {
    sectionToEnvelope.mockResolvedValue(sectionEnvelope('Dinner', 1, [1]));

    mountSheet({ kind: 'section', id: 'sec-1' });
    await settle();

    expect(checkbox()).toBeNull();
  });

  it('stays visible with "There is nothing to share." when everything is ticked', async () => {
    listToEnvelope.mockImplementation((_id: string, options: { onlyUnticked: boolean }) =>
      Promise.resolve(listEnvelope('Weekly', options.onlyUnticked ? 0 : 3)),
    );

    mountSheet();
    await settle();

    expect(checkbox()?.checked).toBe(true);
    expect(bodyText()).toContain(copy.shareNothing);
    expect(document.body.querySelectorAll('.app-sheet__body .app-button')).toHaveLength(0);

    checkbox()?.click();
    await settle();

    expect(bodyText()).not.toContain(copy.shareNothing);
    expect(buttonLabels()).toContain(copy.shareCopyLink);
  });
});

describe('ShareSheet actions', () => {
  beforeEach(() => {
    subsectionToEnvelope.mockResolvedValue({
      v: 1,
      t: 'subsection',
      d: { n: 'Pasta', i: [['Spaghetti'], ['Parmesan', 'grated']] },
    } satisfies Envelope);
  });

  it('shares title, text and link with the system share sheet', async () => {
    mountSheet({ kind: 'subsection', id: 'sub-1' });
    await settle();

    expect(document.body.querySelector('.app-sheet__title')?.textContent).toBe('Share Pasta');
    button(copy.shareButton)?.click();
    await settle();

    expect(navigator.share).toHaveBeenCalledWith({
      title: 'Listo: Pasta',
      text: 'Pasta, shared from Listo',
      url: encode.buildShareLink(encodeEnvelope.mock.results.at(-1)?.value as string),
    });
  });

  it('shows no toast and no error when the system share sheet is cancelled', async () => {
    vi.stubGlobal('navigator', {
      share: vi.fn().mockRejectedValue(new DOMException('closed', 'AbortError')),
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    mountSheet({ kind: 'subsection', id: 'sub-1' });
    await settle();
    button(copy.shareButton)?.click();
    await settle();

    expect(useToastStore().current).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it('copies the link and toasts "Link copied"', async () => {
    mountSheet({ kind: 'subsection', id: 'sub-1' });
    await settle();

    button(copy.shareCopyLink)?.click();
    await settle();

    const link = encode.buildShareLink(encodeEnvelope.mock.results.at(-1)?.value as string);
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(link);
    expect(useToastStore().current?.message).toBe(copy.shareLinkCopied);
  });

  it('shows no toast when copying fails on both paths', async () => {
    vi.stubGlobal('navigator', {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error()) },
    });
    document.execCommand = vi.fn(() => false);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    mountSheet({ kind: 'subsection', id: 'sub-1' });
    await settle();
    button(copy.shareCopyLink)?.click();
    await settle();

    expect(useToastStore().current).toBeNull();
  });

  it('downloads listo-pasta.json whose content parses back to the envelope', async () => {
    const created: Blob[] = [];
    const downloads: string[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      created.push(blob);
      return 'blob:test';
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push(this.download);
    });

    mountSheet({ kind: 'subsection', id: 'sub-1' });
    await settle();
    button(copy.shareSaveFile)?.click();
    await settle();

    expect(downloads).toEqual(['listo-pasta.json']);
    const text = await created[0]?.text();
    expect(JSON.parse(text ?? '')).toEqual(await subsectionToEnvelope.mock.results[0]?.value);
    expect(text).toBe(JSON.stringify(await subsectionToEnvelope.mock.results[0]?.value, null, 2));
    expect(created[0]?.type).toBe('application/json');
    expect(useToastStore().current).toBeNull();
  });

  it('shares the file with the system share sheet when files can be shared', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share, canShare: () => true });

    mountSheet({ kind: 'subsection', id: 'sub-1' });
    await settle();
    button(copy.shareSaveFile)?.click();
    await settle();

    const data = share.mock.calls[0]?.[0] as ShareData;
    expect(data.title).toBe('Listo: Pasta');
    expect(data.files?.[0]?.name).toBe('listo-pasta.json');
    expect(data.files?.[0]?.type).toBe('application/json');
  });
});

describe('ShareSheet focus and full screen QR', () => {
  beforeEach(() => {
    sectionToEnvelope.mockResolvedValue(sectionEnvelope('Dinner', 2, []));
  });

  it('returns focus to the button that opened it when it closes', async () => {
    const { opened, opener } = mountSheet({ kind: 'section', id: 'sec-1' }, false);
    opener.focus();
    opener.click();
    await settle();

    document.body.querySelector<HTMLButtonElement>(`[aria-label="${copy.close}"]`)?.click();
    await settle();

    expect(opened.value).toBe(false);
    expect(document.activeElement).toBe(opener);
  });

  it('opens the QR full screen above the sheet; Escape closes only it and focus returns to the QR button', async () => {
    const { opened } = mountSheet({ kind: 'section', id: 'sec-1' });
    await settle();
    const qr = qrButton();
    qr?.focus();
    qr?.click();
    await settle();

    const overlay = document.body.querySelector('[role="dialog"][aria-label="QR code"]');
    expect(overlay).not.toBeNull();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle();

    expect(document.body.querySelector('[role="dialog"][aria-label="QR code"]')).toBeNull();
    expect(opened.value).toBe(true);
    expect(document.body.querySelector('.app-sheet')).not.toBeNull();
    expect(document.activeElement).toBe(qr);
  });
});
