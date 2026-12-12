import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/App.vue';
import { db } from '@/db/schema';
import { copy } from '@/domain/copy';
import { routes } from '@/router';
import { useToastStore } from '@/stores/toast';
import { seedLibrary } from '../helpers/builders';
import { resetDb } from '../helpers/db';
import { mockViewport } from '../components/mockMatchMedia';

const PHONE_PX = 390;
const WIDE_PX = 1280;

let router: ReturnType<typeof createRouter>;
let wrapper: VueWrapper | undefined;

async function mountLibrary(path: string, widthPx = PHONE_PX): Promise<VueWrapper> {
  mockViewport(widthPx);
  router = createRouter({ history: createMemoryHistory(), routes });
  await router.push(path);
  wrapper = mount(App, {
    global: { plugins: [createPinia(), router] },
    attachTo: document.body,
  });
  await flushPromises();
  return wrapper;
}

/** Waits for the live query's first emission. */
async function untilLoaded(): Promise<void> {
  await vi.waitFor(() => expect(document.querySelector('h1')).not.toBeNull());
  await vi.waitFor(() =>
    expect(
      document.querySelector('.sections-screen__card, .empty-state') !== null ||
        document.querySelector('.library-layout__content') !== null,
    ).toBe(true),
  );
}

function rowNames(): string[] {
  return Array.from(document.querySelectorAll('.section-row__name')).map(
    (element) => element.textContent ?? '',
  );
}

function rowLink(name: string): HTMLAnchorElement {
  const link = Array.from(document.querySelectorAll<HTMLAnchorElement>('.section-row__link')).find(
    (candidate) => candidate.querySelector('.section-row__name')?.textContent === name,
  );
  if (link === undefined) {
    throw new Error(`no row for ${name}`);
  }
  return link;
}

function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(document.querySelectorAll('button')).find(
    (candidate) => (candidate.getAttribute('aria-label') ?? candidate.textContent?.trim()) === name,
  );
  if (button === undefined) {
    throw new Error(`no button named ${name}`);
  }
  return button;
}

async function chooseMenuItem(section: string, item: string): Promise<void> {
  buttonNamed(copy.moreActionsFor(section)).click();
  await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());
  const entry = Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
    (candidate) => candidate.textContent?.trim() === item,
  );
  entry?.click();
  await flushPromises();
}

beforeEach(async () => {
  document.body.innerHTML = '';
  await resetDb();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  vi.unstubAllGlobals();
});

describe('LibraryView', () => {
  it('lists sections in order with name, one-line note and count', async () => {
    await seedLibrary({
      Breakfast: ['Oats', 'Jam', 'Tea'],
      Dinner: { Risotto: ['Rice'] },
      Garden: [],
    });
    const dinner = (await db.sections.toArray()).find((section) => section.name === 'Dinner');
    await db.sections.update(dinner?.id ?? '', { note: 'Weeknight meals' });

    await mountLibrary('/library');
    await untilLoaded();
    await vi.waitFor(() => expect(rowNames()).toEqual(['Breakfast', 'Dinner', 'Garden']));

    expect(document.querySelectorAll('.section-row__note')).toHaveLength(1);
    expect(document.querySelector('.section-row__note')?.textContent).toBe('Weeknight meals');
    expect(
      Array.from(document.querySelectorAll('.section-row__count')).map((el) => el.textContent),
    ).toEqual(['3 items', '1 item', 'No items']);
    expect(buttonNamed('Reorder Dinner')).toBeDefined();
    expect(buttonNamed('More actions for Dinner')).toBeDefined();
  });

  it('renders neither the card nor the empty state before the first emission', async () => {
    mockViewport(PHONE_PX);
    router = createRouter({ history: createMemoryHistory(), routes });
    await router.push('/library');
    wrapper = mount(App, {
      global: { plugins: [createPinia(), router] },
      attachTo: document.body,
    });
    await vi.waitFor(() => expect(document.querySelector('h1')).not.toBeNull());

    // The live query has not answered yet: Dexie resolves on a later task.
    expect(document.querySelector('.sections-screen__card')).toBeNull();
    expect(document.querySelector('.empty-state')).toBeNull();
    await untilLoaded();
    expect(document.querySelector('.empty-state')).not.toBeNull();
  });

  it('shows the empty state with Add section, no bottom bar and no Sort A-Z', async () => {
    await mountLibrary('/library');
    await untilLoaded();

    expect(document.body.textContent).toContain(copy.libraryEmpty);
    expect(buttonNamed(copy.addSection).closest('.bottom-bar')).toBeNull();
    expect(document.querySelectorAll('.bottom-bar')).toHaveLength(0);
    expect(document.body.textContent).not.toContain(copy.sortAZ);
  });

  it('puts + Section in the bottom bar below 1024 px', async () => {
    await seedLibrary({ Breakfast: [] });
    await mountLibrary('/library');
    await untilLoaded();

    expect(buttonNamed(copy.addSection).closest('.bottom-bar')).not.toBeNull();
  });

  it('sorts A-Z without a toast, disabled with fewer than two sections', async () => {
    await seedLibrary({ Dinner: [] });
    await mountLibrary('/library');
    await untilLoaded();
    expect(buttonNamed(copy.sortAZ).disabled).toBe(true);

    await seedLibrary({ Breakfast: [], Cleaning: [] });
    await vi.waitFor(() => expect(buttonNamed(copy.sortAZ).disabled).toBe(false));
    buttonNamed(copy.sortAZ).click();

    await vi.waitFor(() => expect(rowNames()).toEqual(['Breakfast', 'Cleaning', 'Dinner']));
    expect(useToastStore().current).toBeNull();
  });

  it('disables Move up on the first row and Move down on the last, and moves a section', async () => {
    await seedLibrary({ Breakfast: [], Dinner: [], Cleaning: [] });
    await mountLibrary('/library');
    await untilLoaded();
    await vi.waitFor(() => expect(rowNames()).toHaveLength(3));

    buttonNamed(copy.moreActionsFor('Breakfast')).click();
    await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());
    const first = Array.from(document.querySelectorAll('[role="menuitem"]'));
    expect(
      first.find((el) => el.textContent?.trim() === 'Move up')?.getAttribute('aria-disabled'),
    ).toBe('true');
    document.body.click();
    await flushPromises();

    await chooseMenuItem('Cleaning', copy.moveUp);
    await vi.waitFor(() => expect(rowNames()).toEqual(['Breakfast', 'Cleaning', 'Dinner']));
    buttonNamed(copy.moreActionsFor('Dinner')).click();
    await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());
    const last = Array.from(document.querySelectorAll('[role="menuitem"]'));
    expect(
      last.find((el) => el.textContent?.trim() === 'Move down')?.getAttribute('aria-disabled'),
    ).toBe('true');
  });

  it('sorts a section’s items A-Z from its menu', async () => {
    const { sections } = await seedLibrary({ Breakfast: ['Oats', 'Jam'] });
    await mountLibrary('/library');
    await untilLoaded();
    await vi.waitFor(() => expect(rowNames()).toEqual(['Breakfast']));

    await chooseMenuItem('Breakfast', copy.sortItemsAZ);

    const items = await db.items
      .where('sectionId')
      .equals(sections.Breakfast?.id ?? '')
      .sortBy('order');
    expect(items.map((item) => item.name)).toEqual(['Jam', 'Oats']);
  });

  it('deletes with a confirmation, focuses the next row, and Undo restores it with focus', async () => {
    const { sections } = await seedLibrary({
      Breakfast: ['Oats'],
      Dinner: { Risotto: ['Rice', 'Stock'], Pasta: ['Spaghetti'] },
      Garden: [],
    });
    await mountLibrary('/library');
    await untilLoaded();
    await vi.waitFor(() => expect(rowNames()).toHaveLength(3));

    await chooseMenuItem('Dinner', copy.delete);
    await vi.waitFor(() => expect(document.querySelector('[role="alertdialog"]')).not.toBeNull());
    expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain(
      'Delete Dinner and its 2 subsections and 3 items?',
    );
    buttonNamed(copy.delete).click();

    await vi.waitFor(() => expect(rowNames()).toEqual(['Breakfast', 'Garden']));
    await vi.waitFor(() => expect(document.activeElement).toBe(rowLink('Garden')));
    expect(useToastStore().current?.message).toBe('Deleted Dinner');

    await useToastStore().current?.action?.run();
    await vi.waitFor(() => expect(rowNames()).toEqual(['Breakfast', 'Dinner', 'Garden']));
    await vi.waitFor(() => expect(document.activeElement).toBe(rowLink('Dinner')));
    expect(
      await db.subsections
        .where('sectionId')
        .equals(sections.Dinner?.id ?? '')
        .count(),
    ).toBe(2);
    expect(
      await db.items
        .where('sectionId')
        .equals(sections.Dinner?.id ?? '')
        .count(),
    ).toBe(3);
  });

  it('focuses the previous row after deleting the last, and the empty state button after the only one', async () => {
    await seedLibrary({ Breakfast: [], Garden: [] });
    await mountLibrary('/library');
    await untilLoaded();
    await vi.waitFor(() => expect(rowNames()).toHaveLength(2));

    await chooseMenuItem('Garden', copy.delete);
    await vi.waitFor(() => expect(rowNames()).toEqual(['Breakfast']));
    await vi.waitFor(() => expect(document.activeElement).toBe(rowLink('Breakfast')));

    await chooseMenuItem('Breakfast', copy.delete);
    await vi.waitFor(() => expect(document.querySelector('.empty-state')).not.toBeNull());
    await vi.waitFor(() => expect(document.activeElement).toBe(buttonNamed(copy.addSection)));
  });
});

describe('LibraryView master-detail', () => {
  it('shows the master column and the hint at /library from 1024 px', async () => {
    await seedLibrary({ Breakfast: [], Dinner: [] });
    await mountLibrary('/library', WIDE_PX);
    await untilLoaded();
    await vi.waitFor(() => expect(rowNames()).toHaveLength(2));

    expect(document.body.textContent).toContain(copy.chooseSection);
    expect(Array.from(document.querySelectorAll('h1')).map((el) => el.textContent?.trim())).toEqual(
      ['Library'],
    );
    expect(document.querySelectorAll('.bottom-bar')).toHaveLength(0);
    expect(buttonNamed(copy.sortAZ)).toBeDefined();
    expect(buttonNamed(copy.addSection)).toBeDefined();
  });

  it('marks the selected row and renders the child route in the detail column', async () => {
    const { sections } = await seedLibrary({ Breakfast: [], Dinner: [] });
    await mountLibrary(`/library/${sections.Dinner?.id}`, WIDE_PX);
    await vi.waitFor(() => expect(rowNames()).toHaveLength(2));

    expect(rowLink('Dinner').getAttribute('aria-current')).toBe('page');
    expect(rowLink('Breakfast').getAttribute('aria-current')).toBeNull();
    expect(rowLink('Dinner').closest('.section-row--current')).not.toBeNull();
    expect(document.querySelector('.library-layout__detail h2')).not.toBeNull();
    expect(document.querySelectorAll('h1')).toHaveLength(1);
    expect(document.body.textContent).not.toContain(copy.chooseSection);
  });

  it('shows only the empty state with no sections from 1024 px', async () => {
    await mountLibrary('/library', WIDE_PX);
    await untilLoaded();

    expect(document.querySelector('.library-layout__detail')).toBeNull();
    expect(document.body.textContent).not.toContain(copy.chooseSection);
    expect(document.body.textContent).toContain(copy.libraryEmpty);
  });

  it('shows only the child route below 1024 px', async () => {
    const { sections } = await seedLibrary({ Breakfast: [], Dinner: [] });
    await mountLibrary(`/library/${sections.Dinner?.id}`, 800);
    await flushPromises();

    expect(document.querySelector('.sections-screen')).toBeNull();
    expect(document.querySelectorAll('.section-row')).toHaveLength(0);
    await vi.waitFor(() =>
      expect(
        Array.from(document.querySelectorAll('h1')).map((el) => el.textContent?.trim()),
      ).toEqual(['Dinner']),
    );
  });

  it('replaces the route before deleting the selected section', async () => {
    const { sections } = await seedLibrary({ Breakfast: [], Dinner: [] });
    await mountLibrary(`/library/${sections.Dinner?.id}`, WIDE_PX);
    await vi.waitFor(() => expect(rowNames()).toHaveLength(2));
    const replace = vi.spyOn(router, 'replace');

    await chooseMenuItem('Dinner', copy.delete);

    await vi.waitFor(() => expect(rowNames()).toEqual(['Breakfast']));
    expect(replace).toHaveBeenCalledWith('/library');
    expect(router.currentRoute.value.fullPath).toBe('/library');
  });

  it('keeps the route when deleting a section that is not selected', async () => {
    const { sections } = await seedLibrary({ Breakfast: [], Dinner: [] });
    await mountLibrary(`/library/${sections.Dinner?.id}`, WIDE_PX);
    await vi.waitFor(() => expect(rowNames()).toHaveLength(2));
    const replace = vi.spyOn(router, 'replace');

    await chooseMenuItem('Breakfast', copy.delete);

    await vi.waitFor(() => expect(rowNames()).toEqual(['Dinner']));
    expect(replace).not.toHaveBeenCalled();
  });
});
