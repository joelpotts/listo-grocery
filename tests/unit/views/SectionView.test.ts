import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/App.vue';
import { getSectionTree } from '@/db/libraryRepo';
import { db } from '@/db/schema';
import { copy } from '@/domain/copy';
import { routes } from '@/router';
import { usePageHeaderStore } from '@/stores/pageHeader';
import { useToastStore } from '@/stores/toast';
import { seedLibrary } from '../helpers/builders';
import type { SeededLibrary } from '../helpers/builders';
import { resetDb } from '../helpers/db';
import { mockViewport } from '../components/mockMatchMedia';

const PHONE_PX = 390;
const WIDE_PX = 1280;

let router: ReturnType<typeof createRouter>;
let wrapper: VueWrapper | undefined;

async function mountSection(path: string, widthPx = PHONE_PX): Promise<void> {
  mockViewport(widthPx);
  router = createRouter({ history: createMemoryHistory(), routes });
  await router.push(path);
  wrapper = mount(App, {
    global: { plugins: [createPinia(), router] },
    attachTo: document.body,
  });
  await flushPromises();
}

async function seedDinner(): Promise<SeededLibrary> {
  return seedLibrary({
    Dinner: {
      '': ['Salt'],
      Risotto: ['Rice', 'Chicken stock', 'Parmesan'],
      Pasta: ['Spaghetti'],
    },
    Breakfast: ['Oats'],
  });
}

async function openDinner(library: SeededLibrary, widthPx = PHONE_PX): Promise<void> {
  await mountSection(`/library/${library.sections.Dinner?.id}`, widthPx);
  await vi.waitFor(() => expect(document.querySelector('.section-content')).not.toBeNull());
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

function addInput(name: string): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>(
    `input[id]:is([placeholder="${copy.addItemPlaceholder}"])`,
  );
  const labelled = Array.from(document.querySelectorAll('label')).find(
    (label) => label.textContent?.trim() === copy.addItemTo(name),
  );
  const target = document.getElementById(labelled?.getAttribute('for') ?? '') ?? input;
  if (!(target instanceof HTMLInputElement)) {
    throw new Error(`no add input for ${name}`);
  }
  return target;
}

async function typeAndEnter(input: HTMLInputElement, value: string): Promise<void> {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await settle();
}

async function expandSubsection(name: string): Promise<void> {
  const toggle = Array.from(
    document.querySelectorAll<HTMLButtonElement>('.collapsible-row__toggle'),
  ).find((candidate) => candidate.textContent?.trim().startsWith(name));
  toggle?.click();
  await flushPromises();
}

async function chooseMenuItem(menuOwner: string, item: string): Promise<void> {
  buttonNamed(copy.moreActionsFor(menuOwner)).click();
  await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());
  const entry = Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
    (candidate) => candidate.textContent?.trim() === item,
  );
  entry?.click();
  await flushPromises();
}

function itemNames(container: Element | null): string[] {
  return Array.from(container?.querySelectorAll('.library-item-row__name') ?? []).map(
    (element) => element.textContent ?? '',
  );
}

function toastMessages(): string[] {
  const message = useToastStore().current?.message;
  return message === undefined ? [] : [message];
}

/** Lets a repo write and the live query settle (fake-indexeddb answers on later tasks). */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 50));
  await flushPromises();
}

async function namesIn(sectionName: string, subsectionName?: string): Promise<string[]> {
  const section = (await db.sections.toArray()).find((candidate) => candidate.name === sectionName);
  const tree = await getSectionTree(section?.id ?? '');
  if (subsectionName === undefined) {
    return tree?.items.map((item) => item.name) ?? [];
  }
  return (
    tree?.subsections.find((subsection) => subsection.name === subsectionName)?.items ?? []
  ).map((item) => item.name);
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

describe('SectionView: rendering', () => {
  it('shows items, then collapsed subsections with their summaries', async () => {
    await openDinner(await seedDinner());

    const headings = Array.from(document.querySelectorAll('h2')).map((h) => h.textContent);
    expect(headings).toEqual(['Items', 'Subsections']);
    expect(itemNames(document.querySelector('.section-content__card'))).toEqual(['Salt']);
    const summaries = Array.from(document.querySelectorAll('.subsection-row__summary')).map(
      (element) => element.textContent?.trim(),
    );
    expect(summaries).toEqual(['Risotto · 3 items', 'Pasta · 1 item']);
    expect(
      document.querySelectorAll('.collapsible-row__toggle[aria-expanded="true"]'),
    ).toHaveLength(0);
    expect(buttonNamed('Reorder Risotto')).toBeDefined();
    expect(buttonNamed('Reorder Salt')).toBeDefined();
  });

  it('reads "No items" for an empty subsection', async () => {
    const library = await seedLibrary({ Dinner: { Pasta: [] } });
    await openDinner(library);

    expect(document.querySelector('.subsection-row__summary')?.textContent?.trim()).toBe(
      'Pasta · No items',
    );
  });

  it('shows the empty state and a focused add input, with no headings', async () => {
    const library = await seedLibrary({ Garden: [] });
    await mountSection(`/library/${library.sections.Garden?.id}`);

    await vi.waitFor(() => expect(document.body.textContent).toContain(copy.sectionEmpty));
    await vi.waitFor(() => expect(document.activeElement).toBe(addInput('Garden')));
    expect(document.querySelectorAll('.section-content h2')).toHaveLength(0);
  });

  it('shows the note in the header', async () => {
    const library = await seedDinner();
    await db.sections.update(library.sections.Dinner?.id ?? '', { note: 'Weeknight meals' });
    await openDinner(library);

    expect(document.body.textContent).toContain('Weeknight meals');
  });

  it('renders nothing before the first emission and MissingState for an unknown id', async () => {
    mockViewport(PHONE_PX);
    router = createRouter({ history: createMemoryHistory(), routes });
    await router.push('/library/nope');
    wrapper = mount(App, {
      global: { plugins: [createPinia(), router] },
      attachTo: document.body,
    });
    expect(document.body.textContent).not.toContain(copy.sectionMissing);

    await vi.waitFor(() => expect(document.body.textContent).toContain(copy.sectionMissing));
    expect(document.body.textContent).toContain(copy.goToLibrary);
  });

  it('collapses subsections when the section changes, and focuses only an empty arrival', async () => {
    const library = await seedLibrary({ Dinner: { Risotto: ['Rice'] }, Lunch: { Soup: ['Leek'] } });
    await openDinner(library);
    await expandSubsection('Risotto');
    expect(itemNames(document.body)).toContain('Rice');

    await router.push(`/library/${library.sections.Lunch?.id}`);
    await flushPromises();
    await vi.waitFor(() => expect(document.body.textContent).toContain('Soup'));
    expect(
      document.querySelectorAll('.collapsible-row__toggle[aria-expanded="true"]'),
    ).toHaveLength(0);
  });

  it('does not move focus when the section becomes empty while open', async () => {
    const library = await seedLibrary({ Garden: ['Spade'] });
    await mountSection(`/library/${library.sections.Garden?.id}`);
    await vi.waitFor(() => expect(document.querySelector('.library-item-row')).not.toBeNull());

    await db.items.clear();
    await vi.waitFor(() => expect(document.body.textContent).toContain(copy.sectionEmpty));
    expect(document.activeElement).not.toBe(addInput('Garden'));
  });
});

describe('SectionView: fast entry', () => {
  it('adds in order, clears the input and keeps focus', async () => {
    const library = await seedLibrary({ Dinner: ['Salt'] });
    await openDinner(library);
    const input = addInput('Dinner');
    input.focus();

    await typeAndEnter(input, 'Rice');
    await typeAndEnter(input, 'Pepper');

    expect(input.value).toBe('');
    expect(document.activeElement).toBe(input);
    await vi.waitFor(() =>
      expect(itemNames(document.querySelector('.section-content__card'))).toEqual([
        'Salt',
        'Rice',
        'Pepper',
      ]),
    );
  });

  it('keeps the text and shows a duplicate error that clears on the next edit', async () => {
    const library = await seedLibrary({ Dinner: ['Rice'] });
    await openDinner(library);
    const input = addInput('Dinner');

    await typeAndEnter(input, 'rice');

    expect(input.value).toBe('rice');
    expect(document.body.textContent).toContain(copy.duplicateItemInSection('Rice'));
    input.value = 'ric';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
    expect(document.body.textContent).not.toContain('is already in this section');
  });

  it('names the subsection in a duplicate error', async () => {
    const library = await seedLibrary({ Dinner: { Risotto: ['Parmesan'] } });
    await openDinner(library);
    await expandSubsection('Risotto');

    await typeAndEnter(addInput('Risotto'), 'Parmesan');

    expect(document.body.textContent).toContain('Parmesan is already in Risotto.');
  });

  it('is accent-sensitive: Créme next to Creme is accepted', async () => {
    const library = await seedLibrary({ Dinner: ['Creme'] });
    await openDinner(library);

    await typeAndEnter(addInput('Dinner'), 'Créme');

    await vi.waitFor(async () => expect(await namesIn('Dinner')).toEqual(['Creme', 'Créme']));
  });

  it('writes nothing for an empty or whitespace Enter', async () => {
    const library = await seedLibrary({ Dinner: ['Salt'] });
    await openDinner(library);

    await typeAndEnter(addInput('Dinner'), '   ');
    await typeAndEnter(addInput('Dinner'), '');

    expect(await namesIn('Dinner')).toEqual(['Salt']);
    expect(document.querySelector('.field-shell__error')).toBeNull();
  });

  it('tints the new row', async () => {
    const library = await seedLibrary({ Dinner: ['Salt'] });
    await openDinner(library);

    await typeAndEnter(addInput('Dinner'), 'Rice');

    await vi.waitFor(() =>
      expect(document.querySelectorAll('.library-item-row--tinted')).toHaveLength(1),
    );
  });
});

describe('SectionView: subsections', () => {
  async function addSubsection(name: string): Promise<void> {
    buttonNamed(copy.addSubsection).click();
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeNull());
    const field = document.querySelector<HTMLInputElement>('[role="dialog"] input');
    if (field === null) {
      throw new Error('no name field');
    }
    field.value = name;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    buttonNamed(copy.save).click();
    await settle();
  }

  it('creates a subsection at the end, expanded, with its add input focused', async () => {
    const library = await seedLibrary({ Dinner: { Pasta: [] } });
    await openDinner(library);

    await addSubsection('Risotto');

    await vi.waitFor(() => expect(document.activeElement).toBe(addInput('Risotto')));
    const summaries = Array.from(document.querySelectorAll('.subsection-row__summary')).map(
      (element) => element.textContent?.trim(),
    );
    expect(summaries).toEqual(['Pasta · No items', 'Risotto · No items']);
  });

  it('shows the duplicate error for "risotto"', async () => {
    const library = await seedLibrary({ Dinner: { Risotto: [] } });
    await openDinner(library);

    await addSubsection('risotto');

    expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
      'There is already a subsection called Risotto here.',
    );
  });

  it('disables Move up at the first and Move down at the last subsection', async () => {
    await openDinner(await seedDinner());

    buttonNamed(copy.moreActionsFor('Risotto')).click();
    await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());
    const first = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
    const state = (label: string) =>
      first.find((item) => item.textContent?.trim() === label)?.getAttribute('aria-disabled');
    expect(state('Move up')).toBe('true');
    expect(state('Move down')).toBeNull();
  });

  it('moves a subsection down and persists the order', async () => {
    const library = await seedDinner();
    await openDinner(library);

    await chooseMenuItem('Risotto', 'Move down');

    await vi.waitFor(async () => {
      const tree = await getSectionTree(library.sections.Dinner?.id ?? '');
      expect(tree?.subsections.map((subsection) => subsection.name)).toEqual(['Pasta', 'Risotto']);
    });
  });

  it('reorders subsections and items by keyboard on the handle (Space, Down, Space)', async () => {
    const library = await seedDinner();
    await openDinner(library);
    await expandSubsection('Risotto');

    const press = (handle: HTMLElement, key: string): void => {
      handle.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    };
    const risotto = buttonNamed('Reorder Risotto');
    press(risotto, ' ');
    press(risotto, 'ArrowDown');
    press(risotto, ' ');
    const rice = buttonNamed('Reorder Rice');
    press(rice, ' ');
    press(rice, 'ArrowDown');
    press(rice, ' ');
    await settle();

    const tree = await getSectionTree(library.sections.Dinner?.id ?? '');
    expect(tree?.subsections.map((subsection) => subsection.name)).toEqual(['Pasta', 'Risotto']);
    expect(tree?.subsections[1]?.items.map((item) => item.name)).toEqual([
      'Chicken stock',
      'Rice',
      'Parmesan',
    ]);
  });

  it('sorts a subsection A-Z without a toast', async () => {
    const library = await seedDinner();
    await openDinner(library);

    await chooseMenuItem('Risotto', copy.sortAZ);

    await vi.waitFor(async () =>
      expect(await namesIn('Dinner', 'Risotto')).toEqual(['Chicken stock', 'Parmesan', 'Rice']),
    );
    expect(toastMessages()).toEqual([]);
  });

  it('asks before deleting a subsection with items, then Undo restores it', async () => {
    const library = await seedDinner();
    await openDinner(library);

    await chooseMenuItem('Risotto', 'Delete');

    const dialog = document.querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain('Delete Risotto and its 3 items?');
    await vi.waitFor(() => expect(document.activeElement?.textContent?.trim()).toBe(copy.cancel));
    const confirm = Array.from(dialog?.querySelectorAll('button') ?? []).find(
      (button) => button.textContent?.trim() === copy.delete,
    );
    confirm?.click();
    await flushPromises();

    await vi.waitFor(() => expect(toastMessages()).toContain('Deleted Risotto'));
    await vi.waitFor(() => expect(document.body.textContent).not.toContain('Risotto ·'));
    await vi.waitFor(() =>
      expect(document.activeElement?.textContent?.trim().startsWith('Pasta')).toBe(true),
    );

    const undo = Array.from(document.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === copy.undo,
    );
    undo?.click();
    await vi.waitFor(() => expect(document.body.textContent).toContain('Risotto · 3 items'));
    await vi.waitFor(() =>
      expect(document.activeElement?.textContent?.trim().startsWith('Risotto')).toBe(true),
    );
  });

  it('deletes an empty subsection without asking', async () => {
    const library = await seedLibrary({ Dinner: { Pasta: [] } });
    await openDinner(library);

    await chooseMenuItem('Pasta', 'Delete');

    await vi.waitFor(() => expect(toastMessages()).toContain('Deleted Pasta'));
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
  });
});

describe('SectionView: item sheet', () => {
  async function openItem(name: string): Promise<void> {
    const row = Array.from(
      document.querySelectorAll<HTMLButtonElement>('.library-item-row__edit'),
    ).find((button) => button.querySelector('.library-item-row__name')?.textContent === name);
    row?.click();
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeNull());
  }

  function sheetSelect(): HTMLSelectElement {
    const select = document.querySelector<HTMLSelectElement>('[role="dialog"] select');
    if (select === null) {
      throw new Error('no select');
    }
    return select;
  }

  function sheetName(): HTMLInputElement {
    const input = document.querySelector<HTMLInputElement>('[role="dialog"] input');
    if (input === null) {
      throw new Error('no name field');
    }
    return input;
  }

  async function chooseTarget(label: string): Promise<void> {
    const select = sheetSelect();
    const option = Array.from(select.options).find((candidate) => candidate.text.trim() === label);
    select.value = option?.value ?? '';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await flushPromises();
  }

  async function saveSheet(): Promise<void> {
    buttonNamed(copy.save).click();
    await settle();
  }

  it('lists every container in library order with the current one selected', async () => {
    await openDinner(await seedDinner());
    await expandSubsection('Risotto');
    await openItem('Rice');

    const select = sheetSelect();
    expect(Array.from(select.options).map((option) => option.text.trim())).toEqual([
      'Dinner',
      'Dinner › Risotto',
      'Dinner › Pasta',
      'Breakfast',
    ]);
    expect(select.selectedOptions[0]?.text.trim()).toBe('Dinner › Risotto');
    expect(document.querySelector('[role="dialog"] h2')?.textContent).toBe('Edit item');
  });

  it('moves Rice to the end of Pasta with a Moved toast, and Undo puts it back', async () => {
    const library = await seedDinner();
    await openDinner(library);
    await expandSubsection('Risotto');
    await openItem('Rice');

    await chooseTarget('Dinner › Pasta');
    await saveSheet();

    await vi.waitFor(async () =>
      expect(await namesIn('Dinner', 'Pasta')).toEqual(['Spaghetti', 'Rice']),
    );
    expect(toastMessages()).toContain('Moved Rice to Pasta');
    const undo = Array.from(document.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === copy.undo,
    );
    undo?.click();
    await vi.waitFor(async () =>
      expect(await namesIn('Dinner', 'Risotto')).toEqual(['Rice', 'Chicken stock', 'Parmesan']),
    );
  });

  it('shows the target error and changes nothing when the target has the name', async () => {
    const library = await seedLibrary({ Dinner: { Risotto: ['Rice'], Pasta: ['Rice'] } });
    await openDinner(library);
    await expandSubsection('Risotto');
    await openItem('Rice');

    await chooseTarget('Dinner › Pasta');
    await saveSheet();

    expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
      'Rice is already in Pasta.',
    );
    expect(await namesIn('Dinner', 'Risotto')).toEqual(['Rice']);
    expect(toastMessages()).toEqual([]);
  });

  it('renames and moves in one Save, naming the new name in the toast', async () => {
    const library = await seedDinner();
    await openDinner(library);
    await expandSubsection('Risotto');
    await openItem('Rice');

    const name = sheetName();
    name.value = 'Arborio rice';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    await chooseTarget('Dinner › Pasta');
    await saveSheet();

    await vi.waitFor(() => expect(toastMessages()).toContain('Moved Arborio rice to Pasta'));
  });

  it('saves nothing when a rename clashes with the target (D14)', async () => {
    const library = await seedLibrary({ Dinner: { Risotto: ['Rice'], Pasta: ['Arborio rice'] } });
    await openDinner(library);
    await expandSubsection('Risotto');
    await openItem('Rice');

    const name = sheetName();
    name.value = 'Arborio rice';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    await chooseTarget('Dinner › Pasta');
    await saveSheet();

    expect(await namesIn('Dinner', 'Risotto')).toEqual(['Rice']);
    expect(await namesIn('Dinner', 'Pasta')).toEqual(['Arborio rice']);
  });

  it('shows an in-place duplicate under Name', async () => {
    const library = await seedLibrary({ Dinner: ['Rice', 'Salt'] });
    await openDinner(library);
    await openItem('Salt');

    const name = sheetName();
    name.value = 'Rice';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    await saveSheet();

    expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
      'Rice is already in this section.',
    );
  });

  it('closes without a write when nothing changed', async () => {
    const library = await seedLibrary({ Dinner: ['Rice'] });
    await openDinner(library);
    const before = await db.items.toArray();
    await openItem('Rice');

    await saveSheet();

    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
    expect(await db.items.toArray()).toEqual(before);
  });

  it('stops names at 80 characters, notes at 200, and counts "8 / 80" while focused', async () => {
    const library = await seedLibrary({ Dinner: ['Rice'] });
    await openDinner(library);
    await openItem('Rice');

    const inputs = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      '[role="dialog"] input, [role="dialog"] textarea',
    );
    expect(inputs[0]?.maxLength).toBe(80);
    expect(inputs[1]?.maxLength).toBe(200);
    const name = sheetName();
    name.focus();
    name.value = 'Arborio!';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('8 / 80');
  });

  it('deletes an item with a toast and moves focus to the next row', async () => {
    const library = await seedLibrary({ Dinner: ['Rice', 'Salt', 'Pepper'] });
    await openDinner(library);
    await openItem('Salt');

    buttonNamed(copy.delete).click();
    await flushPromises();

    await vi.waitFor(() => expect(toastMessages()).toContain('Deleted Salt'));
    await vi.waitFor(() => expect(document.activeElement?.textContent?.trim()).toBe('Pepper'));
  });
});

describe('SectionView: section menu and header', () => {
  it('sorts direct items and each subsection but keeps the subsection order', async () => {
    const library = await seedLibrary({
      Dinner: {
        '': ['Salt', 'Oil'],
        Risotto: ['Rice', 'Chicken stock'],
        Pasta: ['Spaghetti', 'Penne'],
      },
    });
    await openDinner(library);

    await chooseMenuItem('Dinner', copy.sortItemsAZ);

    await vi.waitFor(async () => expect(await namesIn('Dinner')).toEqual(['Oil', 'Salt']));
    expect(await namesIn('Dinner', 'Risotto')).toEqual(['Chicken stock', 'Rice']);
    expect(await namesIn('Dinner', 'Pasta')).toEqual(['Penne', 'Spaghetti']);
    const tree = await getSectionTree(library.sections.Dinner?.id ?? '');
    expect(tree?.subsections.map((subsection) => subsection.name)).toEqual(['Risotto', 'Pasta']);
    expect(toastMessages()).toEqual([]);
  });

  it('navigates to /library before deleting the section, so MissingState never renders', async () => {
    const library = await seedDinner();
    await openDinner(library);
    const replace = vi.spyOn(router, 'replace');

    await chooseMenuItem('Dinner', copy.delete);
    await vi.waitFor(() => expect(document.querySelector('[role="alertdialog"]')).not.toBeNull());
    const dialog = document.querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain('Delete Dinner and its 2 subsections and 5 items?');
    Array.from(dialog?.querySelectorAll('button') ?? [])
      .find((button) => button.textContent?.trim() === copy.delete)
      ?.click();

    await vi.waitFor(() => expect(toastMessages()).toContain('Deleted Dinner'));
    expect(replace).toHaveBeenCalledWith('/library');
    expect(document.body.textContent).not.toContain(copy.sectionMissing);
    expect(router.currentRoute.value.path).toBe('/library');
  });

  it('below 1024 px has Back to the library and an h1 title', async () => {
    await openDinner(await seedDinner());

    expect(document.querySelector('h1')?.textContent).toBe('Dinner');
    expect(usePageHeaderStore().activeBack).toMatchObject({ to: '/library' });
  });

  it('from 1024 px renders in the detail column with an h2 title and no Back', async () => {
    await openDinner(await seedDinner(), WIDE_PX);

    const detail = document.querySelector('.library-layout__detail');
    expect(detail?.querySelector('h2')?.textContent).toContain('Dinner');
    expect(detail?.querySelector('h1')).toBeNull();
    expect(document.querySelector('h1')?.textContent).toBe(copy.libraryTitle);
    expect(usePageHeaderStore().activeBack).toBeNull();
  });
});
