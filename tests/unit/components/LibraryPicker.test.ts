import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import type { Router } from 'vue-router';

import LibraryPicker from '@/components/lists/LibraryPicker.vue';
import { archiveList, getListItems } from '@/db/listsRepo';
import { copy } from '@/domain/copy';
import { usePickerStore } from '@/stores/picker';
import { useToastStore } from '@/stores/toast';
import { resetClock } from '@/db/clock';
import { seedLibrary, seedList } from '../helpers/builders';
import type { ListItemSeed } from '../helpers/builders';
import { fixedClock, resetDb } from '../helpers/db';
import { mockViewport } from './mockMatchMedia';

const WIDE_WIDTH_PX = 1280;
const PHONE_WIDTH_PX = 390;
const MAX_QUANTITY = 99;

type Wrapper = ReturnType<typeof mount>;

let wrapper: Wrapper | undefined;
let router: Router;
let picker: ReturnType<typeof usePickerStore>;

async function mountPicker(listId: string, options: { widthPx?: number } = {}): Promise<Wrapper> {
  mockViewport(options.widthPx ?? WIDE_WIDTH_PX);
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/library', component: { template: '<div />' } },
    ],
  });
  await router.push('/');
  const pinia = createPinia();
  wrapper = mount(LibraryPicker, {
    props: { listId },
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  });
  picker = usePickerStore(pinia);
  await settle();
  return wrapper;
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 40));
  await flushPromises();
}

function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(document.body.querySelectorAll('button')).find(
    (candidate) =>
      candidate.getAttribute('aria-label') === name || candidate.textContent.trim() === name,
  );
  if (button === undefined) {
    throw new Error(`no button ${name}`);
  }
  return button;
}

function toggleStarting(text: string): HTMLButtonElement {
  const toggle = Array.from(
    document.body.querySelectorAll<HTMLButtonElement>('.collapsible-row__toggle'),
  ).find((candidate) => candidate.textContent.trim().startsWith(text));
  if (toggle === undefined) {
    throw new Error(`no toggle ${text}`);
  }
  return toggle;
}

async function click(button: HTMLElement): Promise<void> {
  button.click();
  await settle();
}

async function typeQuery(text: string): Promise<void> {
  const input = document.body.querySelector<HTMLInputElement>('input[type="search"]');
  if (input === null) {
    throw new Error('no search box');
  }
  input.value = text;
  input.dispatchEvent(new Event('input'));
  await settle();
}

function toastText(): string {
  return useToastStore().current?.message ?? '';
}

async function seedStandard(onList: ListItemSeed[] = []): Promise<string> {
  await seedLibrary({
    Dinner: {
      '': ['Salt'],
      Risotto: ['Rice', 'Chicken stock', 'Parmesan'],
      Pasta: ['Spaghetti', 'Parmesan'],
      Empty: [],
    },
    Dairy: ['Crème fraîche'],
  });
  return (await seedList('Weekly', onList)).list.id;
}

beforeEach(async () => {
  await resetDb();
  fixedClock(1_800_000_000_000);
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = '';
  resetClock();
  vi.unstubAllGlobals();
});

describe('LibraryPicker accordion', () => {
  it('shows sections collapsed with counts, then direct items before subsections', async () => {
    await mountPicker(await seedStandard());

    // The name and the count are separated by a space, so the accessible name reads "Dinner 6 items".
    expect(toggleStarting('Dinner').textContent.replace(/\s+/g, ' ').trim()).toBe('Dinner 6 items');
    expect(toggleStarting('Dairy').textContent).toContain('1 item');
    expect(document.body.textContent).not.toContain('Salt');

    await click(toggleStarting('Dinner'));

    const text = document.body.textContent;
    expect(text.indexOf('Salt')).toBeLessThan(text.indexOf('Risotto'));
    expect(text.indexOf('Risotto')).toBeLessThan(text.indexOf('Pasta'));
    expect(document.body.textContent).not.toContain('Chicken stock');
    await click(toggleStarting('Risotto'));
    expect(document.body.textContent).toContain('Chicken stock');
  });

  it('puts a subsection Add outside its toggle and disables it when empty', async () => {
    await mountPicker(await seedStandard());
    await click(toggleStarting('Dinner'));

    const add = buttonNamed('Add Risotto');

    expect(add.closest('.collapsible-row__toggle')).toBeNull();
    expect(add.disabled).toBe(false);
    expect(buttonNamed('Add Empty').disabled).toBe(true);
  });

  it('marks an item on the list with its quantity and an accessible label', async () => {
    const listId = await seedStandard([{ name: 'Salt', quantity: 2 }]);
    await mountPicker(listId);
    await click(toggleStarting('Dinner'));

    const mark = document.body.querySelector('.picker-item-row__on-list');

    expect(mark?.textContent).toContain('✓ ×2');
    expect(mark?.textContent).toContain('On the list, quantity 2');
    expect(mark?.querySelector('[aria-hidden="true"]')?.textContent).toBe('✓ ×2');
  });
});

describe('LibraryPicker search', () => {
  it('lists both Parmesans with their paths', async () => {
    await mountPicker(await seedStandard());

    await typeQuery('parm');

    const rows = Array.from(document.body.querySelectorAll('.picker-item-row'));
    expect(rows.map((row) => row.querySelector('.picker-item-row__name')?.textContent)).toEqual([
      'Parmesan',
      'Parmesan',
    ]);
    expect(rows.map((row) => row.querySelector('.picker-item-row__detail')?.textContent)).toEqual([
      'Dinner › Risotto',
      'Dinner › Pasta',
    ]);
  });

  it('shows a direct item with its section as the path', async () => {
    await mountPicker(await seedStandard());

    await typeQuery('salt');

    expect(document.body.querySelector('.picker-item-row__detail')?.textContent).toBe('Dinner');
  });

  it('finds "Crème fraîche" with "creme"', async () => {
    await mountPicker(await seedStandard());

    await typeQuery('creme');

    expect(document.body.querySelector('.picker-item-row__name')?.textContent).toBe(
      'Crème fraîche',
    );
  });

  it('says nothing matches, with the trimmed query', async () => {
    await mountPicker(await seedStandard());

    await typeQuery('  xyz ');

    expect(document.body.textContent).toContain('Nothing in your library matches "xyz".');
  });

  it('restores the expanded rows when the search is cleared and focuses the box', async () => {
    await mountPicker(await seedStandard());
    await click(toggleStarting('Dinner'));
    await click(toggleStarting('Risotto'));
    await typeQuery('parm');

    await click(buttonNamed('Clear search'));

    expect(document.activeElement).toBe(document.body.querySelector('input[type="search"]'));
    expect(toggleStarting('Dinner').getAttribute('aria-expanded')).toBe('true');
    expect(toggleStarting('Risotto').getAttribute('aria-expanded')).toBe('true');
    expect(toggleStarting('Pasta').getAttribute('aria-expanded')).toBe('false');
    expect(document.body.textContent).toContain('Chicken stock');
  });
});

describe('LibraryPicker adding', () => {
  it('adds a new item with the "Added" toast and keeps focus on the button', async () => {
    const listId = await seedStandard();
    await mountPicker(listId);
    await typeQuery('rice');
    const add = buttonNamed('Add Rice');
    add.focus();

    await click(add);

    expect(toastText()).toBe('Added Rice');
    expect(useToastStore().current?.durationMs).toBe(3000);
    expect((await getListItems(listId)).map((item) => item.name)).toEqual(['Rice']);
    expect(document.activeElement).toBe(add);
  });

  it('merges with the +1 toast naming where it came from, and +1 raises the quantity', async () => {
    const listId = await seedStandard([
      { name: 'Parmesan', sources: [{ sectionName: 'Dinner', subsectionName: 'Risotto' }] },
    ]);
    await mountPicker(listId);
    await typeQuery('parm');

    await click(
      Array.from(
        document.body.querySelectorAll<HTMLButtonElement>('[aria-label="Add Parmesan"]'),
      )[1]!,
    );

    expect(toastText()).toBe('Parmesan is already on the list (from Risotto)');
    expect(useToastStore().current?.action?.label).toBe('+1');
    expect(useToastStore().current?.durationMs).toBe(5000);
    await useToastStore().current?.action?.run();
    expect((await getListItems(listId))[0]?.quantity).toBe(2);
  });

  it('merges without "(from …)" into an item added by hand', async () => {
    await mountPicker(await seedStandard([{ name: 'salt' }]));
    await typeQuery('salt');

    await click(buttonNamed('Add Salt'));

    expect(toastText()).toBe('salt is already on the list');
  });

  it('disables +1 at quantity 99', async () => {
    await mountPicker(await seedStandard([{ name: 'Salt', quantity: MAX_QUANTITY }]));
    await typeQuery('salt');

    await click(buttonNamed('Add Salt'));

    expect(useToastStore().current?.action?.disabled).toBe(true);
  });

  it.each([
    [
      '2 of 6 already there',
      ['Rice', 'Chicken stock'],
      'Added 1 from Risotto · 2 already on the list',
    ],
    ['none already there', [], 'Added 3 from Risotto'],
    [
      'all already there',
      ['Rice', 'Chicken stock', 'Parmesan'],
      'All 3 from Risotto are already on the list',
    ],
  ])('shows the subsection toast when %s', async (_label, existing, expected) => {
    const listId = await seedStandard(existing.map((name) => ({ name })));
    await mountPicker(listId);
    await click(toggleStarting('Dinner'));

    await click(buttonNamed('Add Risotto'));

    expect(toastText()).toBe(expected);
    expect(useToastStore().current?.action).toBeUndefined();
  });

  it('keeps the picker open and shows no toast when the list is archived', async () => {
    const listId = await seedStandard();
    await mountPicker(listId);
    await click(toggleStarting('Dinner'));
    await archiveList(listId);

    await click(buttonNamed('Add Risotto'));

    expect(toastText()).toBe('');
    expect(await getListItems(listId)).toEqual([]);
    expect(buttonNamed('Add Risotto')).toBeDefined();
  });
});

describe('LibraryPicker empty library', () => {
  it('shows the sentence, and Go to library closes the column and routes to /library', async () => {
    const { list } = await seedList('Weekly', []);
    await mountPicker(list.id);

    expect(document.body.textContent).toContain(
      'Your library is empty. Add sections in your Library.',
    );
    const link = Array.from(document.body.querySelectorAll('a')).find(
      (candidate) => candidate.textContent.trim() === copy.goToLibrary,
    );
    await click(link as HTMLElement);

    expect(picker.isColumnOpen).toBe(false);
    expect(router.currentRoute.value.path).toBe('/library');
  });
});

describe('LibraryPicker shape', () => {
  it('is a column with a Close button from 1024 px, and Close asks the view to dismiss', async () => {
    await mountPicker(await seedStandard());

    expect(document.body.querySelector('aside h2')?.textContent).toBe(copy.addFromLibrary);
    await click(buttonNamed('Close'));

    expect(wrapper?.emitted('dismiss')).toHaveLength(1);
  });

  it('is a full-screen sheet with Done below 1024 px, only once opened', async () => {
    await mountPicker(await seedStandard(), { widthPx: PHONE_WIDTH_PX });
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();

    picker.open();
    await settle();

    expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain(
      'Add from library',
    );
    await click(buttonNamed('Done'));
    expect(picker.isSheetOpen).toBe(false);
  });
});
