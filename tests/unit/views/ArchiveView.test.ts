import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';
import type { Router } from 'vue-router';

import App from '@/App.vue';
import { resetClock } from '@/db/clock';
import { getActiveLists, getArchivedLists, getListItems } from '@/db/listsRepo';
import { copy } from '@/domain/copy';
import { routes } from '@/router';
import { useToastStore } from '@/stores/toast';
import { seedList } from '../helpers/builders';
import { fixedClock, resetDb } from '../helpers/db';
import { mockViewport } from '../components/mockMatchMedia';

const PHONE_WIDTH_PX = 390;
const WIDE_WIDTH_PX = 1280;
const NOON_2_DEC_2026 = new Date('2026-12-02T12:00:00').getTime();
const NOON_9_DEC_2026 = new Date('2026-12-09T12:00:00').getTime();
const DAY_MS = 24 * 60 * 60 * 1000;

type Wrapper = ReturnType<typeof mount>;

let wrapper: Wrapper | undefined;
let router: Router;
let pinia: ReturnType<typeof createPinia>;

async function mountArchive(widthPx = PHONE_WIDTH_PX): Promise<void> {
  mockViewport(widthPx);
  router = createRouter({ history: createWebHistory(), routes });
  pinia = createPinia();
  await router.push('/archive');
  wrapper = mount(App, { global: { plugins: [pinia, router] }, attachTo: document.body });
  await vi.waitFor(() =>
    expect(document.querySelector('.archive-view__card, .empty-state')).not.toBeNull(),
  );
  await flushPromises();
}

function buttonNamed(name: string): HTMLButtonElement | undefined {
  return Array.from(document.body.querySelectorAll('button')).find(
    (button) => button.getAttribute('aria-label') === name || button.textContent.trim() === name,
  );
}

function rowLink(name: string): HTMLAnchorElement | undefined {
  return Array.from(document.body.querySelectorAll<HTMLAnchorElement>('main li a')).find((link) =>
    link.textContent.trim().startsWith(name),
  );
}

function rowNames(): string[] {
  return Array.from(document.body.querySelectorAll('.archive-row__name')).map((name) =>
    (name.textContent ?? '').trim(),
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

describe('ArchiveView rows', () => {
  it('lists archived lists newest first with an archived date and item count', async () => {
    const clock = fixedClock(NOON_2_DEC_2026);
    await seedList('Shopping 2 Dec', [{ name: 'Rice' }, { name: 'Beans' }], { status: 'archived' });
    clock.advance(DAY_MS);
    await seedList('Solo', [{ name: 'Tea' }], { status: 'archived' });
    clock.advance(DAY_MS);
    await seedList('Bare', [], { status: 'archived' });
    await seedList('Active one', [{ name: 'Jam' }]);
    await mountArchive();

    expect(rowNames()).toEqual(['Bare', 'Solo', 'Shopping 2 Dec']);
    const metas = Array.from(document.querySelectorAll('.archive-row__meta')).map((meta) =>
      meta.textContent.trim(),
    );
    expect(metas).toEqual([
      'Archived 4 Dec 2026 · No items',
      'Archived 3 Dec 2026 · 1 item',
      'Archived 2 Dec 2026 · 2 items',
    ]);
  });

  it('formats a twelve-item list as "12 items"', async () => {
    fixedClock(NOON_9_DEC_2026);
    const items = Array.from({ length: 12 }, (_, index) => ({ name: `Item ${index}` }));
    await seedList('Big', items, { status: 'archived' });
    await mountArchive();

    expect(document.querySelector('.archive-row__meta')?.textContent.trim()).toBe(
      'Archived 9 Dec 2026 · 12 items',
    );
  });

  it('gives each row link an accessible name with the meta line, linking to the list', async () => {
    fixedClock(NOON_2_DEC_2026);
    const { list } = await seedList('Shopping 2 Dec', [{ name: 'Rice' }, { name: 'Beans' }], {
      status: 'archived',
    });
    await mountArchive();

    const link = rowLink('Shopping 2 Dec');
    expect(
      Array.from(link?.children ?? [])
        .map((part) => (part.textContent ?? '').trim())
        .join(' '),
    ).toBe('Shopping 2 Dec Archived 2 Dec 2026 · 2 items');
    expect(link?.getAttribute('href')).toBe(`/lists/${list.id}`);
  });

  it('has no drag handles and Back goes to /', async () => {
    await seedList('Old', [], { status: 'archived' });
    await mountArchive(WIDE_WIDTH_PX);

    expect(document.querySelector('[aria-label^="Reorder"]')).toBeNull();
    expect(document.querySelector('.page-header__back')?.getAttribute('href')).toBe('/');
    expect(document.querySelector('main h1')?.textContent.trim()).toBe(copy.archiveTitle);
  });

  it('shows the empty message with no button when nothing is archived', async () => {
    await seedList('Active one', []);
    await mountArchive();

    expect(document.querySelector('.empty-state')?.textContent.trim()).toBe(copy.archiveEmpty);
    expect(document.querySelector('.empty-state button, .empty-state a')).toBeNull();
  });

  it('renders neither rows nor the empty state before the first query result', async () => {
    mockViewport(PHONE_WIDTH_PX);
    router = createRouter({ history: createWebHistory(), routes });
    await router.push('/archive');
    wrapper = mount(App, { global: { plugins: [createPinia(), router] }, attachTo: document.body });

    expect(document.body.textContent).not.toContain(copy.archiveEmpty);
    expect(document.body.querySelector('main li')).toBeNull();
  });

  it('offers Duplicate as new list, Restore and Delete in the row menu', async () => {
    await seedList('Old', [], { status: 'archived' });
    await mountArchive();

    buttonNamed(copy.moreActionsFor('Old'))?.click();
    await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());

    const labels = Array.from(document.querySelectorAll('[role="menuitem"]')).map((item) =>
      item.textContent.trim(),
    );
    expect(labels).toEqual([copy.duplicateAsNew, copy.restore, copy.delete]);
    expect(document.querySelector('[role="separator"]')).not.toBeNull();
  });
});

describe('ArchiveView actions', () => {
  it('Duplicate as new list opens the new unticked active list and toasts for 3 s', async () => {
    fixedClock(NOON_2_DEC_2026);
    await seedList('Shopping 2 Dec', [{ name: 'Rice', checked: true }], { status: 'archived' });
    await mountArchive();

    await chooseMenuItem('Shopping 2 Dec', copy.duplicateAsNew);
    await vi.waitFor(() => expect(router.currentRoute.value.path).toMatch(/^\/lists\/.+/));

    const [created] = await getActiveLists();
    expect(router.currentRoute.value.path).toBe(`/lists/${created?.id}`);
    expect(history.state).not.toHaveProperty('editName', true);
    expect(toastText()).toBe(copy.duplicatedToast('Shopping 2 Dec'));
    expect(useToastStore(pinia).current?.durationMs).toBe(3000);
    expect(created?.status).toBe('active');
    expect((await getListItems(created?.id ?? '')).every((item) => !item.checked)).toBe(true);
    expect(await getArchivedLists()).toHaveLength(1);
  });

  it('Restore toasts for 3 s without Undo, removes the row and moves focus to the next row', async () => {
    const clock = fixedClock(NOON_2_DEC_2026);
    await seedList('Oldest', [{ name: 'Rice', checked: true }], { status: 'archived' });
    clock.advance(DAY_MS);
    await seedList('Middle', [], { status: 'archived' });
    clock.advance(DAY_MS);
    await seedList('Newest', [], { status: 'archived' });
    await mountArchive();

    await chooseMenuItem('Middle', copy.restore);
    await vi.waitFor(() => expect(rowNames()).toEqual(['Newest', 'Oldest']));

    expect(toastText()).toBe(copy.restoredListToast('Middle'));
    expect(useToastStore(pinia).current?.action).toBeUndefined();
    expect(useToastStore(pinia).current?.durationMs).toBe(3000);
    expect(router.currentRoute.value.path).toBe('/archive');
    expect((await getActiveLists()).map((list) => list.name)).toEqual(['Middle']);
    await vi.waitFor(() => expect(document.activeElement).toBe(rowLink('Oldest')));
  });

  it('moves focus to the previous row when the last row goes away', async () => {
    const clock = fixedClock(NOON_2_DEC_2026);
    await seedList('Oldest', [], { status: 'archived' });
    clock.advance(DAY_MS);
    await seedList('Newest', [], { status: 'archived' });
    await mountArchive();

    await chooseMenuItem('Oldest', copy.restore);

    await vi.waitFor(() => expect(document.activeElement).toBe(rowLink('Newest')));
  });

  it('moves focus to the heading when the only row goes away', async () => {
    await seedList('Only', [], { status: 'archived' });
    await mountArchive();

    await chooseMenuItem('Only', copy.restore);

    await vi.waitFor(() =>
      expect(document.activeElement).toBe(document.querySelector('main h1, h1')),
    );
  });

  it('Delete with items asks first with focus on Cancel, then deletes with a 5 s Undo', async () => {
    fixedClock(NOON_2_DEC_2026);
    const { list } = await seedList(
      'Shopping 2 Dec',
      [{ name: 'Rice', checked: true }, { name: 'Beans' }],
      { status: 'archived' },
    );
    await seedList('Other', [], { status: 'archived' });
    await mountArchive();

    await chooseMenuItem('Shopping 2 Dec', copy.delete);

    expect(document.body.textContent).toContain('Delete Shopping 2 Dec and its 2 items?');
    await vi.waitFor(() => expect(document.activeElement?.textContent.trim()).toBe(copy.cancel));
    expect(await getArchivedLists()).toHaveLength(2);

    const confirm = Array.from(document.querySelectorAll('[role="alertdialog"] button')).find(
      (button) => button.textContent.trim() === copy.delete,
    );
    (confirm as HTMLElement).click();
    await vi.waitFor(() => expect(rowNames()).toEqual(['Other']));

    expect(toastText()).toContain(copy.deletedToast('Shopping 2 Dec'));
    expect(useToastStore(pinia).current?.durationMs).toBe(5000);
    await vi.waitFor(() => expect(document.activeElement).toBe(rowLink('Other')));

    buttonNamed(copy.undo)?.click();
    await vi.waitFor(() => expect(rowNames()).toContain('Shopping 2 Dec'));
    const restored = (await getArchivedLists()).find((candidate) => candidate.id === list.id);
    expect(restored?.status).toBe('archived');
    expect((await getListItems(list.id)).map((item) => [item.name, item.checked])).toEqual([
      ['Rice', true],
      ['Beans', false],
    ]);
  });

  it('asks "its 1 item" for a one-item list', async () => {
    await seedList('Solo', [{ name: 'Rice' }], { status: 'archived' });
    await mountArchive();

    await chooseMenuItem('Solo', copy.delete);

    expect(document.body.textContent).toContain('Delete Solo and its 1 item?');
  });

  it('Delete with no items deletes at once, moves focus to the heading and offers Undo', async () => {
    await seedList('Bare', [], { status: 'archived' });
    await mountArchive();

    await chooseMenuItem('Bare', copy.delete);
    await vi.waitFor(() => expect(document.querySelector('.empty-state')).not.toBeNull());

    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    expect(toastText()).toContain(copy.deletedToast('Bare'));
    expect(toastText()).toContain(copy.undo);
    await vi.waitFor(() => expect(document.activeElement?.tagName).toBe('H1'));
  });
});
