import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/App.vue';
import { copy } from '@/domain/copy';
import { routes } from '@/router';
import { seedLibrary, seedList } from '../helpers/builders';
import { resetDb } from '../helpers/db';
import { mockViewport } from '../components/mockMatchMedia';

vi.mock('qrcode', () => ({
  toDataURL: vi.fn(() => Promise.resolve('data:image/png;base64,AAAA')),
}));

const PHONE_PX = 390;
const WIDE_PX = 1280;

let wrapper: VueWrapper | undefined;

async function mountApp(path: string, widthPx = PHONE_PX): Promise<void> {
  mockViewport(widthPx);
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push(path);
  wrapper = mount(App, { global: { plugins: [createPinia(), router] }, attachTo: document.body });
  await flushPromises();
}

function trigger(name: string): HTMLButtonElement {
  const button = document.body.querySelector<HTMLButtonElement>(
    `button[aria-label="${copy.moreActionsFor(name)}"]`,
  );
  if (button === null) {
    throw new Error(`no menu button for ${name}`);
  }
  return button;
}

async function openMenu(name: string): Promise<string[]> {
  await vi.waitFor(() => expect(trigger(name)).toBeDefined());
  trigger(name).click();
  await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());
  return Array.from(document.querySelectorAll('[role="menuitem"]')).map((item) =>
    item.textContent.trim(),
  );
}

async function chooseShare(): Promise<void> {
  Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'))
    .find((item) => item.textContent.trim() === copy.menuShare)
    ?.click();
  await flushPromises();
}

function sheetTitle(): string | undefined {
  return document.body.querySelector('.app-sheet__title')?.textContent;
}

async function expectSheet(title: string): Promise<void> {
  await vi.waitFor(() => expect(sheetTitle()).toBe(title));
}

async function closeSheetAndExpectFocus(name: string): Promise<void> {
  document.body
    .querySelector<HTMLButtonElement>(`.app-sheet [aria-label="${copy.close}"]`)
    ?.click();
  await flushPromises();
  await vi.waitFor(() => expect(document.activeElement).toBe(trigger(name)));
}

beforeEach(async () => {
  await resetDb();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = '';
});

describe('Share in the Lists menu', () => {
  it.each([
    ['row', PHONE_PX],
    ['card', WIDE_PX],
  ])('is first in the %s menu and opens the sheet', async (_kind, widthPx) => {
    const { list } = await seedList('Weekly', [{ name: 'Rice' }]);
    await seedList('Other', []);
    await mountApp('/', widthPx);

    const labels = await openMenu('Weekly');

    expect(labels).toEqual([
      copy.menuShare,
      copy.menuDuplicate,
      copy.menuArchive,
      copy.moveUp,
      copy.moveDown,
      copy.delete,
    ]);
    await chooseShare();
    await expectSheet('Share Weekly');
    expect(list.name).toBe('Weekly');
    await closeSheetAndExpectFocus('Weekly');
  });
});

describe('Share in the list build menu', () => {
  it('sits after Duplicate and opens the sheet for the list', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Rice' }]);
    await mountApp(`/lists/${list.id}`);

    const labels = await openMenu('Weekly');

    expect(labels).toEqual([
      copy.menuRename,
      copy.menuDuplicate,
      copy.menuShare,
      copy.menuArchive,
      copy.delete,
    ]);
    await chooseShare();
    await expectSheet('Share Weekly');
    await closeSheetAndExpectFocus('Weekly');
  });

  it('has no header Share button below 1024 px', async () => {
    const { list } = await seedList('Weekly', []);
    await mountApp(`/lists/${list.id}`);

    const names = Array.from(document.querySelectorAll('button')).map((button) =>
      button.textContent.trim(),
    );
    expect(names).not.toContain(copy.menuShare);
  });

  it('has a Share button from 1024 px, between Start shopping and the menu, that opens the sheet', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Rice' }]);
    await mountApp(`/lists/${list.id}`, WIDE_PX);

    await vi.waitFor(() => expect(document.querySelector('.page-header__actions')).not.toBeNull());
    const actions = Array.from(
      document.querySelectorAll('.page-header__actions button, .page-header__actions a'),
    ).map((element) => element.getAttribute('aria-label') ?? element.textContent.trim());
    const start = actions.indexOf(copy.startShopping);
    const share = actions.indexOf(copy.menuShare);
    const more = actions.indexOf(copy.moreActionsFor('Weekly'));
    expect(start).toBeGreaterThanOrEqual(0);
    expect(share).toBe(start + 1);
    expect(more).toBe(share + 1);

    const button = Array.from(document.querySelectorAll('button')).find(
      (candidate) => candidate.textContent.trim() === copy.menuShare,
    );
    button?.focus();
    button?.click();
    await expectSheet('Share Weekly');

    document.body
      .querySelector<HTMLButtonElement>(`.app-sheet [aria-label="${copy.close}"]`)
      ?.click();
    await vi.waitFor(() => expect(document.activeElement).toBe(button));
  });
});

describe('Share in the Library menus', () => {
  it('is second in the section row menu and opens the sheet', async () => {
    await seedLibrary({ Dinner: ['Salt'] });
    await mountApp('/library');

    const labels = await openMenu('Dinner');

    expect(labels).toEqual([
      copy.edit,
      copy.menuShare,
      copy.sortItemsAZ,
      copy.moveUp,
      copy.moveDown,
      copy.delete,
    ]);
    await chooseShare();
    await expectSheet('Share Dinner');
    await closeSheetAndExpectFocus('Dinner');
  });

  it('is second in the section header menu and opens the sheet', async () => {
    const library = await seedLibrary({ Dinner: ['Salt'] });
    await mountApp(`/library/${library.sections.Dinner?.id}`);

    const labels = await openMenu('Dinner');

    expect(labels).toEqual([copy.edit, copy.menuShare, copy.sortItemsAZ, copy.delete]);
    await chooseShare();
    await expectSheet('Share Dinner');
    await closeSheetAndExpectFocus('Dinner');
  });

  it('is second in the subsection row menu and opens the sheet for the subsection', async () => {
    const library = await seedLibrary({ Dinner: { Risotto: ['Rice'], Pasta: ['Spaghetti'] } });
    await mountApp(`/library/${library.sections.Dinner?.id}`);

    const labels = await openMenu('Risotto');

    expect(labels).toEqual([
      copy.edit,
      copy.menuShare,
      copy.sortAZ,
      copy.moveUp,
      copy.moveDown,
      copy.delete,
    ]);
    await chooseShare();
    await expectSheet('Share Risotto');
    await closeSheetAndExpectFocus('Risotto');
  });
});
