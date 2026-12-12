// @vitest-environment happy-dom
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ConfirmDialog from '@/components/ConfirmDialog.vue';
import ToastHost from '@/components/ToastHost.vue';
import { useDeleteSection } from '@/composables/useDeleteSection';
import * as libraryRepo from '@/db/libraryRepo';
import { db } from '@/db/schema';
import { copy } from '@/domain/copy';
import { useToastStore } from '@/stores/toast';
import { seedLibrary } from '../helpers/builders';
import type { LibrarySeed } from '../helpers/builders';
import { resetDb } from '../helpers/db';
import { mockMatchMedia } from '../components/mockMatchMedia';

type Api = ReturnType<typeof useDeleteSection>;

/** A view with the composable and the one ConfirmDialog it drives, like LibraryView. */
function setup(): { api: Api; router: ReturnType<typeof createRouter> } {
  let api: Api | undefined;
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { render: () => null } }],
  });
  const Harness = defineComponent({
    setup() {
      const composable = useDeleteSection();
      api = composable;
      const { props, handlers } = composable.confirm;
      return () => [
        h(ConfirmDialog, {
          open: props.open,
          title: props.title,
          message: props.message,
          confirmLabel: props.confirmLabel,
          danger: props.danger,
          'onUpdate:open': handlers['update:open'],
          onConfirm: handlers.confirm,
          onCancel: handlers.cancel,
        }),
        h(ToastHost),
      ];
    },
  });
  mount(Harness, { global: { plugins: [createPinia(), router] }, attachTo: document.body });
  if (api === undefined) {
    throw new Error('setup: the composable did not run');
  }
  return { api, router };
}

/** Waits until the dialog shows (the section's contents are counted first). */
async function dialogIsOpen(): Promise<void> {
  await vi.waitFor(() =>
    expect(document.body.querySelector('[role="alertdialog"]')).not.toBeNull(),
  );
}

function dialogButton(name: string): HTMLButtonElement {
  const button = Array.from(document.body.querySelectorAll('button')).find(
    (candidate) => candidate.textContent?.trim() === name,
  );
  if (button === undefined) {
    throw new Error(`no button named ${name}`);
  }
  return button;
}

beforeEach(async () => {
  document.body.innerHTML = '';
  mockMatchMedia(false);
  setActivePinia(createPinia());
  await resetDb();
});

describe('useDeleteSection', () => {
  it.each<{ contents: LibrarySeed[string]; text: string }>([
    {
      contents: { Risotto: ['Rice'], Pasta: ['A', 'B'] },
      text: 'Delete Dinner and its 2 subsections and 3 items?',
    },
    { contents: ['A', 'B', 'C', 'D', 'E', 'F'], text: 'Delete Dinner and its 6 items?' },
    { contents: { Risotto: [], Pasta: [] }, text: 'Delete Dinner and its 2 subsections?' },
    { contents: { Risotto: ['Rice'] }, text: 'Delete Dinner and its 1 subsection and 1 item?' },
  ])('asks "$text" with initial focus on Cancel', async ({ contents, text }) => {
    const { api } = setup();
    const { sections } = await seedLibrary({ Dinner: contents });
    const section = sections.Dinner;
    if (section === undefined) {
      throw new Error('missing seed');
    }

    const pending = api.deleteSection(section);
    await dialogIsOpen();

    const dialog = document.body.querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain(text);
    expect(dialog?.textContent).toContain(copy.deleteSection);
    expect(document.activeElement).toBe(dialogButton('Cancel'));
    dialogButton('Cancel').click();
    expect(await pending).toBe('cancelled');
  });

  it('keeps the section when cancelled', async () => {
    const { api } = setup();
    const { sections } = await seedLibrary({ Dinner: ['Rice'] });

    const pending = api.deleteSection(sections.Dinner!);
    await dialogIsOpen();
    dialogButton('Cancel').click();

    expect(await pending).toBe('cancelled');
    expect(await db.sections.count()).toBe(1);
  });

  it('deletes an empty section without asking and offers Undo', async () => {
    const { api } = setup();
    const { sections } = await seedLibrary({ Garden: [] });

    const outcome = await api.deleteSection(sections.Garden!);
    await flushPromises();

    expect(outcome).toBe('deleted');
    expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
    expect(await db.sections.count()).toBe(0);
    expect(useToastStore().current?.message).toBe('Deleted Garden');
    expect(useToastStore().current?.action?.label).toBe('Undo');
  });

  it('restores the section with its subsections and items on Undo', async () => {
    const { api } = setup();
    const { sections } = await seedLibrary({ Dinner: { Risotto: ['Rice', 'Stock'] } });
    const before = {
      sections: await db.sections.toArray(),
      subsections: await db.subsections.toArray(),
      items: await db.items.toArray(),
    };

    const pending = api.deleteSection(sections.Dinner!);
    await dialogIsOpen();
    dialogButton('Delete').click();
    await pending;
    await flushPromises();
    expect(await db.items.count()).toBe(0);
    await useToastStore().current?.action?.run();

    expect(await db.sections.toArray()).toEqual(before.sections);
    expect(await db.subsections.toArray()).toEqual(before.subsections);
    expect(await db.items.toArray()).toEqual(before.items);
  });

  it('moves the route before it deletes', async () => {
    const { api, router } = setup();
    await router.push('/library/x');
    const { sections } = await seedLibrary({ Garden: [] });
    const order: string[] = [];
    vi.spyOn(router, 'replace').mockImplementation(async () => {
      order.push('replace');
    });
    const original = libraryRepo.deleteSection;
    const spy = vi.spyOn(libraryRepo, 'deleteSection').mockImplementation(async (id) => {
      order.push('delete');
      return original(id);
    });

    await api.deleteSection(sections.Garden!, { navigateTo: '/library' });

    expect(router.replace).toHaveBeenCalledWith('/library');
    expect(order).toEqual(['replace', 'delete']);
    spy.mockRestore();
  });
});
