import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VueWrapper } from '@vue/test-utils';

import ListItemEditSheet from '@/components/lists/ListItemEditSheet.vue';
import { getListItems } from '@/db/listsRepo';
import type { Snapshot } from '@/db/snapshots';
import { copy } from '@/domain/copy';
import type { ListItem } from '@/domain/types';
import { seedList } from '../helpers/builders';
import { resetDb } from '../helpers/db';
import { mockMatchMedia } from './mockMatchMedia';

interface Harness {
  open: ReturnType<typeof ref<boolean>>;
  deleted: { snapshot: Snapshot; name: string }[];
  wrapper: VueWrapper;
}

function mountSheet(item: ListItem): Harness {
  const open = ref(true);
  const deleted: Harness['deleted'] = [];
  const Parent = defineComponent({
    setup: () => () =>
      h(ListItemEditSheet, {
        open: open.value,
        item,
        'onUpdate:open': (value: boolean) => (open.value = value),
        onDeleted: (snapshot: Snapshot, name: string) => deleted.push({ snapshot, name }),
      }),
  });
  return { open, deleted, wrapper: mount(Parent, { attachTo: document.body }) };
}

function field(label: string): HTMLInputElement | HTMLTextAreaElement {
  const element = Array.from(document.body.querySelectorAll('label')).find((candidate) =>
    candidate.textContent?.trim().startsWith(label),
  );
  const id = element?.getAttribute('for');
  const control = id === null || id === undefined ? null : document.getElementById(id);
  if (!(control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement)) {
    throw new Error(`no field labelled ${label}`);
  }
  return control;
}

async function type(label: string, value: string): Promise<void> {
  const control = field(label);
  control.value = value;
  control.dispatchEvent(new Event('input', { bubbles: true }));
  await flushPromises();
}

function labelOf(element: HTMLElement): string {
  return element.getAttribute('aria-label') ?? element.textContent.trim();
}

function button(name: string): HTMLButtonElement {
  const found = Array.from(document.body.querySelectorAll('button')).find(
    (candidate) =>
      candidate.getAttribute('aria-label') === name || candidate.textContent.trim() === name,
  );
  if (found === undefined) {
    throw new Error(`no button ${name}`);
  }
  return found;
}

async function press(name: string): Promise<void> {
  button(name).click();
  await flushPromises();
  await new Promise((resolve) => setTimeout(resolve, 30));
  await flushPromises();
}

async function seedRice(): Promise<{ listId: string; rice: ListItem }> {
  const { list, items } = await seedList('Weekly', [
    {
      name: 'Rice',
      note: 'Arborio',
      quantity: 2,
      sources: [{ sectionName: 'Dinner', subsectionName: 'Risotto' }],
    },
    { name: 'Beans' },
  ]);
  return { listId: list.id, rice: items[0] as ListItem };
}

let harness: Harness | undefined;

beforeEach(async () => {
  document.body.innerHTML = '';
  mockMatchMedia(false);
  await resetDb();
});

afterEach(() => {
  harness?.wrapper.unmount();
  harness = undefined;
});

describe('ListItemEditSheet', () => {
  it('is titled "Edit item" and loads name, note and quantity with Name focused', async () => {
    const { rice } = await seedRice();

    harness = mountSheet(rice);
    await flushPromises();

    expect(document.body.querySelector('[role="dialog"] h2')?.textContent).toBe(copy.editItemTitle);
    expect(field('Name').value).toBe('Rice');
    expect(field('Note').value).toBe('Arborio');
    expect(document.body.querySelector('.quantity-stepper__value')?.textContent).toBe('2');
    expect(document.activeElement).toBe(field('Name'));
  });

  it('limits the name to 80 and the note to 200 characters', async () => {
    const { rice } = await seedRice();

    harness = mountSheet(rice);
    await flushPromises();

    expect(field('Name').maxLength).toBe(80);
    expect(field('Note').maxLength).toBe(200);
  });

  it('has the focus order Name, Note, minus, plus, Delete, Save, Close', async () => {
    const { rice } = await seedRice();

    harness = mountSheet(rice);
    await flushPromises();
    const panel = document.body.querySelector('[role="dialog"]');
    const tabbable = Array.from(
      panel?.querySelectorAll<HTMLElement>('input, textarea, button:not([disabled])') ?? [],
    );
    const names = tabbable.map((element) =>
      element === field('Name') ? 'Name' : element === field('Note') ? 'Note' : labelOf(element),
    );
    // The × heads the dialog in the DOM; Tab wraps from Save to it, so it comes last from Name.
    const fromName = [
      ...names.slice(names.indexOf('Name')),
      ...names.slice(0, names.indexOf('Name')),
    ];

    expect(fromName).toEqual([
      'Name',
      'Note',
      copy.decreaseQuantity('Rice'),
      copy.increaseQuantity('Rice'),
      copy.delete,
      copy.save,
      copy.close,
    ]);
  });

  it('lists the source paths, or "Added by hand"', async () => {
    const { rice } = await seedRice();

    harness = mountSheet(rice);
    await flushPromises();
    expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain(
      'Dinner › Risotto',
    );
    harness.wrapper.unmount();

    const beans = (await getListItems(rice.listId))[1] as ListItem;
    harness = mountSheet(beans);
    await flushPromises();

    expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain(copy.addedByHand);
  });

  it('saves name, note and quantity together with Save and closes', async () => {
    const { listId, rice } = await seedRice();
    harness = mountSheet(rice);
    await flushPromises();

    await type('Name', '  Brown rice ');
    await type('Note', 'Basmati');
    await press(copy.increaseQuantity('Rice'));
    expect((await getListItems(listId))[0]?.quantity).toBe(2);
    await press(copy.save);

    const saved = (await getListItems(listId))[0];
    expect(saved).toMatchObject({ name: 'Brown rice', note: 'Basmati', quantity: 3 });
    expect(harness.open.value).toBe(false);
  });

  it('closes without a write when nothing changed', async () => {
    const { listId, rice } = await seedRice();
    harness = mountSheet(rice);
    await flushPromises();

    await press(copy.save);

    expect(await getListItems(listId)).toEqual(await getListItems(listId));
    expect((await getListItems(listId))[0]?.updatedAt).toBe(rice.updatedAt);
    expect(harness.open.value).toBe(false);
  });

  it('shows "Enter a name." and focuses Name for an empty name', async () => {
    const { rice } = await seedRice();
    harness = mountSheet(rice);
    await flushPromises();

    await type('Name', '   ');
    await press(copy.save);

    await vi.waitFor(() => expect(document.body.textContent).toContain(copy.enterName));
    expect(harness.open.value).toBe(true);
    expect(document.activeElement).toBe(field('Name'));
  });

  it('shows "Rice is already on this list." when renaming to another item\'s name', async () => {
    const { listId } = await seedRice();
    const [rice, beans] = await getListItems(listId);
    harness = mountSheet(beans as ListItem);
    await flushPromises();

    await type('Name', 'rice');
    await press(copy.save);

    await vi.waitFor(() =>
      expect(document.body.textContent).toContain(copy.duplicateListItem('Rice')),
    );
    expect(rice?.name).toBe('Rice');
    expect(harness.open.value).toBe(true);
  });

  it('deletes the item, emits its snapshot and name, and closes', async () => {
    const { listId, rice } = await seedRice();
    harness = mountSheet(rice);
    await flushPromises();

    await press(copy.delete);

    expect((await getListItems(listId)).map((item) => item.name)).toEqual(['Beans']);
    expect(harness.deleted).toHaveLength(1);
    expect(harness.deleted[0]?.name).toBe('Rice');
    expect(harness.deleted[0]?.snapshot.put?.listItems).toEqual([rice]);
    expect(harness.open.value).toBe(false);
  });

  it('closes without saving from ×', async () => {
    const { listId, rice } = await seedRice();
    harness = mountSheet(rice);
    await flushPromises();

    await type('Name', 'Changed');
    await press(copy.close);

    expect((await getListItems(listId))[0]?.name).toBe('Rice');
    expect(harness.open.value).toBe(false);
  });
});
