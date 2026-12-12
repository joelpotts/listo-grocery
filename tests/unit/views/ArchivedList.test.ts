import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';
import type { Router } from 'vue-router';

import App from '@/App.vue';
import { resetClock } from '@/db/clock';
import * as listsRepo from '@/db/listsRepo';
import { copy } from '@/domain/copy';
import { routes } from '@/router';
import { seedList } from '../helpers/builders';
import { fixedClock, resetDb } from '../helpers/db';
import { mockViewport } from '../components/mockMatchMedia';

vi.mock('@/db/listsRepo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/db/listsRepo')>();
  return {
    ...actual,
    deleteList: vi.fn(actual.deleteList),
  };
});

const PHONE_WIDTH_PX = 390;
const WIDE_WIDTH_PX = 1280;
const NOON_2_DEC_2026 = new Date('2026-12-02T12:00:00').getTime();

type Wrapper = ReturnType<typeof mount>;

let wrapper: Wrapper | undefined;
let router: Router;

async function openList(id: string, widthPx = PHONE_WIDTH_PX): Promise<void> {
  mockViewport(widthPx);
  router = createRouter({ history: createWebHistory(), routes });
  await router.push(`/lists/${id}`);
  wrapper = mount(App, { global: { plugins: [createPinia(), router] }, attachTo: document.body });
  await vi.waitFor(() =>
    expect(document.querySelector('.list-build__list')?.childElementCount).toBeGreaterThan(0),
  );
  await flushPromises();
}

function buttonNamed(name: string): HTMLButtonElement | undefined {
  return Array.from(document.body.querySelectorAll('button')).find(
    (button) => button.getAttribute('aria-label') === name || button.textContent.trim() === name,
  );
}

async function chooseMenuItem(listName: string, label: string): Promise<void> {
  buttonNamed(copy.moreActionsFor(listName))?.click();
  await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());
  const item = Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
    (candidate) => candidate.textContent.trim() === label,
  );
  item?.click();
  await flushPromises();
}

function shopLink(): Element | null {
  return document.querySelector('a[href$="/shop"]');
}

function toastText(): string {
  return document.body.querySelector('[role="status"]')?.textContent.trim() ?? '';
}

function squash(text: string | null | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

beforeEach(async () => {
  await resetDb();
  history.replaceState(null, '', '/');
  vi.mocked(listsRepo.deleteList).mockClear();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = '';
  resetClock();
  vi.unstubAllGlobals();
});

async function seedArchived(): Promise<string> {
  fixedClock(NOON_2_DEC_2026);
  const { list } = await seedList(
    'Shopping 2 Dec',
    [
      { name: 'Rice', checked: true, quantity: 2 },
      { name: 'Beans', note: 'Dried' },
    ],
    { status: 'archived' },
  );
  return list.id;
}

describe('ArchivedList read-only view', () => {
  it('shows the name, meta, banner, back link and read-only rows with stored ticks', async () => {
    await openList(await seedArchived(), WIDE_WIDTH_PX);

    expect(document.querySelector('main h1')?.textContent.trim()).toBe('Shopping 2 Dec');
    expect(document.querySelector('.page-header__title-text--editable')).toBeNull();
    expect(document.querySelector('.page-header__meta')?.textContent.trim()).toBe('2 items');
    expect(document.querySelector('.app-banner')?.textContent.trim()).toBe('Archived 2 Dec 2026');
    expect(document.querySelector('.app-banner')?.getAttribute('role')).toBeNull();
    expect(document.querySelector('.app-banner button')).toBeNull();
    expect(document.querySelector('.page-header__back')?.getAttribute('href')).toBe('/archive');

    const rows = Array.from(document.querySelectorAll('.list-item-row')).map((row) =>
      squash(row.textContent),
    );
    expect(rows).toEqual(['Rice ticked×2', 'BeansDried']);
  });

  it('has no button, input or focusable element in rows, and no edit controls', async () => {
    await openList(await seedArchived(), WIDE_WIDTH_PX);

    for (const row of document.querySelectorAll('.list-item-row')) {
      expect(row.querySelector('button, a, input, [tabindex]')).toBeNull();
    }
    expect(document.querySelector('[aria-label^="Increase quantity"]')).toBeNull();
    expect(document.querySelector('[aria-label^="Reorder"]')).toBeNull();
    expect(document.querySelector('input')).toBeNull();
    expect(document.body.textContent).not.toContain(copy.viewGrouped);
    expect(shopLink()).toBeNull();
    expect(buttonNamed(copy.addFromLibrary)).toBeUndefined();
    expect(buttonNamed(copy.menuShare)).toBeUndefined();
    expect(document.querySelector('.library-picker')).toBeNull();
  });

  it('puts the check icon on ticked rows only, hidden from screen readers', async () => {
    await openList(await seedArchived(), WIDE_WIDTH_PX);

    const ticks = document.querySelectorAll('.list-item-row__tick svg');
    expect(ticks).toHaveLength(1);
    expect(ticks[0]?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(document.querySelector('.list-item-row__text--ticked')?.textContent.trim()).toBe('Rice');
  });

  it('offers Duplicate as new list, Restore and Delete in the menu', async () => {
    await openList(await seedArchived(), WIDE_WIDTH_PX);

    buttonNamed(copy.moreActionsFor('Shopping 2 Dec'))?.click();
    await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());

    const labels = Array.from(document.querySelectorAll('[role="menuitem"]')).map((item) =>
      item.textContent.trim(),
    );
    expect(labels).toEqual([copy.duplicateAsNew, copy.restore, copy.delete]);
  });

  it('puts the Duplicate as new list button in the bottom bar on a phone', async () => {
    await openList(await seedArchived(), PHONE_WIDTH_PX);

    expect(document.querySelector('.bottom-bar')?.textContent.trim()).toBe(copy.duplicateAsNew);
  });

  it('puts the Duplicate as new list button in the header from 1024 px', async () => {
    await openList(await seedArchived(), WIDE_WIDTH_PX);

    expect(document.querySelector('.bottom-bar')).toBeNull();
    expect(
      Array.from(document.querySelectorAll('.page-header__actions button')).map((button) =>
        button.textContent.trim(),
      ),
    ).toContain(copy.duplicateAsNew);
  });

  it('renders nothing below the header until the list data has loaded', async () => {
    const id = await seedArchived();
    mockViewport(PHONE_WIDTH_PX);
    router = createRouter({ history: createWebHistory(), routes });
    await router.push(`/lists/${id}`);
    wrapper = mount(App, { global: { plugins: [createPinia(), router] }, attachTo: document.body });

    expect(document.querySelector('.app-banner')).toBeNull();
    expect(document.querySelector('.list-item-row')).toBeNull();
  });

  it('shows "No items" and still offers Duplicate as new list for an empty list', async () => {
    fixedClock(NOON_2_DEC_2026);
    const { list } = await seedList('Bare', [], { status: 'archived' });
    await openList(list.id, PHONE_WIDTH_PX);

    expect(document.querySelector('.archived-list__empty')?.textContent.trim()).toBe('No items');
    expect(buttonNamed(copy.duplicateAsNew)).toBeDefined();
  });
});

describe('ArchivedList actions', () => {
  it('Duplicate as new list opens the new active list with the toast', async () => {
    await openList(await seedArchived(), PHONE_WIDTH_PX);

    buttonNamed(copy.duplicateAsNew)?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.path).not.toContain('undefined'));
    const [created] = await listsRepo.getActiveLists();
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(`/lists/${created?.id}`));

    expect(toastText()).toBe(copy.duplicatedToast('Shopping 2 Dec'));
    await vi.waitFor(() => expect(shopLink()).not.toBeNull());
    expect(document.querySelector('input')?.getAttribute('aria-label')).not.toBe(
      copy.listNameLabel,
    );
  });

  it('Restore keeps the URL, shows build mode and moves focus to the heading', async () => {
    const id = await seedArchived();
    await openList(id, PHONE_WIDTH_PX);

    await chooseMenuItem('Shopping 2 Dec', copy.restore);
    await vi.waitFor(() => expect(shopLink()).not.toBeNull());

    expect(router.currentRoute.value.path).toBe(`/lists/${id}`);
    expect(toastText()).toBe(copy.restoredListToast('Shopping 2 Dec'));
    expect((await listsRepo.getList(id))?.status).toBe('active');
    expect(document.querySelector('.app-banner')).toBeNull();
    await vi.waitFor(() => expect(document.activeElement?.tagName).toBe('H1'));
  });

  it('Delete asks with the item count, focus on Cancel, then leaves before deleting', async () => {
    const id = await seedArchived();
    await openList(id, PHONE_WIDTH_PX);
    const calls: string[] = [];
    const replace = router.replace.bind(router);
    vi.spyOn(router, 'replace').mockImplementation((to) => {
      calls.push('replace');
      return replace(to);
    });
    vi.mocked(listsRepo.deleteList).mockImplementationOnce(async (listId) => {
      calls.push('deleteList');
      return (await vi.importActual<typeof import('@/db/listsRepo')>('@/db/listsRepo')).deleteList(
        listId,
      );
    });

    await chooseMenuItem('Shopping 2 Dec', copy.delete);
    expect(document.body.textContent).toContain('Delete Shopping 2 Dec and its 2 items?');
    await vi.waitFor(() => expect(document.activeElement?.textContent.trim()).toBe(copy.cancel));

    const confirm = Array.from(document.querySelectorAll('[role="alertdialog"] button')).find(
      (button) => button.textContent.trim() === copy.delete,
    );
    (confirm as HTMLElement).click();
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/archive'));
    await vi.waitFor(() => expect(toastText()).toContain(copy.deletedToast('Shopping 2 Dec')));

    expect(calls).toEqual(['replace', 'deleteList']);
    expect(toastText()).toContain(copy.undo);
    expect(await listsRepo.getList(id)).toBeNull();
    await vi.waitFor(() => expect(document.activeElement?.tagName).toBe('H1'));

    buttonNamed(copy.undo)?.click();
    await vi.waitFor(async () => expect((await listsRepo.getList(id))?.status).toBe('archived'));
  });

  it('Delete with no items deletes without asking', async () => {
    fixedClock(NOON_2_DEC_2026);
    const { list } = await seedList('Bare', [], { status: 'archived' });
    await openList(list.id, PHONE_WIDTH_PX);

    await chooseMenuItem('Bare', copy.delete);
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/archive'));

    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    expect(await listsRepo.getList(list.id)).toBeNull();
  });
});
