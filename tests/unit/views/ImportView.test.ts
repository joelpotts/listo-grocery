import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import type { Pinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import type { Router } from 'vue-router';

import { resetClock } from '@/db/clock';
import { db } from '@/db/schema';
import { copy } from '@/domain/copy';
import type { ImportChoice } from '@/domain/types';
import { MAX_CODE_LENGTH, MAX_JSON_FILE_BYTES } from '@/sharing/decode';
import type { Envelope, ListEnvelope, SectionEnvelope } from '@/sharing/envelope';
import * as importer from '@/sharing/importer';
import { checkForUpdate } from '@/pwa';
import { useImportSessionStore } from '@/stores/importSession';
import { useToastStore } from '@/stores/toast';
import ImportView from '@/views/ImportView.vue';
import {
  codeFromJson,
  listCode,
  listEnvelope,
  sectionEnvelope,
  subsectionEnvelope,
} from '../../fixtures/share-codes';
import { seedLibrary, seedList } from '../helpers/builders';
import { readDataTables, resetDb } from '../helpers/db';
import { mockViewport } from '../components/mockMatchMedia';

vi.mock('@/pwa', () => ({ checkForUpdate: vi.fn(() => Promise.resolve()) }));
vi.mock('@/import/qrScanner', () => ({
  hasCamera: vi.fn(() => Promise.resolve(true)),
  scanImage: vi.fn(),
  createScanner: vi.fn(),
}));
vi.mock('@/sharing/importer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/sharing/importer')>();
  return {
    ...actual,
    findClash: vi.fn(actual.findClash),
    importList: vi.fn(actual.importList),
    importSection: vi.fn(actual.importSection),
    importSubsection: vi.fn(actual.importSubsection),
  };
});

const PHONE_WIDTH_PX = 360;
const DESKTOP_WIDTH_PX = 1280;
const stub = { render: () => null };

let wrapper: ReturnType<typeof mount> | undefined;
let router: Router;
let pinia: Pinia;
let titleTarget: HTMLElement;
let actionsTarget: HTMLElement;

async function mountView(options: { width?: number; isStandalone?: boolean } = {}): Promise<void> {
  mockViewport(options.width ?? PHONE_WIDTH_PX, { isStandalone: options.isStandalone ?? false });
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/import', component: stub },
      { path: '/lists/:id', component: stub },
      { path: '/library/:sectionId', component: stub },
    ],
  });
  await router.push('/import');
  pinia = createPinia();
  setActivePinia(pinia);
  wrapper = mount(ImportView, { global: { plugins: [pinia, router] }, attachTo: document.body });
  await flushPromises();
}

function buttonNamed(name: string): HTMLButtonElement | undefined {
  return Array.from(document.body.querySelectorAll('button')).find(
    (button) => button.textContent.trim() === name,
  );
}

const buttonsNamed = (name: string): HTMLButtonElement[] =>
  Array.from(document.body.querySelectorAll('button')).filter(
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

async function typeAndContinue(text: string): Promise<void> {
  await wrapper?.get('textarea').setValue(text);
  await click(copy.importContinue);
}

async function showPreview(
  envelope: Envelope,
  options: { fromLink?: boolean; isSettled?: boolean } = {},
): Promise<void> {
  useImportSessionStore().showPreview(envelope, listCode, { fromLink: options.fromLink ?? false });
  await flushPromises();
  if (options.isSettled === false || options.fromLink === true) {
    return;
  }
  // The clash lookup and the sections query take a few real ticks in fake-indexeddb.
  await vi.waitFor(() =>
    expect(document.body.querySelector('.import-choices button:disabled')).toBeNull(),
  );
}

function fileOf(size: number, text: () => Promise<string>): File {
  const file = new File(['x'], 'share.json', { type: 'application/json' });
  Object.defineProperty(file, 'size', { value: size });
  Object.defineProperty(file, 'text', { value: text });
  return file;
}

async function chooseFile(file: File): Promise<void> {
  const input = document.body.querySelector('input[accept=".json,application/json"]');
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('No file input');
  }
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change'));
  await flushPromises();
}

const text = (): string => document.body.textContent;
const toastMessage = (): string | undefined => useToastStore().current?.message;
async function expectToast(message: string): Promise<void> {
  // Saving goes through fake-indexeddb, which takes real ticks.
  await vi.waitFor(() => expect(toastMessage()).toBe(message));
}

const newerVersionJson = '{"v":2,"t":"list","d":{"n":"Later","i":[]}}';

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

beforeEach(async () => {
  await resetDb();
  titleTarget = document.createElement('div');
  titleTarget.id = 'app-bar-title';
  actionsTarget = document.createElement('div');
  actionsTarget.id = 'app-bar-actions';
  document.body.append(titleTarget, actionsTarget);
  vi.mocked(checkForUpdate).mockClear();
  window.location.hash = '';
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  titleTarget.remove();
  actionsTarget.remove();
  resetClock();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.mocked(importer.findClash).mockClear();
});

describe('ImportView paste', () => {
  it('disables Continue for empty and whitespace-only text', async () => {
    await mountView();

    expect(buttonNamed(copy.importContinue)?.disabled).toBe(true);
    await wrapper?.get('textarea').setValue('   \n ');
    expect(buttonNamed(copy.importContinue)?.disabled).toBe(true);
    await wrapper?.get('textarea').setValue('x');
    expect(buttonNamed(copy.importContinue)?.disabled).toBe(false);
  });

  it('accepts a message that contains a link', async () => {
    await mountView();

    await typeAndContinue(`Here is my list! https://listo.example/import#${listCode} enjoy`);

    expect(useImportSessionStore().envelope).toEqual(listEnvelope);
    expect(text()).toContain('Shopping 9 Dec');
  });

  it('shows the Paste button only where the clipboard can be read, and pastes into the field', async () => {
    vi.stubGlobal('navigator', { clipboard: { readText: () => Promise.resolve('pasted text') } });
    await mountView();

    await click(copy.importPaste);

    expect(wrapper?.get('textarea').element.value).toBe('pasted text');
  });

  it('hides Paste when the clipboard cannot be read', async () => {
    vi.stubGlobal('navigator', {});
    await mountView();

    expect(buttonNamed(copy.importPaste)).toBeUndefined();
  });
});

describe('ImportView errors', () => {
  it.each([
    ['text without a code', 'hello there', copy.importUnreadable],
    ['a code that does not decode', `1.${'x'.repeat(30)}`, copy.importUnreadable],
    ['a newer version', codeFromJson(newerVersionJson), copy.importNewerVersion],
    ['a code over the limit', `1.${'a'.repeat(MAX_CODE_LENGTH + 1)}`, copy.importTooLarge],
  ])('shows the exact text under Paste code for %s', async (_name, pasted, message) => {
    await mountView();

    await typeAndContinue(pasted);

    const field = wrapper?.get('textarea');
    expect(field?.attributes('aria-invalid')).toBe('true');
    expect(wrapper?.find('[role="alert"]').exists()).toBe(false);
    expect(text()).toContain(message);
  });

  it('shows file errors as an alert under the buttons', async () => {
    await mountView();

    await chooseFile(fileOf(10, () => Promise.resolve('not json')));

    expect(wrapper?.get('[role="alert"]').text()).toBe(copy.importUnreadable);
    expect(wrapper?.get('textarea').attributes('aria-invalid')).toBeUndefined();
  });

  it('clears a paste error when the user types or presses Paste', async () => {
    vi.stubGlobal('navigator', { clipboard: { readText: () => Promise.resolve('') } });
    await mountView();
    await typeAndContinue('hello there');
    await wrapper?.get('textarea').setValue('hello there!');
    expect(text()).not.toContain(copy.importUnreadable);

    await click(copy.importContinue);
    expect(text()).toContain(copy.importUnreadable);
    await click(copy.importPaste);

    expect(text()).not.toContain(copy.importUnreadable);
  });

  it('clears an alert error when Choose a file is pressed', async () => {
    await mountView();
    await chooseFile(fileOf(10, () => Promise.resolve('not json')));
    expect(wrapper?.find('[role="alert"]').exists()).toBe(true);

    await click(copy.importChooseFile);

    expect(wrapper?.find('[role="alert"]').exists()).toBe(false);
  });

  it('clears a paste error when Choose a file is pressed', async () => {
    await mountView();
    await typeAndContinue('hello there');

    await click(copy.importChooseFile);

    expect(text()).not.toContain(copy.importUnreadable);
  });

  it('calls checkForUpdate once for a newer version from paste, a link and a file', async () => {
    await mountView();
    await typeAndContinue(codeFromJson(newerVersionJson));
    expect(checkForUpdate).toHaveBeenCalledTimes(1);

    window.location.hash = `#${codeFromJson(newerVersionJson)}`;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flushPromises();
    expect(checkForUpdate).toHaveBeenCalledTimes(2);
    expect(wrapper?.get('[role="alert"]').text()).toBe(copy.importNewerVersion);

    await chooseFile(fileOf(10, () => Promise.resolve(newerVersionJson)));
    expect(checkForUpdate).toHaveBeenCalledTimes(3);
  });

  it('gives the unreadable text when reading the file fails', async () => {
    await mountView();

    await chooseFile(fileOf(10, () => Promise.reject(new Error('disk'))));

    expect(wrapper?.get('[role="alert"]').text()).toBe(copy.importUnreadable);
  });

  it('reads a 10 MB file but refuses one byte more without reading it', async () => {
    await mountView();
    const read = vi.fn(() => Promise.resolve('not json'));

    await chooseFile(fileOf(MAX_JSON_FILE_BYTES, read));
    expect(read).toHaveBeenCalledTimes(1);

    const readTooLarge = vi.fn(() => Promise.resolve('not json'));
    await chooseFile(fileOf(MAX_JSON_FILE_BYTES + 1, readTooLarge));
    expect(readTooLarge).not.toHaveBeenCalled();
    expect(wrapper?.get('[role="alert"]').text()).toBe(copy.importTooLarge);
  });

  it('opens a share file as a preview', async () => {
    await mountView();

    await chooseFile(fileOf(10, () => Promise.resolve(JSON.stringify(listEnvelope))));

    expect(useImportSessionStore().envelope).toEqual(listEnvelope);
  });
});

describe('ImportView Choose a file', () => {
  it('has exactly one button in the body at 360 px', async () => {
    await mountView({ width: PHONE_WIDTH_PX });

    const buttons = buttonsNamed(copy.importChooseFile);

    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.closest('.page-header__actions')).toBeNull();
  });

  it('has exactly one button in the header at 1280 px', async () => {
    await mountView({ width: DESKTOP_WIDTH_PX });

    const buttons = buttonsNamed(copy.importChooseFile);

    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.closest('.page-header__actions')).not.toBeNull();
  });
});

describe('ImportView opening a link', () => {
  it('shows the preview, clears the hash and keeps the history state', async () => {
    window.location.hash = `#${listCode}`;
    const replaceState = vi.spyOn(window.history, 'replaceState');

    await mountView();

    expect(useImportSessionStore().envelope).toEqual(listEnvelope);
    expect(useImportSessionStore().fromLink).toBe(true);
    expect(replaceState).toHaveBeenCalledWith(window.history.state, '', '/import');
    expect(window.location.hash).toBe('');
  });

  it('shows the error in the alert slot for a bad link', async () => {
    window.location.hash = '#1.garbagegarbagegarbage';

    await mountView();

    expect(wrapper?.get('[role="alert"]').text()).toBe(copy.importUnreadable);
  });

  it('ignores a hash without a code', async () => {
    window.location.hash = '#top';

    await mountView();

    expect(window.location.hash).toBe('#top');
    expect(useImportSessionStore().envelope).toBeNull();
  });

  it('replaces the preview when a second link is opened', async () => {
    window.location.hash = `#${listCode}`;
    await mountView();

    window.location.hash = `#${codeFromJson(JSON.stringify(sectionEnvelope))}`;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flushPromises();

    expect(useImportSessionStore().envelope).toEqual(sectionEnvelope);
  });
});

describe('ImportView previews', () => {
  it('shows a list with quantity, note and source line', async () => {
    await mountView();
    const list: ListEnvelope = {
      v: 1,
      t: 'list',
      d: {
        n: 'Shopping 9 Dec',
        i: [
          ['Milk', 2, 'Semi-skimmed'],
          [
            'Parmesan',
            1,
            '',
            [
              ['Dinner', 'Risotto'],
              ['Dinner', 'Pasta'],
            ],
          ],
        ],
      },
    };

    await showPreview(list);

    const body = text();
    expect(body).toContain('List');
    expect(body).toContain('2 items');
    expect(body).toContain('×2');
    expect(body).toContain('Semi-skimmed');
    expect(body).toContain('Risotto, Pasta');
  });

  it('shows a section with its subsections and counts', async () => {
    await mountView();

    await showPreview(sectionEnvelope);

    expect(text()).toContain('Section');
    expect(text()).toContain('2 subsections · 5 items');
    expect(text()).toContain('Spaghetti');
    expect(buttonNamed(copy.importAddToLibrary)).toBeDefined();
  });

  it('collapses subsections to one line when a clash is shown', async () => {
    await mountView();
    await seedLibrary({ Dinner: ['Rice'] });

    await showPreview(sectionEnvelope);

    expect(text()).toContain('Risotto · 3 items');
    expect(text()).not.toContain('Spaghetti');
  });

  it('shows one-line counts for empty and single-item subsections', async () => {
    await mountView();
    await seedLibrary({ Dinner: ['Rice'] });
    const section: SectionEnvelope = {
      v: 1,
      t: 'section',
      d: {
        n: 'Dinner',
        i: [],
        s: [
          { n: 'Risotto', i: [['Rice']] },
          { n: 'Pasta', i: [] },
        ],
      },
    };

    await showPreview(section);

    expect(text()).toContain('Risotto · 1 item');
    expect(text()).toContain('Pasta · No items');
  });

  it('shows a subsection with its target select', async () => {
    await mountView();
    await seedLibrary({ Dinner: ['Rice'], Breakfast: [] });

    await showPreview(subsectionEnvelope);

    expect(text()).toContain('Subsection');
    expect(text()).toContain('3 items');
    expect(wrapper?.get('select').element.value).toBe(
      (await db.sections.orderBy('order').first())?.id,
    );
  });

  it('renders 2,000 rows for a 2,000-item list', async () => {
    await mountView();
    const items = Array.from({ length: 2000 }, (_, index): [string, number] => [
      `Item ${index}`,
      1,
    ]);

    await showPreview({ v: 1, t: 'list', d: { n: 'Big', i: items } });

    expect(document.body.querySelectorAll('.import-contents__row')).toHaveLength(2000);
  });

  it('renders markup in names as text', async () => {
    await mountView();

    await showPreview({
      v: 1,
      t: 'list',
      d: { n: '<b>Bold</b>', i: [['<i>Milk</i>', 1, '<u>note</u>']] },
    });

    expect(document.body.querySelector('b')).toBeNull();
    expect(document.body.querySelector('i')).toBeNull();
    expect(text()).toContain('<b>Bold</b>');
    expect(text()).toContain('<i>Milk</i>');
    expect(text()).toContain('<u>note</u>');
  });

  it('Back saves nothing, stays on /import and focuses the input page heading', async () => {
    await mountView();
    const before = await readDataTables();
    await showPreview(listEnvelope);

    await click(copy.back);

    expect(await readDataTables()).toEqual(before);
    expect(router.currentRoute.value.path).toBe('/import');
    expect(useImportSessionStore().envelope).toBeNull();
    expect(document.activeElement).toBe(document.querySelector('h1'));
    expect(document.querySelector('h1')?.textContent).toBe(copy.importTitle);
  });

  it('moves focus to the page title when the preview opens', async () => {
    await mountView();

    await showPreview(listEnvelope);

    expect(document.activeElement).toBe(document.querySelector('h1'));
  });
});

describe('ImportView choices', () => {
  it('disables the choices while findClash is pending and enables them after', async () => {
    await mountView();
    await seedLibrary({ Dinner: ['Rice'] });
    const pending = deferred<importer.ImportClash | null>();
    vi.mocked(importer.findClash).mockReturnValueOnce(pending.promise);

    await showPreview(sectionEnvelope, { isSettled: false });

    expect(buttonNamed(copy.importAddToLibrary)?.disabled).toBe(true);
    pending.resolve({ id: 'x', name: 'Dinner' });
    await vi.waitFor(() => expect(buttonNamed(copy.importMerge)?.disabled).toBe(false));
  });

  it('starts one import for a double tap', async () => {
    await mountView();
    const saving = deferred<importer.SectionImportResult>();
    vi.mocked(importer.importSection).mockReturnValueOnce(saving.promise);
    await showPreview(sectionEnvelope);

    const button = buttonNamed(copy.importAddToLibrary);
    button?.click();
    button?.click();
    await flushPromises();

    expect(importer.importSection).toHaveBeenCalledTimes(1);
    expect(buttonNamed(copy.importAddToLibrary)?.disabled).toBe(true);
    expect(buttonNamed(copy.back)).toBeDefined();
    saving.resolve({ sectionId: 's', name: 'Dinner' });
    await flushPromises();
  });

  it('enables the choices again and shows a toast after a failed import', async () => {
    await mountView();
    vi.mocked(importer.importSection).mockRejectedValueOnce(new Error('transaction failed'));
    await showPreview(sectionEnvelope);

    await click(copy.importAddToLibrary);

    await expectToast(copy.importFailed);
    expect(copy.importFailed).toBe('Nothing was imported. Try again.');
    expect(buttonNamed(copy.importAddToLibrary)?.disabled).toBe(false);
    expect(router.currentRoute.value.path).toBe('/import');
  });

  it.each([
    ['list', listEnvelope, copy.importSaveAsNewList],
    ['section', sectionEnvelope, copy.importAddToLibrary],
  ] as const)('saves a %s as new and goes to it', async (_kind, envelope, label) => {
    await mountView();
    await showPreview(envelope);

    await click(label);

    await vi.waitFor(() => expect(router.currentRoute.value.path).toMatch(/^\/(lists|library)\//));
    await expectToast(
      envelope.t === 'list' ? 'Saved Shopping 9 Dec' : 'Added Dinner to the library',
    );
  });

  it('resets the session when the view is left', async () => {
    await mountView();
    await showPreview(listEnvelope);

    wrapper?.unmount();
    wrapper = undefined;

    expect(useImportSessionStore().envelope).toBeNull();
  });

  it('navigates before the toast', async () => {
    await mountView();
    const toasts = useToastStore();
    const paths: string[] = [];
    vi.spyOn(toasts, 'show').mockImplementation(() => {
      paths.push(router.currentRoute.value.path);
      return 1;
    });
    await showPreview(sectionEnvelope);

    await click(copy.importAddToLibrary);

    await vi.waitFor(() => expect(paths).toHaveLength(1));
    expect(paths[0]).toMatch(/^\/library\//);
  });

  async function openClash(choice: ImportChoice): Promise<void> {
    await seedLibrary({ dinner: ['Rice'] });
    await mountView();
    await showPreview(sectionEnvelope);
    await click(
      {
        merge: copy.importMerge,
        replace: copy.importReplace,
        keepBoth: copy.importKeepBoth,
        new: '',
      }[choice],
    );
  }

  it('shows the clash line and the three explained choices with the stored name', async () => {
    await seedLibrary({ dinner: ['Rice'] });
    await mountView();

    await showPreview(sectionEnvelope);

    expect(text()).toContain('You already have a section called dinner.');
    expect(text()).toContain('Add the new items to your dinner and keep everything already there.');
    expect(text()).toContain('Swap your dinner for this one.');
    expect(text()).toContain('Add this one as a new section, "Dinner (2)".');
  });

  it('Merge calls importSection with merge and says Merged into <stored name>', async () => {
    await openClash('merge');

    expect(importer.importSection).toHaveBeenCalledWith(sectionEnvelope, 'merge');
    await expectToast('Merged into dinner');
  });

  it('Keep both calls the importer with keepBoth and says Added Dinner (2)', async () => {
    await openClash('keepBoth');

    expect(importer.importSection).toHaveBeenCalledWith(sectionEnvelope, 'keepBoth');
    await expectToast('Added Dinner (2) to the library');
  });

  it('Replace calls the importer with replace, offers Undo and Undo restores the old entry', async () => {
    await seedLibrary({ Dinner: ['Rice'] });
    await mountView();
    const before = await readDataTables();
    await showPreview(sectionEnvelope);

    await click(copy.importReplace);

    expect(importer.importSection).toHaveBeenCalledWith(sectionEnvelope, 'replace');
    await expectToast('Replaced Dinner');
    const action = useToastStore().current?.action;
    expect(action?.label).toBe(copy.undo);
    expect(await readDataTables()).not.toEqual(before);

    await action?.run();

    expect(await readDataTables()).toEqual(before);
  });

  it('shows the new toast without Undo when a Replace result has no snapshot', async () => {
    await mountView();
    await seedLibrary({ Dinner: ['Rice'] });
    vi.mocked(importer.importSection).mockResolvedValueOnce({ sectionId: 'new', name: 'Dinner' });
    await showPreview(sectionEnvelope);

    await click(copy.importReplace);

    await expectToast('Added Dinner to the library');
    expect(useToastStore().current?.action).toBeUndefined();
  });

  it.each([
    ['a different name', 'Dinner'],
    ['the exact stored name', 'Dinner'],
  ])('shows the new toast when a Merge result id differs from the clash (%s)', async () => {
    await mountView();
    await seedLibrary({ Dinner: ['Rice'] });
    vi.mocked(importer.importSection).mockResolvedValueOnce({
      sectionId: 'another-id',
      name: 'Dinner',
    });
    await showPreview(sectionEnvelope);

    await click(copy.importMerge);

    await expectToast('Added Dinner to the library');
  });

  it('merges a list and a clash for lists names the active list', async () => {
    await seedList('Shopping 9 Dec', [{ name: 'Eggs' }]);
    await seedList('Shopping 9 Dec (2)', [{ name: 'Bread' }], { status: 'archived' });
    await mountView();

    await showPreview(listEnvelope);

    expect(text()).toContain('You already have a list called Shopping 9 Dec.');
    expect(text()).toContain('Add this one as a new list, "Shopping 9 Dec (2)".');
    await click(copy.importKeepBoth);
    await expectToast('Saved Shopping 9 Dec (2)');
  });
});

describe('ImportView subsection target', () => {
  it('imports into the chosen section and names the section in the toast', async () => {
    await seedLibrary({ Dinner: ['Rice'], Breakfast: [] });
    await mountView();
    const breakfast = (await db.sections.toArray()).find((section) => section.name === 'Breakfast');
    await showPreview(subsectionEnvelope);

    await wrapper?.get('select').setValue(breakfast?.id);
    await flushPromises();
    await click(copy.importAdd);

    expect(importer.importSubsection).toHaveBeenCalledWith(
      subsectionEnvelope,
      { sectionId: breakfast?.id },
      'new',
    );
    await expectToast('Added Risotto to Breakfast');
  });

  it('re-runs findClash for the target and shows the subsection clash line', async () => {
    await seedLibrary({ Dinner: { Risotto: ['Rice'] }, Breakfast: [] });
    await mountView();

    await showPreview(subsectionEnvelope);

    expect(text()).toContain('You already have a subsection called Risotto in Dinner.');
    expect(text()).toContain('Add this one as a new subsection, "Risotto (2)".');
    const breakfast = (await db.sections.toArray()).find((section) => section.name === 'Breakfast');
    await wrapper?.get('select').setValue(breakfast?.id);
    await flushPromises();
    expect(text()).not.toContain('You already have a subsection');
    expect(buttonNamed(copy.importAdd)).toBeDefined();
  });

  it('defaults to New section with the Name prefilled when the library has no sections', async () => {
    await mountView();

    await showPreview(subsectionEnvelope);

    expect(wrapper?.get('select').element.value).toBe('new-section');
    expect(wrapper?.get<HTMLInputElement>('input[type="text"]').element.value).toBe('Risotto');
  });

  it('creates the section only when the import runs, with the typed name', async () => {
    await mountView();
    await showPreview(subsectionEnvelope);

    await wrapper?.get('input[type="text"]').setValue('Sunday lunch');
    expect(await db.sections.count()).toBe(0);
    await click(copy.importAdd);

    expect(importer.importSubsection).toHaveBeenCalledWith(
      subsectionEnvelope,
      { newSectionName: 'Sunday lunch' },
      'new',
    );
    expect(await db.sections.count()).toBe(1);
    await expectToast('Added Risotto to Sunday lunch');
  });

  it('shows Enter a name. for an empty name and does not import', async () => {
    await mountView();
    await showPreview(subsectionEnvelope);
    await wrapper?.get('input[type="text"]').setValue('  ');

    await click(copy.importAdd);

    expect(text()).toContain('Enter a name.');
    expect(importer.importSubsection).not.toHaveBeenCalled();
  });

  it('shows the duplicate error for a section name already taken', async () => {
    await seedLibrary({ Dinner: ['Rice'] });
    await mountView();
    await showPreview(subsectionEnvelope);
    await wrapper?.get('select').setValue('new-section');
    await wrapper?.get('input[type="text"]').setValue('dinner');

    await click(copy.importAdd);

    expect(text()).toContain('There is already a section called Dinner.');
    expect(importer.importSubsection).not.toHaveBeenCalled();
  });

  it('creates no section when Back is pressed', async () => {
    await mountView();
    await showPreview(subsectionEnvelope);

    await click(copy.back);

    expect(await db.sections.count()).toBe(0);
  });
});

describe('ImportView iOS caveat', () => {
  it('replaces the choices with the hint, Import here and Copy code for a link outside the app', async () => {
    await mountView({ isStandalone: false });

    await showPreview(sectionEnvelope, { fromLink: true });

    expect(text()).toContain(copy.importHereHint);
    expect(buttonNamed(copy.importAddToLibrary)).toBeUndefined();
    await click(copy.importHere);
    expect(buttonNamed(copy.importAddToLibrary)).toBeDefined();
    expect(text()).not.toContain(copy.importHereHint);
  });

  it('does not show for pasted codes or when installed', async () => {
    await mountView({ isStandalone: true });

    await showPreview(sectionEnvelope, { fromLink: true });
    expect(text()).not.toContain(copy.importHereHint);

    await click(copy.back);
    await showPreview(sectionEnvelope, { fromLink: false });
    expect(text()).not.toContain(copy.importHereHint);
  });

  it('copies the full link and says Code copied', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    await mountView({ isStandalone: false });
    useImportSessionStore().showPreview(sectionEnvelope, listCode, { fromLink: true });
    await flushPromises();

    await click(copy.importCopyCode);

    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/import#${listCode}`);
    await expectToast('Code copied');
  });
});
