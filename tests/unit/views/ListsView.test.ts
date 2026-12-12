import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';
import type { Router } from 'vue-router';

import App from '@/App.vue';
import { resetClock } from '@/db/clock';
import { getActiveLists, getArchivedLists } from '@/db/listsRepo';
import { copy } from '@/domain/copy';
import { routes } from '@/router';
import { seedList } from '../helpers/builders';
import { fixedClock, resetDb } from '../helpers/db';
import { mockViewport } from '../components/mockMatchMedia';

const PHONE_WIDTH_PX = 390;
const WIDE_WIDTH_PX = 1280;
const NOON_9_DEC_2026 = new Date('2026-12-09T12:00:00').getTime();

type Wrapper = ReturnType<typeof mount>;

let wrapper: Wrapper | undefined;
let router: Router;

async function mountLists(widthPx = PHONE_WIDTH_PX): Promise<Wrapper> {
  mockViewport(widthPx);
  router = createRouter({ history: createWebHistory(), routes });
  await router.push('/');
  wrapper = mount(App, { global: { plugins: [createPinia(), router] }, attachTo: document.body });
  await vi.waitFor(() =>
    expect(
      document.querySelector('.lists-view__card, .lists-view__grid, .empty-state'),
    ).not.toBeNull(),
  );
  await flushPromises();
  return wrapper;
}

function buttonNamed(name: string): HTMLButtonElement | undefined {
  return Array.from(document.body.querySelectorAll('button')).find(
    (button) => button.getAttribute('aria-label') === name || button.textContent.trim() === name,
  );
}

function linkNamed(name: string): HTMLAnchorElement | undefined {
  return Array.from(document.body.querySelectorAll('a')).find(
    (link) => link.textContent.trim() === name,
  );
}

function listLink(name: string): HTMLAnchorElement | undefined {
  return Array.from(document.body.querySelectorAll<HTMLAnchorElement>('main li a')).find((link) =>
    link.textContent.startsWith(name),
  );
}

async function openMenu(listName: string): Promise<void> {
  buttonNamed(copy.moreActionsFor(listName))?.click();
  await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());
}

async function chooseMenuItem(listName: string, label: string): Promise<void> {
  await openMenu(listName);
  const item = Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
    (candidate) => candidate.textContent.trim() === label,
  );
  item?.click();
  await flushPromises();
}

function listNames(): string[] {
  return Array.from(document.body.querySelectorAll('main li a .list-row__name')).map((name) =>
    (name.textContent ?? '').trim(),
  );
}

function toastText(): string {
  return document.body.querySelector('[role="status"]')?.textContent.trim() ?? '';
}

beforeEach(async () => {
  await resetDb();
  history.replaceState(null, '', '/');
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = '';
  resetClock();
  vi.unstubAllGlobals();
});

describe('ListsView lists', () => {
  it('shows active lists in order with their meta lines and no archived lists', async () => {
    await seedList('Weekly', [
      { name: 'Rice', checked: true },
      { name: 'Beans' },
      { name: 'Corn' },
      { name: 'Tea' },
      { name: 'Jam' },
      { name: 'Oats' },
    ]);
    await seedList('Party', [{ name: 'Cups' }]);
    await seedList('Empty one', []);
    await seedList('Old trip', [{ name: 'Maps' }], { status: 'archived' });
    await mountLists();

    const rows = Array.from(document.body.querySelectorAll('main li a')).map((link) =>
      Array.from(link.children)
        .map((part) => (part.textContent ?? '').trim())
        .join(' '),
    );

    expect(rows).toEqual(['Weekly 6 items · 1 in cart', 'Party 1 item', 'Empty one No items']);
  });

  it('gives each row a handle and a menu button named after the list', async () => {
    await seedList('Weekly', []);
    await mountLists();

    expect(buttonNamed(copy.reorderHandle('Weekly'))).toBeDefined();
    expect(buttonNamed(copy.moreActionsFor('Weekly'))).toBeDefined();
  });

  it('renders neither lists nor the empty state before the first query result', async () => {
    mockViewport(PHONE_WIDTH_PX);
    router = createRouter({ history: createWebHistory(), routes });
    await router.push('/');
    wrapper = mount(App, { global: { plugins: [createPinia(), router] }, attachTo: document.body });

    expect(document.body.textContent).not.toContain(copy.listsEmpty);
    expect(document.body.querySelector('main li')).toBeNull();
  });
});

describe('ListsView Archive link', () => {
  it('reads "Archive (1)" with one archived list and links to /archive', async () => {
    await seedList('Weekly', []);
    await seedList('Old trip', [], { status: 'archived' });
    await mountLists();

    const link = linkNamed(copy.archiveLink(1));

    expect(link?.getAttribute('href')).toBe('/archive');
  });

  it('is hidden with no archived lists', async () => {
    await seedList('Weekly', []);
    await mountLists();

    expect(linkNamed(copy.archiveLink(0))).toBeUndefined();
    expect(document.body.textContent).not.toContain('Archive (');
  });
});

describe('ListsView empty state', () => {
  it.each([
    { name: 'below 1024 px', widthPx: PHONE_WIDTH_PX },
    { name: 'from 1024 px', widthPx: WIDE_WIDTH_PX },
  ])('shows one New list button and no bottom bar $name', async ({ widthPx }) => {
    await mountLists(widthPx);

    const newListButtons = Array.from(document.body.querySelectorAll('button')).filter(
      (button) => button.textContent.trim() === copy.newList,
    );

    expect(document.body.textContent).toContain(copy.listsEmpty);
    expect(newListButtons).toHaveLength(1);
    expect(document.querySelector('.bottom-bar')).toBeNull();
    expect(linkNamed(copy.archiveLink(1))).toBeUndefined();
  });

  it('shows the Archive link under the empty state when archived lists exist', async () => {
    await seedList('Old trip', [], { status: 'archived' });
    await mountLists();

    expect(document.body.textContent).toContain(copy.listsEmpty);
    expect(linkNamed(copy.archiveLink(1))).toBeDefined();
  });
});

describe('ListsView New list', () => {
  it('creates "Shopping 9 Dec" then "Shopping 9 Dec (2)" and opens each with the name field open', async () => {
    fixedClock(NOON_9_DEC_2026);
    await mountLists();

    buttonNamed(copy.newList)?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.path).toMatch(/^\/lists\/.+/));
    const firstId = router.currentRoute.value.params.id;
    await vi.waitFor(() =>
      expect(document.querySelector('.page-header__edit input')).not.toBeNull(),
    );

    await router.push('/');
    await vi.waitFor(() => expect(buttonNamed(copy.newList)).toBeDefined());
    buttonNamed(copy.newList)?.click();
    await vi.waitFor(() => {
      const id = router.currentRoute.value.params.id;
      expect(id).toBeTypeOf('string');
      expect(id).not.toBe(firstId);
    });
    await vi.waitFor(() =>
      expect(document.querySelector('.page-header__edit input')).not.toBeNull(),
    );

    const names = (await getActiveLists()).map((list) => list.name);
    expect(names).toEqual(['Shopping 9 Dec', 'Shopping 9 Dec (2)']);
  });
});

describe('ListsView menu', () => {
  it('Duplicate shows the toast and opens the copy with the name field open', async () => {
    fixedClock(NOON_9_DEC_2026);
    await seedList('Shopping 9 Dec', [{ name: 'Rice' }]);
    await mountLists();

    await chooseMenuItem('Shopping 9 Dec', copy.menuDuplicate);

    await vi.waitFor(() => expect(router.currentRoute.value.path).toMatch(/^\/lists\/.+/));
    expect(toastText()).toBe(copy.duplicatedToast('Shopping 9 Dec'));
    await vi.waitFor(() =>
      expect(document.querySelector('.page-header__edit input')).not.toBeNull(),
    );
    expect(await getActiveLists()).toHaveLength(2);
  });

  it('Archive shows "List archived" with Undo, and Undo restores the old position', async () => {
    await seedList('First', []);
    await seedList('Second', []);
    await seedList('Third', []);
    await mountLists();

    await chooseMenuItem('Second', copy.menuArchive);
    await vi.waitFor(() => expect(listNames()).toEqual(['First', 'Third']));

    expect(toastText()).toContain(copy.listArchived);
    expect((await getArchivedLists()).map((list) => list.name)).toEqual(['Second']);

    buttonNamed(copy.undo)?.click();
    await vi.waitFor(() => expect(listNames()).toEqual(['First', 'Second', 'Third']));
  });

  it('Delete of a list with items asks first, with focus on Cancel', async () => {
    const items = Array.from({ length: 12 }, (_, index) => ({ name: `Item ${index}` }));
    await seedList('Shopping 9 Dec', items);
    await mountLists();

    await chooseMenuItem('Shopping 9 Dec', copy.delete);

    expect(document.body.textContent).toContain(copy.deleteListConfirm('Shopping 9 Dec', 12));
    expect(document.body.textContent).toContain('Delete Shopping 9 Dec and its 12 items?');
    await vi.waitFor(() => expect(document.activeElement?.textContent.trim()).toBe(copy.cancel));
    expect(await getActiveLists()).toHaveLength(1);

    const confirm = Array.from(document.querySelectorAll('[role="alertdialog"] button')).find(
      (button) => button.textContent.trim() === copy.delete,
    );
    (confirm as HTMLElement).click();
    await vi.waitFor(() => expect(listNames()).toEqual([]));

    expect(toastText()).toContain(copy.deletedToast('Shopping 9 Dec'));
    buttonNamed(copy.undo)?.click();
    await vi.waitFor(() => expect(listNames()).toEqual(['Shopping 9 Dec']));
    expect((await getActiveLists())[0]?.itemCount).toBe(12);
  });

  it('asks "its 1 item" for a list with one item', async () => {
    await seedList('Solo', [{ name: 'Rice' }]);
    await mountLists();

    await chooseMenuItem('Solo', copy.delete);

    expect(document.body.textContent).toContain('Delete Solo and its 1 item?');
  });

  it('Delete of an empty list deletes at once and offers Undo', async () => {
    await seedList('Shopping 9 Dec', []);
    await mountLists();

    await chooseMenuItem('Shopping 9 Dec', copy.delete);
    await vi.waitFor(() => expect(listNames()).toEqual([]));

    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    expect(toastText()).toContain(copy.deletedToast('Shopping 9 Dec'));
    expect(toastText()).toContain(copy.undo);
  });

  it('disables Move up on the first list and Move down on the last', async () => {
    await seedList('First', []);
    await seedList('Second', []);
    await mountLists();

    await openMenu('First');
    const itemsOfFirst = Array.from(document.querySelectorAll('[role="menuitem"]'));
    const disabledOfFirst = itemsOfFirst
      .filter((item) => item.getAttribute('aria-disabled') === 'true')
      .map((item) => item.textContent.trim());
    document.body.click();
    await flushPromises();
    await openMenu('Second');
    const disabledOfSecond = Array.from(document.querySelectorAll('[role="menuitem"]'))
      .filter((item) => item.getAttribute('aria-disabled') === 'true')
      .map((item) => item.textContent.trim());

    expect(disabledOfFirst).toEqual([copy.moveUp]);
    expect(disabledOfSecond).toEqual([copy.moveDown]);
  });

  it('Move up and Move down reorder the lists', async () => {
    await seedList('First', []);
    await seedList('Second', []);
    await seedList('Third', []);
    await mountLists();

    await chooseMenuItem('Third', copy.moveUp);
    await vi.waitFor(() => expect(listNames()).toEqual(['First', 'Third', 'Second']));

    await chooseMenuItem('First', copy.moveDown);
    await vi.waitFor(() => expect(listNames()).toEqual(['Third', 'First', 'Second']));
    expect((await getActiveLists()).map((list) => list.name)).toEqual(['Third', 'First', 'Second']);
  });
});

describe('ListsView focus', () => {
  it('moves focus to the next list after Archive, and to the restored list after Undo', async () => {
    await seedList('First', []);
    await seedList('Second', []);
    await seedList('Third', []);
    await mountLists();

    await chooseMenuItem('Second', copy.menuArchive);
    await vi.waitFor(() => expect(listNames()).toEqual(['First', 'Third']));
    await vi.waitFor(() => expect(document.activeElement).toBe(listLink('Third')));

    buttonNamed(copy.undo)?.click();
    await vi.waitFor(() => expect(listNames()).toEqual(['First', 'Second', 'Third']));
    await vi.waitFor(() => expect(document.activeElement).toBe(listLink('Second')));
  });

  it('moves focus to the previous list when the last one goes away', async () => {
    await seedList('First', []);
    await seedList('Second', []);
    await mountLists();

    await chooseMenuItem('Second', copy.menuArchive);

    await vi.waitFor(() => expect(document.activeElement).toBe(listLink('First')));
  });

  it('moves focus to the empty state New list button when the only list goes away', async () => {
    await seedList('Only', []);
    await mountLists();

    await chooseMenuItem('Only', copy.menuArchive);

    await vi.waitFor(() => expect(document.activeElement).toBe(buttonNamed(copy.newList)));
  });
});

describe('ListsView wide layout', () => {
  beforeEach(async () => {
    await seedList('Weekly', [{ name: 'Rice', checked: true }, { name: 'Beans' }]);
    await seedList('Empty one', []);
    await seedList('Old trip', [], { status: 'archived' });
    await mountLists(WIDE_WIDTH_PX);
  });

  it('puts Archive and New list in the page header and renders no bottom bar', () => {
    const header = document.querySelector('main')?.parentElement ?? document.body;

    expect(document.querySelector('.bottom-bar')).toBeNull();
    expect(header.textContent).toContain(copy.newList);
    expect(linkNamed(copy.archiveLink(1))?.getAttribute('href')).toBe('/archive');
  });

  it('shows a card per list with a grid drag list', () => {
    expect(document.querySelectorAll('.list-card')).toHaveLength(2);
    expect(document.querySelector('.drag-list--grid')).not.toBeNull();
  });

  it('links Start shopping for a list with items and disables it for an empty one', () => {
    const cards = Array.from(document.querySelectorAll('.list-card'));
    const [weekly, empty] = cards;

    const link = weekly?.querySelector('a.list-card__start');
    const disabled = empty?.querySelector('button.list-card__start');

    expect(link?.getAttribute('href')).toMatch(/^\/lists\/.+\/shop$/);
    expect(link?.textContent.trim()).toBe(copy.startShopping);
    expect(disabled?.hasAttribute('disabled')).toBe(true);
    expect(empty?.querySelector('a.list-card__start')).toBeNull();
  });

  it('draws the progress bar only for a list with items', () => {
    const [weekly, empty] = Array.from(document.querySelectorAll('.list-card'));

    expect(weekly?.querySelector('.list-card__progress')?.getAttribute('aria-hidden')).toBe('true');
    expect(empty?.querySelector('.list-card__progress')).toBeNull();
  });
});
