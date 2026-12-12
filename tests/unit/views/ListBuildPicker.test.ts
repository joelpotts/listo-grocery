import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';
import type { Router } from 'vue-router';

import App from '@/App.vue';
import { resetClock } from '@/db/clock';
import { copy } from '@/domain/copy';
import { routes } from '@/router';
import { usePickerStore } from '@/stores/picker';
import { seedLibrary, seedList } from '../helpers/builders';
import { fixedClock, resetDb } from '../helpers/db';
import { mockViewport } from '../components/mockMatchMedia';
import type { MockedViewport } from '../components/mockMatchMedia';

const PHONE_WIDTH_PX = 390;
const SMALL_PHONE_WIDTH_PX = 360;
const WIDE_WIDTH_PX = 1280;

type Wrapper = ReturnType<typeof mount>;

let wrapper: Wrapper | undefined;
let router: Router;
let viewport: MockedViewport;
let picker: ReturnType<typeof usePickerStore>;

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 40));
  await flushPromises();
}

async function mountBuild(id: string, widthPx = PHONE_WIDTH_PX): Promise<void> {
  viewport = mockViewport(widthPx);
  router = createRouter({ history: createWebHistory(), routes });
  await router.push(`/lists/${id}`);
  const pinia = createPinia();
  wrapper = mount(App, { global: { plugins: [pinia, router] }, attachTo: document.body });
  picker = usePickerStore(pinia);
  await vi.waitFor(() =>
    expect(document.querySelector('.list-build__list')?.childElementCount).toBeGreaterThan(0),
  );
  await settle();
}

function libraryButton(): HTMLButtonElement {
  const button = Array.from(document.body.querySelectorAll<HTMLButtonElement>('button')).find(
    (candidate) =>
      candidate.textContent.trim() === copy.addFromLibrary &&
      candidate.closest('.list-build__add-row') !== null,
  );
  if (button === undefined) {
    throw new Error('no Add from library button');
  }
  return button;
}

function buttonNamed(name: string, root: ParentNode = document.body): HTMLButtonElement {
  const button = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(
    (candidate) =>
      candidate.getAttribute('aria-label') === name || candidate.textContent.trim() === name,
  );
  if (button === undefined) {
    throw new Error(`no button ${name}`);
  }
  return button;
}

function searchBox(): HTMLInputElement | null {
  return document.body.querySelector('input[type="search"]');
}

async function click(button: HTMLElement): Promise<void> {
  button.click();
  await settle();
}

function pressEscape(): void {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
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

describe('ListBuildView picker below 1024 px', () => {
  it('opens a full-screen sheet from the header button and closes it with Done, returning focus', async () => {
    await seedLibrary({ Dinner: ['Rice'] });
    const { list } = await seedList('Weekly', [{ name: 'Salt' }]);
    await mountBuild(list.id);
    const button = libraryButton();
    expect(button.hasAttribute('aria-pressed')).toBe(false);
    button.focus();

    await click(button);
    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog?.textContent).toContain(copy.addFromLibrary);
    expect(searchBox()).not.toBeNull();

    await click(buttonNamed(copy.done, dialog as ParentNode));
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('closes on Escape and returns focus to the button', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Salt' }]);
    await mountBuild(list.id);
    const button = libraryButton();
    button.focus();
    await click(button);

    pressEscape();
    await settle();

    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('closes on a route change', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Salt' }]);
    await mountBuild(list.id);
    await click(libraryButton());

    await router.push({ path: `/lists/${list.id}`, query: { x: '1' } });
    await settle();

    expect(picker.isSheetOpen).toBe(false);
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  });

  it('turns the open sheet into the column when the window grows to 1024 px', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Salt' }]);
    await mountBuild(list.id);
    await click(libraryButton());

    viewport.setWidth(1024);
    await settle();

    expect(picker.isSheetOpen).toBe(false);
    expect(picker.isColumnOpen).toBe(true);
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(document.body.querySelector('aside h2')?.textContent).toBe(copy.addFromLibrary);
  });

  it('opens the sheet from the empty state button', async () => {
    const { list } = await seedList('Party', []);
    await mountBuild(list.id);

    await click(buttonNamed(copy.addFromLibrary, document.querySelector('.empty-state')!));

    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
  });

  it('shows the button icon from 390 px and drops it at 360 px', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Salt' }]);
    await mountBuild(list.id, PHONE_WIDTH_PX);
    expect(libraryButton().querySelector('svg')).not.toBeNull();
    wrapper?.unmount();
    document.body.innerHTML = '';

    await mountBuild(list.id, SMALL_PHONE_WIDTH_PX);

    expect(libraryButton().querySelector('svg')).toBeNull();
  });
});

describe('ListBuildView picker from 1024 px', () => {
  it('has the column open on arrival with Add from library pressed', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Salt' }]);

    await mountBuild(list.id, WIDE_WIDTH_PX);

    expect(libraryButton().getAttribute('aria-pressed')).toBe('true');
    expect(document.body.querySelector('aside h2')?.textContent).toBe(copy.addFromLibrary);
    expect(document.querySelector('.list-build__list')?.hasAttribute('data-toast-anchor')).toBe(
      true,
    );
  });

  it('hides the column with ×, focuses the button, and the button brings it back to the search box', async () => {
    const { list } = await seedList('Weekly', [{ name: 'Salt' }]);
    await mountBuild(list.id, WIDE_WIDTH_PX);

    await click(buttonNamed(copy.close, document.querySelector('aside') as ParentNode));

    expect(document.body.querySelector('aside')).toBeNull();
    expect(libraryButton().getAttribute('aria-pressed')).toBe('false');
    expect(document.activeElement).toBe(libraryButton());

    await click(libraryButton());

    expect(libraryButton().getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe(searchBox());
  });

  it('stays hidden when another list is opened in the same session', async () => {
    const first = (await seedList('First', [{ name: 'Salt' }])).list;
    const second = (await seedList('Second', [{ name: 'Salt' }])).list;
    await mountBuild(first.id, WIDE_WIDTH_PX);
    await click(buttonNamed(copy.close, document.querySelector('aside') as ParentNode));

    await router.push(`/lists/${second.id}`);
    await settle();

    expect(document.body.querySelector('aside')).toBeNull();
    expect(libraryButton().getAttribute('aria-pressed')).toBe('false');
  });

  it('moves focus to the search box from the empty state button when the column is open', async () => {
    const { list } = await seedList('Party', []);
    await mountBuild(list.id, WIDE_WIDTH_PX);

    await click(buttonNamed(copy.addFromLibrary, document.querySelector('.empty-state')!));

    expect(document.activeElement).toBe(searchBox());
  });
});
