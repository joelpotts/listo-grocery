import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import SectionFormSheet from '@/components/library/SectionFormSheet.vue';
import { db } from '@/db/schema';
import { copy } from '@/domain/copy';
import type { Section } from '@/domain/types';
import { seedLibrary } from '../helpers/builders';
import { resetDb } from '../helpers/db';
import { mockMatchMedia } from './mockMatchMedia';

interface Harness {
  open: ReturnType<typeof ref<boolean>>;
  saved: Section[];
}

function mountSheet(section?: Pick<Section, 'id' | 'name' | 'note'>): Harness {
  const open = ref(true);
  const saved: Section[] = [];
  const Parent = defineComponent({
    setup: () => () =>
      h(SectionFormSheet, {
        open: open.value,
        section,
        'onUpdate:open': (value: boolean) => (open.value = value),
        onSaved: (value: Section) => saved.push(value),
      }),
  });
  mount(Parent, { attachTo: document.body });
  return { open, saved };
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

async function save(): Promise<void> {
  const button = Array.from(document.body.querySelectorAll('button')).find(
    (candidate) => candidate.textContent?.trim() === copy.save,
  );
  button?.click();
  await nextTick(); // renders the disabled Save while the repo works
  await vi.waitFor(() => expect(!button?.isConnected || button.disabled === false).toBe(true));
  await flushPromises();
}

beforeEach(async () => {
  document.body.innerHTML = '';
  mockMatchMedia(false);
  await resetDb();
});

describe('SectionFormSheet', () => {
  it('is titled "New section" with Name focused', async () => {
    mountSheet();
    await flushPromises();

    expect(document.body.querySelector('h2')?.textContent).toBe('New section');
    expect(document.activeElement).toBe(field('Name'));
  });

  it('adds the section at the end and closes', async () => {
    await seedLibrary({ Breakfast: [] });
    const { open, saved } = mountSheet();
    await type('Name', 'Dinner');
    await type('Note', 'Weeknight meals');

    await save();

    expect((await db.sections.orderBy('order').toArray()).map((s) => s.name)).toEqual([
      'Breakfast',
      'Dinner',
    ]);
    expect(saved.map((section) => section.note)).toEqual(['Weeknight meals']);
    expect(open.value).toBe(false);
  });

  it('shows "Enter a name." under Name with focus there', async () => {
    const { open } = mountSheet();
    await flushPromises();
    (document.body.querySelector('button[aria-label="Close"]') as HTMLElement).focus();

    await save();

    expect(document.body.textContent).toContain('Enter a name.');
    expect(field('Name').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(field('Name'));
    expect(open.value).toBe(true);
  });

  it('refuses "dinner" when "Dinner" exists, keeping the text', async () => {
    await seedLibrary({ Dinner: [] });
    mountSheet();
    await type('Name', 'dinner');

    await save();

    expect(document.body.textContent).toContain('There is already a section called dinner.');
    expect(field('Name').value).toBe('dinner');
    expect(await db.sections.count()).toBe(1);
  });

  it('shows the counter while Name has focus and hides it after blur at 6 characters', async () => {
    mountSheet();
    await type('Name', 'Dinner');
    expect(document.body.textContent).toContain('6 / 80');

    field('Name').dispatchEvent(new FocusEvent('blur'));
    await flushPromises();

    expect(document.body.textContent).not.toContain('6 / 80');
  });

  it('limits Name to 80 and Note to 200 characters and saves 80', async () => {
    mountSheet();

    expect(field('Name').maxLength).toBe(80);
    expect(field('Note').maxLength).toBe(200);
    await type('Name', 'n'.repeat(80));
    await save();

    expect((await db.sections.toArray())[0]?.name).toHaveLength(80);
  });

  it('saves with Enter in Name', async () => {
    const { open } = mountSheet();
    await type('Name', 'Dinner');

    field('Name').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await vi.waitFor(() => expect(open.value).toBe(false));
    expect(await db.sections.count()).toBe(1);
  });

  it('pre-fills an edit and saves through updateSection', async () => {
    const { sections } = await seedLibrary({ Dinner: [] });
    const dinner = sections.Dinner as Section;
    mountSheet({ id: dinner.id, name: 'Dinner', note: 'Old' });
    await flushPromises();

    expect(document.body.querySelector('h2')?.textContent).toBe('Edit section');
    expect(field('Name').value).toBe('Dinner');
    expect(field('Note').value).toBe('Old');
    await type('Name', 'Supper');
    await save();

    const stored = await db.sections.get(dinner.id);
    expect(stored?.name).toBe('Supper');
    expect(await db.sections.count()).toBe(1);
  });
});
