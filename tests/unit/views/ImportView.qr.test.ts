import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import type { Router } from 'vue-router';

import { copy } from '@/domain/copy';
import { createScanner, hasCamera, scanImage } from '@/import/qrScanner';
import type { LiveScanner } from '@/import/qrScanner';
import { checkForUpdate } from '@/pwa';
import { MAX_CODE_LENGTH } from '@/sharing/decode';
import { useImportSessionStore } from '@/stores/importSession';
import ImportView from '@/views/ImportView.vue';
import { codeFromJson, listCode, listEnvelope } from '../../fixtures/share-codes';
import { mockViewport } from '../components/mockMatchMedia';

vi.mock('@/pwa', () => ({ checkForUpdate: vi.fn(() => Promise.resolve()) }));
vi.mock('@/import/qrScanner', () => ({
  hasCamera: vi.fn(),
  scanImage: vi.fn(),
  createScanner: vi.fn(),
}));

const stub = { render: () => null };

let wrapper: ReturnType<typeof mount> | undefined;
let router: Router;
let onDecode: (text: string) => void = () => undefined;
let live: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> };

async function mountView(): Promise<void> {
  mockViewport(360, { isStandalone: false });
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/import', component: stub },
      { path: '/other', component: stub },
    ],
  });
  await router.push('/import');
  const pinia = createPinia();
  setActivePinia(pinia);
  wrapper = mount(ImportView, { global: { plugins: [pinia, router] }, attachTo: document.body });
  await flushPromises();
}

const buttonNamed = (name: string): HTMLButtonElement | undefined =>
  Array.from(document.body.querySelectorAll('button')).find(
    (button) => button.textContent.trim() === name,
  );

async function click(name: string): Promise<void> {
  const button = buttonNamed(name);
  if (button === undefined) {
    throw new Error(`No button named ${name}`);
  }
  button.click();
  await flushPromises();
}

async function pickImage(name = 'qr.png'): Promise<void> {
  const input = document.body.querySelector('input[accept="image/*"]');
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('No image input');
  }
  Object.defineProperty(input, 'files', {
    value: [new File(['x'], name, { type: 'image/png' })],
    configurable: true,
  });
  input.dispatchEvent(new Event('change'));
  await flushPromises();
}

const alertText = (): string | undefined =>
  document.body.querySelector('[role="alert"]')?.textContent.trim();
const dialog = (): Element | null => document.body.querySelector('[role="dialog"]');

function hideDocument(): void {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  const target = document.createElement('div');
  target.id = 'app-bar-title';
  document.body.append(target);
  vi.mocked(hasCamera).mockResolvedValue(true);
  vi.mocked(checkForUpdate).mockClear();
  live = { start: vi.fn(() => Promise.resolve()), stop: vi.fn() };
  vi.mocked(createScanner).mockImplementation((_video, callback) => {
    onDecode = callback;
    return Promise.resolve(live as LiveScanner);
  });
  vi.mocked(scanImage).mockReset();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = '';
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('ImportView QR text', () => {
  it('decodes a valid code inside 100,000 characters', async () => {
    await mountView();
    vi.mocked(scanImage).mockResolvedValue(
      `${' '.repeat(MAX_CODE_LENGTH - listCode.length)}${listCode}`,
    );

    await pickImage();

    expect(useImportSessionStore().envelope).toEqual(listEnvelope);
  });

  it('refuses 100,001 characters as too large', async () => {
    await mountView();
    vi.mocked(scanImage).mockResolvedValue(
      `${' '.repeat(MAX_CODE_LENGTH + 1 - listCode.length)}${listCode}`,
    );

    await pickImage();

    expect(alertText()).toBe(copy.importErrors.too_large);
    expect(useImportSessionStore().envelope).toBeNull();
  });

  it('opens the preview for a link from another origin', async () => {
    await mountView();
    vi.mocked(scanImage).mockResolvedValue(`https://elsewhere.example/import#${listCode}`);

    await pickImage();

    expect(useImportSessionStore().envelope).toEqual(listEnvelope);
  });

  it('says a QR that is not a Listo code is not one', async () => {
    await mountView();
    vi.mocked(scanImage).mockResolvedValue('hello');

    await pickImage();

    expect(alertText()).toBe("This QR code isn't a Listo code.");
  });

  it('says no QR code was found when the picture cannot be scanned', async () => {
    await mountView();
    vi.mocked(scanImage).mockRejectedValue(new Error('No QR code found'));

    await pickImage();

    expect(alertText()).toBe('No QR code found in this picture.');
  });

  it('shows unreadable for a code with a broken body', async () => {
    await mountView();
    vi.mocked(scanImage).mockResolvedValue('1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');

    await pickImage();

    expect(alertText()).toBe(copy.importErrors.unreadable);
  });

  it('asks for an update when the code is from a newer version', async () => {
    await mountView();
    vi.mocked(scanImage).mockResolvedValue(
      codeFromJson('{"v":2,"t":"list","d":{"n":"L","i":[]}}').replace('1.', '2.'),
    );

    await pickImage();

    expect(alertText()).toBe(copy.importErrors.newer_version);
    expect(checkForUpdate).toHaveBeenCalledOnce();
  });

  it('clears an earlier error when a new picture is chosen', async () => {
    await mountView();
    vi.mocked(scanImage).mockResolvedValue('hello');
    await pickImage();
    vi.mocked(scanImage).mockImplementation(() => new Promise(() => undefined));

    await click(copy.importUploadImage);
    expect(alertText()).toBeUndefined();
  });
});

describe('ImportView camera availability', () => {
  it('disables the scan button with the message linked by aria-describedby when there is no camera', async () => {
    vi.mocked(hasCamera).mockResolvedValue(false);

    await mountView();

    const button = buttonNamed(copy.importScan);
    expect(button?.disabled).toBe(true);
    const messageId = button?.getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(messageId)?.textContent.trim()).toBe(
      copy.importCameraUnavailable,
    );
    expect(alertText()).toBeUndefined();
  });

  it('keeps the button enabled while the camera check is pending', async () => {
    vi.mocked(hasCamera).mockReturnValue(new Promise(() => undefined));

    await mountView();

    expect(buttonNamed(copy.importScan)?.disabled).toBe(false);
  });

  it.each([
    ['NotAllowedError', Object.assign(new Error('denied'), { name: 'NotAllowedError' })],
    ['a plain error', new Error('boom')],
  ])('closes the panel and disables the button after %s', async (_name, error) => {
    await mountView();
    live.start.mockRejectedValue(error);

    await click(copy.importScan);

    expect(dialog()).toBeNull();
    expect(buttonNamed(copy.importScan)?.disabled).toBe(true);
    expect(document.body.textContent).toContain(copy.importCameraUnavailable);
    expect(live.stop).toHaveBeenCalledOnce();
  });

  it('enables the button again on the next visit', async () => {
    await mountView();
    live.start.mockRejectedValue(new Error('boom'));
    await click(copy.importScan);
    expect(buttonNamed(copy.importScan)?.disabled).toBe(true);

    wrapper?.unmount();
    live.start.mockResolvedValue(undefined);
    await mountView();

    expect(buttonNamed(copy.importScan)?.disabled).toBe(false);
  });
});

describe('ImportView scanning', () => {
  it('opens a named dialog, with focus on Cancel', async () => {
    await mountView();

    await click(copy.importScan);

    const panel = dialog();
    expect(panel?.getAttribute('aria-modal')).toBe('true');
    const titleId = panel?.getAttribute('aria-labelledby') ?? '';
    expect(document.getElementById(titleId)?.textContent).toBe('Scan with camera');
    expect(document.activeElement).toBe(buttonNamed(copy.cancel));
    expect(live.start).toHaveBeenCalledOnce();
  });

  it('opens the preview, vibrates once and stops the camera on a result', async () => {
    const vibrate = vi.fn();
    vi.stubGlobal('navigator', { ...navigator, vibrate });
    await mountView();
    await click(copy.importScan);

    onDecode(listCode);
    onDecode(listCode);
    await flushPromises();

    expect(useImportSessionStore().envelope).toEqual(listEnvelope);
    expect(vibrate).toHaveBeenCalledExactlyOnceWith(50);
    expect(live.stop).toHaveBeenCalledOnce();
    expect(dialog()).toBeNull();
  });

  it('reads a result without navigator.vibrate', async () => {
    vi.stubGlobal('navigator', {});
    await mountView();
    await click(copy.importScan);

    onDecode(listCode);
    await flushPromises();

    expect(useImportSessionStore().envelope).toEqual(listEnvelope);
  });

  it('shows the not-a-Listo-code error for a scanned "hello"', async () => {
    await mountView();
    await click(copy.importScan);

    onDecode('hello');
    await flushPromises();

    expect(alertText()).toBe(copy.importErrors.notListoQr);
  });

  it('stops the camera and returns focus to Scan on Cancel', async () => {
    await mountView();
    buttonNamed(copy.importScan)?.focus();
    await click(copy.importScan);

    await click(copy.cancel);

    expect(live.stop).toHaveBeenCalledOnce();
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(buttonNamed(copy.importScan));
  });

  it('stops the camera on Escape', async () => {
    await mountView();
    await click(copy.importScan);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await flushPromises();

    expect(live.stop).toHaveBeenCalledOnce();
    expect(dialog()).toBeNull();
  });

  it('stops the camera when the page is left', async () => {
    await mountView();
    await click(copy.importScan);

    await router.push('/other');
    wrapper?.unmount();
    wrapper = undefined;

    expect(live.stop).toHaveBeenCalledOnce();
  });

  it('stops the camera when the view unmounts', async () => {
    await mountView();
    await click(copy.importScan);

    wrapper?.unmount();
    wrapper = undefined;

    expect(live.stop).toHaveBeenCalledOnce();
  });

  it('stops the camera when the page becomes hidden', async () => {
    await mountView();
    await click(copy.importScan);

    hideDocument();
    await flushPromises();

    expect(live.stop).toHaveBeenCalledOnce();
    expect(dialog()).toBeNull();
  });
});
