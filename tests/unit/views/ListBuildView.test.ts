import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';
import type { Router } from 'vue-router';

import App from '@/App.vue';
import { resetClock } from '@/db/clock';
import * as listsRepo from '@/db/listsRepo';
import { getMeta } from '@/db/metaRepo';
import { copy } from '@/domain/copy';
import { routes } from '@/router';
import { seedLibrary, seedList } from '../helpers/builders';
import { fixedClock, resetDb } from '../helpers/db';
import { mockViewport } from '../components/mockMatchMedia';

vi.mock('@/db/listsRepo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/db/listsRepo')>();
  return {
    ...actual,
    archiveList: vi.fn(actual.archiveList),
    deleteList: vi.fn(actual.deleteList),
    addAdHocItem: vi.fn(actual.addAdHocItem),
  };
});

const PHONE_WIDTH_PX = 390;
const WIDE_WIDTH_PX = 1280;
const NOON_9_DEC_2026 = new Date('2026-12-09T12:00:00').getTime();

type Wrapper = ReturnType<typeof mount>;

let wrapper: Wrapper | undefined;
let router: Router;

async function openBuild(id: string, widthPx = PHONE_WIDTH_PX): Promise<Wrapper> {
  mockViewport(widthPx);
  router = createRouter({ history: createWebHistory(), routes });
  await router.push({ path: `/lists/${id}`, state: history.state as never });
  wrapper = mount(App, { global: { plugins: [createPinia(), router] }, attachTo: document.body });
  return wrapper;
}

async function mountBuild(id: string, widthPx = PHONE_WIDTH_PX): Promise<Wrapper> {
  const mounted = await openBuild(id, widthPx);
  await vi.waitFor(() =>
    expect(document.querySelector('.list-build__list')?.childElementCount).toBeGreaterThan(0),
  );
  await flushPromises();
  return mounted;
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 40));
  await flushPromises();
}

function buttonNamed(name: string): HTMLButtonElement | undefined {
  return Array.from(document.body.querySelectorAll('button')).find(
    (button) => button.getAttribute('aria-label') === name || button.textContent.trim() === name,
  );
}

function rowButton(name: string): HTMLButtonElement {
  const button = Array.from(
    document.body.querySelectorAll<HTMLButtonElement>('.list-item-row__button'),
  ).find((candidate) => candidate.textContent.trim() === name);
  if (button === undefined) {
    throw new Error(`no row ${name}`);
  }
  return button;
}

function rowNames(): string[] {
  return Array.from(document.body.querySelectorAll('.list-item-row__button')).map((button) =>
    button.textContent.trim(),
  );
}

function headings(): string[] {
  return Array.from(document.body.querySelectorAll('main h2')).map((heading) =>
    heading.textContent.trim(),
  );
}

function toastText(): string {
  return document.body.querySelector('[role="status"]')?.textContent.trim() ?? '';
}

async function chooseMenuItem(label: string): Promise<void> {
  const trigger = Array.from(document.body.querySelectorAll('button')).find((button) =>
    button.getAttribute('aria-label')?.startsWith('More actions for'),
  );
  trigger?.click();
  await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());
  Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'))
    .find((item) => item.textContent.trim() === label)
    ?.click();
  await settle();
}

function quickAddInput(): HTMLInputElement {
  const input = document.body.querySelector<HTMLInputElement>('input[placeholder^="Add an item"]');
  if (input === null) {
    throw new Error('no quick add');
  }
  return input;
}

async function quickAdd(text: string): Promise<void> {
  const input = quickAddInput();
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await settle();
}

function nameField(): HTMLInputElement | null {
  return document.body.querySelector<HTMLInputElement>('.page-header__edit input');
}

async function typeName(value: string): Promise<void> {
  const field = nameField();
  if (field === null) {
    throw new Error('name field is closed');
  }
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await flushPromises();
}

async function submitName(): Promise<void> {
  nameField()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await settle();
}

async function nameOf(listId: string): Promise<string | undefined> {
  return (await listsRepo.getList(listId))?.name;
}

beforeEach(async () => {
  await resetDb();
  history.replaceState(null, '', '/');
  vi.mocked(listsRepo.archiveList).mockClear();
  vi.mocked(listsRepo.deleteList).mockClear();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = '';
  resetClock();
  vi.unstubAllGlobals();
});

describe('ListBuildView states', () => {
  it('renders nothing inside main until the list has loaded', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Rice' }]);

    await openBuild(list.id);

    expect(document.querySelector('.list-build__list')?.childElementCount).toBe(0);
    expect(document.querySelector('main h1')).toBeNull();
    expect(document.querySelector('main [class*="empty-state"]')).toBeNull();
  });

  it('says the list no longer exists, with Go to lists to /', async () => {
    await mountBuild('missing-id');

    expect(document.querySelector('main h1')?.textContent).toBe(copy.listMissing);
    const link = Array.from(document.querySelectorAll('main a')).find(
      (candidate) => candidate.textContent.trim() === copy.goToLists,
    );
    expect(link?.getAttribute('href')).toBe('/');
  });

  it('shows the read-only list, with Back to /archive, for an archived list', async () => {
    const { list } = await seedList('Old trip', [{ name: 'Maps' }], { status: 'archived' });

    await mountBuild(list.id, WIDE_WIDTH_PX);

    expect(document.querySelector('main h1')?.textContent).toBe('Old trip');
    expect(document.querySelector('.page-header__back')?.getAttribute('href')).toBe('/archive');
    expect(document.querySelector('.page-header__back')?.textContent.trim()).toBe('Archive');
    expect(document.querySelector('input')).toBeNull();
    expect(document.querySelector('.list-item-row button')).toBeNull();
    expect(buttonNamed(copy.editItem)).toBeUndefined();
    expect(document.querySelector('.page-header__title-text--editable')).toBeNull();
  });

  it('shows the sentence, its Add from library button and a disabled Start shopping for an empty list', async () => {
    const { list } = await seedList('Party', []);

    await mountBuild(list.id);

    expect(document.querySelector('.empty-state__message')?.textContent).toBe(copy.listBuildEmpty);
    expect(document.querySelector('.empty-state button')?.textContent.trim()).toBe(
      copy.addFromLibrary,
    );
    expect(document.querySelector('main [role="radiogroup"]')).toBeNull();
    expect(buttonNamed(copy.startShopping)?.disabled).toBe(true);
  });

  it.each([
    { checked: 1, total: 6, meta: '6 items · 1 in cart' },
    { checked: 0, total: 0, meta: 'No items' },
    { checked: 0, total: 1, meta: '1 item' },
  ])('reads "$meta" for $total items with $checked ticked', async ({ checked, total, meta }) => {
    const items = Array.from({ length: total }, (_, index) => ({
      name: `Item ${index}`,
      checked: index < checked,
    }));
    const { list } = await seedList('Weekly', items);

    await mountBuild(list.id);

    expect(document.querySelector('.page-header__meta')?.textContent).toBe(meta);
  });

  it('links Start shopping to the shopping route when the list has items', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Rice' }]);

    await mountBuild(list.id);

    const link = Array.from(document.querySelectorAll('a')).find(
      (candidate) => candidate.textContent.trim() === copy.startShopping,
    );
    expect(link?.getAttribute('href')).toBe(`/lists/${list.id}/shop`);
  });

  it('puts Start shopping in the bottom bar below 1024 px and in the header from 1024 px', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Rice' }]);

    await mountBuild(list.id, PHONE_WIDTH_PX);
    const phoneParent = Array.from(document.querySelectorAll('a')).find(
      (candidate) => candidate.textContent.trim() === copy.startShopping,
    );
    expect(phoneParent?.closest('.bottom-bar')).not.toBeNull();
    wrapper?.unmount();

    await mountBuild(list.id, WIDE_WIDTH_PX);
    const wide = Array.from(document.querySelectorAll('a')).find(
      (candidate) => candidate.textContent.trim() === copy.startShopping,
    );
    expect(wide?.closest('.page-header__actions')).not.toBeNull();
    expect(document.querySelector('.bottom-bar')).toBeNull();
  });
});

describe('ListBuildView rename', () => {
  it('saves a trimmed name and closes the field', async () => {
    const { list } = await seedList('Weekly', []);
    await mountBuild(list.id, WIDE_WIDTH_PX);

    buttonNamed(copy.listNameLabel)?.click();
    await vi.waitFor(() => expect(nameField()).not.toBeNull());
    await typeName('  Weekend  ');
    await submitName();

    expect(await nameOf(list.id)).toBe('Weekend');
    expect(nameField()).toBeNull();
    expect(document.querySelector('main h1')?.textContent.trim()).toBe('Weekend');
  });

  it('shows "Enter a name." for an empty name, keeps the field open and the old name', async () => {
    const { list } = await seedList('Weekly', []);
    await mountBuild(list.id, WIDE_WIDTH_PX);

    buttonNamed(copy.listNameLabel)?.click();
    await vi.waitFor(() => expect(nameField()).not.toBeNull());
    await typeName('');
    await submitName();

    expect(document.body.textContent).toContain(copy.enterName);
    expect(nameField()).not.toBeNull();
    expect(await nameOf(list.id)).toBe('Weekly');
  });

  it('saves an 80-character name and the field accepts no 81st character', async () => {
    const { list } = await seedList('Weekly', []);
    await mountBuild(list.id, WIDE_WIDTH_PX);

    buttonNamed(copy.listNameLabel)?.click();
    await vi.waitFor(() => expect(nameField()).not.toBeNull());
    expect(nameField()?.maxLength).toBe(80);
    await typeName('x'.repeat(80));
    await submitName();

    expect(await nameOf(list.id)).toBe('x'.repeat(80));
  });

  it('saves nothing on Escape', async () => {
    const { list } = await seedList('Weekly', []);
    await mountBuild(list.id, WIDE_WIDTH_PX);

    buttonNamed(copy.listNameLabel)?.click();
    await vi.waitFor(() => expect(nameField()).not.toBeNull());
    await typeName('Changed');
    nameField()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle();

    expect(nameField()).toBeNull();
    expect(await nameOf(list.id)).toBe('Weekly');
  });

  it('opens the name field from the Rename menu item', async () => {
    const { list } = await seedList('Weekly', []);
    await mountBuild(list.id, WIDE_WIDTH_PX);

    await chooseMenuItem(copy.menuRename);

    await vi.waitFor(() => expect(nameField()).not.toBeNull());
  });
});

describe('ListBuildView arriving with editName', () => {
  it('opens the name field once and clears the flag', async () => {
    const { list } = await seedList('Weekly', []);
    mockViewport(WIDE_WIDTH_PX);
    router = createRouter({ history: createWebHistory(), routes });
    await router.push({ path: `/lists/${list.id}`, state: { editName: true } });
    wrapper = mount(App, { global: { plugins: [createPinia(), router] }, attachTo: document.body });

    await vi.waitFor(() => expect(nameField()).not.toBeNull());

    expect(history.state).toMatchObject({ editName: false });
    wrapper.unmount();
    wrapper = mount(App, { global: { plugins: [createPinia(), router] }, attachTo: document.body });
    await vi.waitFor(() => expect(document.querySelector('main h1')).not.toBeNull());
    await settle();
    expect(nameField()).toBeNull();
  });

  it('opens the name field again when the route changes to another list (Duplicate)', async () => {
    const first = (await seedList('First', [])).list;
    const second = (await seedList('Second', [])).list;
    await mountBuild(first.id, WIDE_WIDTH_PX);
    expect(nameField()).toBeNull();

    await router.push({ path: `/lists/${second.id}`, state: { editName: true } });

    await vi.waitFor(() => expect(nameField()).not.toBeNull());
    expect(history.state).toMatchObject({ editName: false });
  });
});

describe('ListBuildView menu', () => {
  it('lists Rename, Duplicate, Share, Archive, Delete in that order', async () => {
    const { list } = await seedList('Weekly', []);
    await mountBuild(list.id);

    buttonNamed(copy.moreActionsFor('Weekly'))?.click();
    await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());

    const items = Array.from(document.querySelectorAll('[role="menuitem"]'));
    expect(items.map((item) => item.textContent.trim())).toEqual([
      'Rename',
      'Duplicate',
      'Share',
      'Archive',
      'Delete',
    ]);
  });

  it('Duplicate toasts, then opens the copy with its name field', async () => {
    fixedClock(NOON_9_DEC_2026);
    const { list } = await seedList('Shopping 9 Dec', [{ name: 'Rice' }]);
    await mountBuild(list.id, WIDE_WIDTH_PX);

    await chooseMenuItem(copy.menuDuplicate);

    await vi.waitFor(() => expect(router.currentRoute.value.params.id).not.toBe(list.id));
    expect(toastText()).toBe(copy.duplicatedToast('Shopping 9 Dec'));
    await vi.waitFor(() => expect(nameField()).not.toBeNull());
    expect(await listsRepo.getActiveLists()).toHaveLength(2);
  });

  it('Archive leaves the screen before writing, offers Undo, and Undo restores the position', async () => {
    await seedList('First', []);
    const { list } = await seedList('Second', []);
    await seedList('Third', []);
    await mountBuild(list.id);
    const order: string[] = [];
    const replace = router.replace.bind(router);
    vi.spyOn(router, 'replace').mockImplementation((to) => {
      order.push('replace');
      return replace(to);
    });
    vi.mocked(listsRepo.archiveList).mockImplementationOnce(async (id) => {
      order.push('archive');
      return vi
        .importActual<typeof import('@/db/listsRepo')>('@/db/listsRepo')
        .then((actual) => actual.archiveList(id));
    });

    await chooseMenuItem(copy.menuArchive);

    await vi.waitFor(() => expect(toastText()).toContain(copy.listArchived));
    expect(order).toEqual(['replace', 'archive']);
    expect(router.currentRoute.value.path).toBe('/');
    expect((await listsRepo.getActiveLists()).map((item) => item.name)).toEqual(['First', 'Third']);
    buttonNamed(copy.undo)?.click();
    await settle();
    expect((await listsRepo.getActiveLists()).map((item) => item.name)).toEqual([
      'First',
      'Second',
      'Third',
    ]);
  });

  it.each([
    { count: 12, message: 'Delete Shopping 9 Dec and its 12 items?' },
    { count: 1, message: 'Delete Shopping 9 Dec and its 1 item?' },
  ])('Delete asks "$message" with focus on Cancel', async ({ count, message }) => {
    const items = Array.from({ length: count }, (_, index) => ({ name: `Item ${index}` }));
    const { list } = await seedList('Shopping 9 Dec', items);
    await mountBuild(list.id);

    await chooseMenuItem(copy.delete);

    await vi.waitFor(() => expect(document.querySelector('[role="alertdialog"]')).not.toBeNull());
    expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain(message);
    expect(document.activeElement?.textContent.trim()).toBe(copy.cancel);
    expect(listsRepo.deleteList).not.toHaveBeenCalled();
  });

  it('Cancel on the delete dialog changes nothing', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Rice' }]);
    await mountBuild(list.id);

    await chooseMenuItem(copy.delete);
    await vi.waitFor(() => expect(document.querySelector('[role="alertdialog"]')).not.toBeNull());
    buttonNamed(copy.cancel)?.click();
    await settle();

    expect(listsRepo.deleteList).not.toHaveBeenCalled();
    expect(await nameOf(list.id)).toBe('Weekly');
  });

  it('deletes an empty list without asking, leaving before writing', async () => {
    const { list } = await seedList('Weekly', []);
    await mountBuild(list.id);

    await chooseMenuItem(copy.delete);

    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    expect(router.currentRoute.value.path).toBe('/');
    expect(await listsRepo.getList(list.id)).toBeNull();
    expect(toastText()).toContain(copy.deletedToast('Weekly'));
  });

  it('confirming Delete removes the list; Undo restores it with its items', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Rice' }, { name: 'Beans' }]);
    await mountBuild(list.id);

    await chooseMenuItem(copy.delete);
    await vi.waitFor(() => expect(document.querySelector('[role="alertdialog"]')).not.toBeNull());
    const confirm = Array.from(document.querySelectorAll('[role="alertdialog"] button')).find(
      (button) => button.textContent.trim() === copy.delete,
    );
    (confirm as HTMLButtonElement).click();
    await settle();

    expect(router.currentRoute.value.path).toBe('/');
    expect(await listsRepo.getList(list.id)).toBeNull();
    expect(toastText()).toContain('Deleted Weekly');
    buttonNamed(copy.undo)?.click();
    await settle();
    expect((await listsRepo.getListItems(list.id)).map((item) => item.name)).toEqual([
      'Rice',
      'Beans',
    ]);
  });
});

describe('ListBuildView quick add', () => {
  it('adds an ad-hoc item with quantity 1, no toast, clears the input and keeps focus', async () => {
    const { list } = await seedList('Weekly', []);
    await mountBuild(list.id);
    quickAddInput().focus();

    await quickAdd('Batteries');

    const [item] = await listsRepo.getListItems(list.id);
    expect(item).toMatchObject({ name: 'Batteries', quantity: 1, sources: [] });
    expect(toastText()).toBe('');
    expect(quickAddInput().value).toBe('');
    expect(document.activeElement).toBe(quickAddInput());
    expect(headings()).toEqual([copy.otherGroup]);
  });

  it('merges "milk" into "Milk" and toasts with +1', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Milk' }]);
    await mountBuild(list.id);

    await quickAdd('milk');

    expect(toastText()).toContain('Milk is already on the list');
    expect(toastText()).toContain(copy.plusOne);
    buttonNamed(copy.plusOne)?.click();
    await settle();
    expect((await listsRepo.getListItems(list.id))[0]?.quantity).toBe(2);
  });

  it('disables +1 on the merge toast at quantity 99', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Milk', quantity: 99 }]);
    await mountBuild(list.id);

    await quickAdd('Milk');

    expect(buttonNamed(copy.plusOne)?.disabled).toBe(true);
  });

  it('shows the source in the merge message when the existing item has one', async () => {
    const { list } = await seedList('Weekly', [
      { name: 'Parmesan', sources: [{ sectionName: 'Dinner', subsectionName: 'Risotto' }] },
    ]);
    await mountBuild(list.id);

    await quickAdd('parmesan');

    expect(toastText()).toContain('Parmesan is already on the list (from Risotto)');
  });

  it('writes nothing for a whitespace-only Enter', async () => {
    const { list } = await seedList('Weekly', []);
    await mountBuild(list.id);

    await quickAdd('   ');

    expect(listsRepo.addAdHocItem).not.toHaveBeenCalled();
    expect(await listsRepo.getListItems(list.id)).toEqual([]);
    expect(document.body.textContent).not.toContain(copy.enterName);
  });
});

describe('ListBuildView rows', () => {
  it('changes the quantity by one from the stepper, without a toast', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Rice', quantity: 2 }]);
    await mountBuild(list.id);

    buttonNamed(copy.increaseQuantity('Rice'))?.click();
    await settle();
    buttonNamed(copy.decreaseQuantity('Rice'))?.click();
    buttonNamed(copy.decreaseQuantity('Rice'))?.click();
    await settle();

    expect((await listsRepo.getListItems(list.id))[0]?.quantity).toBe(1);
    expect(buttonNamed(copy.decreaseQuantity('Rice'))?.disabled).toBe(true);
    expect(toastText()).toBe('');
  });

  it('opens the edit sheet from the row and saves a new quantity and note', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Rice' }]);
    await mountBuild(list.id);

    rowButton('Rice').click();
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeNull());
    const note = document.querySelector<HTMLTextAreaElement>('[role="dialog"] textarea');
    if (note === null) {
      throw new Error('no note field');
    }
    note.value = 'Arborio';
    note.dispatchEvent(new Event('input', { bubbles: true }));
    document
      .querySelector<HTMLButtonElement>(
        `[role="dialog"] [aria-label="${copy.increaseQuantity('Rice')}"]`,
      )
      ?.click();
    await flushPromises();
    buttonNamed(copy.save)?.click();
    await settle();

    expect((await listsRepo.getListItems(list.id))[0]).toMatchObject({
      note: 'Arborio',
      quantity: 2,
    });
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
});

describe('ListBuildView delete from the sheet', () => {
  async function deleteFromSheet(name: string): Promise<void> {
    rowButton(name).click();
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeNull());
    buttonNamed(copy.delete)?.click();
    await settle();
  }

  it('toasts "Removed Rice" with Undo and focuses the next row in Flat view', async () => {
    const { list } = await seedList('Weekly', [
      { name: 'Rice' },
      { name: 'Beans' },
      { name: 'Tea' },
    ]);
    await mountBuild(list.id);
    buttonNamed(copy.viewFlat)?.click();
    await settle();
    expect(rowNames()).toEqual(['Rice', 'Beans', 'Tea']);

    await deleteFromSheet('Beans');

    expect(toastText()).toContain(copy.removedToast('Beans'));
    expect(toastText()).toContain(copy.undo);
    expect(rowNames()).toEqual(['Rice', 'Tea']);
    expect(document.activeElement).toBe(rowButton('Tea'));
  });

  it('focuses the previous row after deleting the last one', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Rice' }, { name: 'Beans' }]);
    await mountBuild(list.id);
    buttonNamed(copy.viewFlat)?.click();
    await settle();

    await deleteFromSheet('Beans');

    expect(document.activeElement).toBe(rowButton('Rice'));
  });

  it('focuses quick add after deleting the only item', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Rice' }]);
    await mountBuild(list.id);

    await deleteFromSheet('Rice');

    expect(document.activeElement).toBe(quickAddInput());
  });

  it('moves to the first row of the next group in Grouped view, and Undo refocuses the restored row', async () => {
    await seedLibrary({ Breakfast: ['Oats'], Dinner: { Risotto: ['Rice'] } });
    const { list } = await seedList('Weekly', [
      { name: 'Oats', sources: [{ sectionName: 'Breakfast' }] },
      { name: 'Rice', sources: [{ sectionName: 'Dinner', subsectionName: 'Risotto' }] },
    ]);
    await mountBuild(list.id);
    expect(headings()).toEqual(['Breakfast', 'Dinner']);

    await deleteFromSheet('Oats');

    expect(document.activeElement).toBe(rowButton('Rice'));
    buttonNamed(copy.undo)?.click();
    await settle();
    expect(document.activeElement).toBe(rowButton('Oats'));
  });
});

describe('ListBuildView grouped and flat', () => {
  async function seedGrouped(): Promise<string> {
    await seedLibrary({ Breakfast: ['Oats'], Dinner: { Risotto: ['Rice'] } });
    const { list } = await seedList('Weekly', [
      { name: 'Batteries' },
      { name: 'Rice', sources: [{ sectionName: 'Dinner', subsectionName: 'Risotto' }] },
      { name: 'Lemons', sources: [{ sectionName: 'Zebra', subsectionName: 'Old' }] },
      { name: 'Oats', sources: [{ sectionName: 'Breakfast' }] },
    ]);
    return list.id;
  }

  it('is Grouped by default: library order, orphan groups, Other last, no handles', async () => {
    await mountBuild(await seedGrouped());

    expect(headings()).toEqual(['Breakfast', 'Dinner', 'Zebra', copy.otherGroup]);
    expect(rowNames()).toEqual(['Oats', 'Rice', 'Lemons', 'Batteries']);
    expect(document.querySelectorAll('main ul.list-items__card')).toHaveLength(4);
    expect(document.querySelector('.drag-handle')).toBeNull();
  });

  it('shows one card with Reorder handles in Flat view and stores the choice', async () => {
    await mountBuild(await seedGrouped());

    buttonNamed(copy.viewFlat)?.click();
    await settle();

    expect(headings()).toEqual([]);
    expect(rowNames()).toEqual(['Batteries', 'Rice', 'Lemons', 'Oats']);
    expect(buttonNamed(copy.reorderHandle('Rice'))).toBeDefined();
    expect(await getMeta('listView')).toBe('flat');
  });

  it('saves the new order after a keyboard move in Flat view', async () => {
    const id = await seedGrouped();
    await mountBuild(id);
    buttonNamed(copy.viewFlat)?.click();
    await settle();
    const handle = buttonNamed(copy.reorderHandle('Batteries'));

    const press = (key: string): void => {
      handle?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    };
    press(' ');
    await flushPromises();
    press('ArrowDown');
    await flushPromises();
    press(' ');
    await settle();

    expect((await listsRepo.getListItems(id)).map((item) => item.name)).toEqual([
      'Rice',
      'Batteries',
      'Lemons',
      'Oats',
    ]);
  });

  it('names the view toggle "List view" and shows it only with items', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Rice' }]);
    await mountBuild(list.id);

    expect(document.querySelector('[role="radiogroup"]')?.getAttribute('aria-label')).toBe(
      copy.listViewLabel,
    );
  });
});
