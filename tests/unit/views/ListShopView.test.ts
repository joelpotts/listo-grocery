import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';
import type { Router } from 'vue-router';

import App from '@/App.vue';
import { resetClock } from '@/db/clock';
import * as listsRepo from '@/db/listsRepo';
import { setMeta } from '@/db/metaRepo';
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
    setChecked: vi.fn(actual.setChecked),
  };
});

vi.mock('@/composables/useWakeLock', () => ({
  useWakeLock: () => ({ isActive: { value: false } }),
}));

const PHONE_WIDTH_PX = 360;
const WIDE_WIDTH_PX = 1280;
const START_MS = new Date('2026-12-09T12:00:00').getTime();

type Wrapper = ReturnType<typeof mount>;

let wrapper: Wrapper | undefined;
let router: Router;

async function openShop(id: string, widthPx = PHONE_WIDTH_PX): Promise<void> {
  mockViewport(widthPx);
  router = createRouter({ history: createWebHistory(), routes });
  await router.push(`/lists/${id}/shop`);
  wrapper = mount(App, { global: { plugins: [createPinia(), router] }, attachTo: document.body });
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 40));
  await flushPromises();
}

async function mountShop(id: string, widthPx = PHONE_WIDTH_PX): Promise<void> {
  await openShop(id, widthPx);
  await vi.waitFor(() =>
    expect(document.querySelector('.shop')?.childElementCount).toBeGreaterThan(0),
  );
  await settle();
}

function rowButton(name: string): HTMLButtonElement {
  const button = Array.from(document.body.querySelectorAll<HTMLButtonElement>('.shop-row')).find(
    (candidate) => candidate.querySelector('.shop-row__name')?.textContent === name,
  );
  if (button === undefined) {
    throw new Error(`no row ${name}`);
  }
  return button;
}

function names(selector: string): string[] {
  return Array.from(document.body.querySelectorAll(`${selector} .shop-row__name`)).map(
    (element) => element.textContent,
  );
}

const cartNames = (): string[] => names('.shop-list__card--cart');
const openNames = (): string[] => names('.shop-list__card:not(.shop-list__card--cart)');

function headings(): string[] {
  return Array.from(document.body.querySelectorAll('main h2')).map((heading) =>
    heading.textContent.trim(),
  );
}

function progressText(): string {
  return document.querySelector('[aria-live="polite"]')?.textContent.trim() ?? '';
}

function buttonNamed(name: string): HTMLButtonElement | undefined {
  return Array.from(document.body.querySelectorAll('button')).find(
    (button) => button.textContent.trim() === name,
  );
}

function toastText(): string {
  return document.body.querySelector('[role="status"]')?.textContent.trim() ?? '';
}

beforeEach(async () => {
  await resetDb();
  history.replaceState(null, '', '/');
  vi.mocked(listsRepo.archiveList).mockClear();
  vi.mocked(listsRepo.setChecked).mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = '';
  resetClock();
  vi.unstubAllGlobals();
});

describe('ListShopView states', () => {
  it('renders nothing inside main while loading', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Rice' }]);

    await openShop(list.id);

    expect(document.querySelector('.shop')?.childElementCount).toBe(0);
    expect(document.querySelector('main h1')).toBeNull();
    expect(router.currentRoute.value.path).toBe(`/lists/${list.id}/shop`);
  });

  it('says the list no longer exists for an unknown id', async () => {
    await mountShop('missing-id');

    expect(document.querySelector('main h1')?.textContent).toBe(copy.listMissing);
    expect(
      Array.from(document.querySelectorAll('main a'))
        .find((link) => link.textContent.trim() === copy.goToLists)
        ?.getAttribute('href'),
    ).toBe('/');
  });

  it('redirects an archived list to build mode', async () => {
    const { list } = await seedList('Old', [{ name: 'Rice' }], { status: 'archived' });

    await openShop(list.id);

    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(`/lists/${list.id}`));
  });

  it('redirects an active list without items to build mode', async () => {
    const { list } = await seedList('Party', []);

    await openShop(list.id);

    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(`/lists/${list.id}`));
  });

  it.each([PHONE_WIDTH_PX, 800, WIDE_WIDTH_PX])(
    'has no Menu button and no navbar at %i px',
    async (widthPx) => {
      const { list } = await seedList('Weekly', [{ name: 'Rice' }]);

      await mountShop(list.id, widthPx);

      expect(document.querySelector('main h1')?.textContent).toBe('Weekly');
      expect(document.querySelector('button[aria-label="Menu"]')).toBeNull();
      expect(document.querySelector('nav')).toBeNull();
      expect(document.querySelector('.page-header__back')?.textContent.trim()).toBe(copy.editList);
      expect(document.querySelector('.page-header__back')?.getAttribute('href')).toBe(
        `/lists/${list.id}`,
      );
    },
  );
});

describe('ListShopView rows', () => {
  it('ticks into In cart and unticks back to its place', async () => {
    const { list } = await seedList('Weekly', [
      { name: 'Rice' },
      { name: 'Milk' },
      { name: 'Eggs' },
    ]);
    await mountShop(list.id);

    rowButton('Milk').click();
    await settle();

    expect(cartNames()).toEqual(['Milk']);
    expect(openNames()).toEqual(['Rice', 'Eggs']);
    expect(headings()).toContain(copy.inCartHeading);
    expect(rowButton('Milk').getAttribute('aria-pressed')).toBe('true');

    rowButton('Milk').click();
    await settle();

    expect(cartNames()).toEqual([]);
    expect(openNames()).toEqual(['Rice', 'Milk', 'Eggs']);
    expect(headings()).not.toContain(copy.inCartHeading);
    expect(rowButton('Milk').getAttribute('aria-pressed')).toBe('false');
  });

  it('calls setChecked synchronously in the click handler, before any timer', async () => {
    const { list, items } = await seedList('Weekly', [{ name: 'Rice' }]);
    await mountShop(list.id);
    vi.useFakeTimers();

    rowButton('Rice').click();

    expect(listsRepo.setChecked).toHaveBeenCalledExactlyOnceWith(items[0]?.id, true);
  });

  it('lists the most recently ticked first', async () => {
    const clock = fixedClock(START_MS);
    const { list } = await seedList('Weekly', [
      { name: 'Rice' },
      { name: 'Milk' },
      { name: 'Eggs' },
    ]);
    await mountShop(list.id);

    for (const name of ['Rice', 'Milk', 'Eggs']) {
      rowButton(name).click();
      await settle();
      clock.advance(1);
    }

    expect(cartNames()).toEqual(['Eggs', 'Milk', 'Rice']);
  });

  it('keeps focus on the same item after a keyboard tick and untick', async () => {
    const { list, items } = await seedList('Weekly', [{ name: 'Rice' }, { name: 'Milk' }]);
    await mountShop(list.id);
    const milkId = items[1]?.id;
    rowButton('Milk').focus();

    // A keyboard activation is a click without a pointer position (detail 0).
    rowButton('Milk').click();
    await settle();

    expect(document.activeElement).toBe(rowButton('Milk'));
    expect(document.activeElement?.closest('.shop-list__card--cart')).not.toBeNull();
    expect(document.activeElement?.getAttribute('data-shop-item')).toBe(milkId);

    rowButton('Milk').click();
    await settle();

    expect(document.activeElement).toBe(rowButton('Milk'));
    expect(document.activeElement?.closest('.shop-list__card--cart')).toBeNull();
  });

  it('does not move focus for a pointer tap', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Rice' }, { name: 'Milk' }]);
    await mountShop(list.id);

    rowButton('Milk').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    await settle();

    expect(document.activeElement).not.toBe(rowButton('Milk'));
  });

  it('shows ×2 for 2 and 99 but not for 1, and the note', async () => {
    const { list } = await seedList('Weekly', [
      { name: 'Rice', quantity: 2, note: 'Basmati' },
      { name: 'Milk', quantity: 99 },
      { name: 'Eggs', quantity: 1 },
    ]);
    await mountShop(list.id);

    expect(rowButton('Rice').textContent).toContain('×2');
    expect(rowButton('Rice').textContent).toContain('Basmati');
    expect(rowButton('Milk').textContent).toContain('×99');
    expect(rowButton('Eggs').textContent).not.toContain('×');
    for (const row of document.querySelectorAll('.shop-row')) {
      expect(row.tagName).toBe('BUTTON');
      expect(row.getAttribute('aria-pressed')).toBe('false');
    }
  });
});

describe('ListShopView grouping', () => {
  async function seedGrouped(): Promise<string> {
    await seedLibrary({ Dairy: ['Milk'], Bakery: ['Bread'] });
    const sources = (sectionName: string) => [{ sectionName }];
    const { list } = await seedList('Weekly', [
      { name: 'Bread', sources: sources('Bakery') },
      { name: 'Milk', sources: sources('Dairy') },
      { name: 'Tape' },
    ]);
    return list.id;
  }

  it('Grouped shows group headings for unticked items; In cart stays one flat group', async () => {
    await mountShop(await seedGrouped());

    rowButton('Milk').click();
    await settle();

    expect(headings()).toEqual(['Bakery', 'Other', copy.inCartHeading]);
    expect(cartNames()).toEqual(['Milk']);
  });

  it('Flat shows one card in order without headings', async () => {
    await setMeta('listView', 'flat');
    await mountShop(await seedGrouped());

    rowButton('Milk').click();
    await settle();

    expect(headings()).toEqual([copy.inCartHeading]);
    expect(openNames()).toEqual(['Bread', 'Tape']);
  });
});

describe('ListShopView progress and finishing', () => {
  it.each([
    { ticked: 0, text: '0 of 6' },
    { ticked: 1, text: '1 of 6' },
    { ticked: 6, text: '6 of 6' },
  ])('reads "$text" in a polite live region', async ({ ticked, text }) => {
    const { list } = await seedList(
      'Weekly',
      Array.from({ length: 6 }, (_, index) => ({ name: `Item ${index}`, checked: index < ticked })),
    );

    await mountShop(list.id);

    expect(progressText()).toBe(text);
    expect(document.querySelector('.shop__bar')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('shows the sentence and a primary button when everything is ticked, and does not archive', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Rice' }, { name: 'Milk' }]);
    await mountShop(list.id);
    expect(buttonNamed(copy.finishArchive)?.className).toContain('secondary');

    rowButton('Rice').click();
    await settle();
    rowButton('Milk').click();
    await settle();

    expect(document.body.textContent).toContain(copy.everythingInCart);
    expect(buttonNamed(copy.finishArchive)?.className).toContain('primary');
    expect((await listsRepo.getList(list.id))?.status).toBe('active');
    expect(listsRepo.archiveList).not.toHaveBeenCalled();
  });

  it.each([
    { unticked: 3, message: '3 items not ticked. Archive anyway?' },
    { unticked: 1, message: '1 item not ticked. Archive anyway?' },
  ])('asks "$message" with focus on Cancel', async ({ unticked, message }) => {
    const { list } = await seedList(
      'Weekly',
      Array.from({ length: unticked + 1 }, (_, index) => ({
        name: `Item ${index}`,
        checked: index === unticked,
      })),
    );
    await mountShop(list.id);

    buttonNamed(copy.finishArchive)?.click();

    await vi.waitFor(() => expect(document.querySelector('[role="alertdialog"]')).not.toBeNull());
    const dialog = document.querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain(message);
    expect(document.activeElement?.textContent.trim()).toBe(copy.cancel);
  });

  it('Cancel keeps the list active', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Rice' }]);
    await mountShop(list.id);
    buttonNamed(copy.finishArchive)?.click();
    await vi.waitFor(() => expect(document.querySelector('[role="alertdialog"]')).not.toBeNull());

    buttonNamed(copy.cancel)?.click();
    await settle();

    expect((await listsRepo.getList(list.id))?.status).toBe('active');
    expect(router.currentRoute.value.path).toBe(`/lists/${list.id}/shop`);
  });

  it('Archive leaves the screen first, offers Undo, and Undo restores ticks and position', async () => {
    await seedList('First', []);
    const { list } = await seedList('Second', [{ name: 'Rice', checked: true }, { name: 'Milk' }]);
    await seedList('Third', []);
    await mountShop(list.id);
    const calls: string[] = [];
    const replace = router.replace.bind(router);
    vi.spyOn(router, 'replace').mockImplementation((to) => {
      calls.push('replace');
      return replace(to);
    });
    const archiveActual = await vi.importActual<typeof import('@/db/listsRepo')>('@/db/listsRepo');
    vi.mocked(listsRepo.archiveList).mockImplementationOnce((id) => {
      calls.push('archive');
      return archiveActual.archiveList(id);
    });
    buttonNamed(copy.finishArchive)?.click();
    await vi.waitFor(() => expect(document.querySelector('[role="alertdialog"]')).not.toBeNull());

    buttonNamed(copy.menuArchive)?.click();

    await vi.waitFor(() => expect(toastText()).toContain(copy.listArchived));
    expect(calls).toEqual(['replace', 'archive']);
    expect(router.currentRoute.value.path).toBe('/');
    expect((await listsRepo.getActiveLists()).map((item) => item.name)).toEqual(['First', 'Third']);

    buttonNamed(copy.undo)?.click();
    await settle();

    expect((await listsRepo.getActiveLists()).map((item) => item.name)).toEqual([
      'First',
      'Second',
      'Third',
    ]);
    const restored = await listsRepo.getListItems(list.id);
    expect(restored.map((item) => [item.name, item.checked])).toEqual([
      ['Rice', true],
      ['Milk', false],
    ]);
  });

  it('does nothing when the list was archived elsewhere while the dialog was open', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Rice' }]);
    await mountShop(list.id);
    buttonNamed(copy.finishArchive)?.click();
    await vi.waitFor(() => expect(document.querySelector('[role="alertdialog"]')).not.toBeNull());
    const archiveActual = await vi.importActual<typeof import('@/db/listsRepo')>('@/db/listsRepo');
    const replace = vi.spyOn(router, 'replace');
    await archiveActual.archiveList(list.id);
    await settle();
    replace.mockClear();
    vi.mocked(listsRepo.archiveList).mockClear();

    // The route table's redirect may already have left; a still-open dialog must do nothing.
    buttonNamed(copy.menuArchive)?.click();
    await settle();

    expect(listsRepo.archiveList).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalledWith('/');
  });
});
