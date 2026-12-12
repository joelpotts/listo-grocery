import { reactive } from 'vue';
import type { RouteLocationRaw } from 'vue-router';
import { useRouter } from 'vue-router';

import { countSectionContents, deleteSection as deleteSectionRecord } from '@/db/libraryRepo';
import { copy } from '@/domain/copy';
import type { Section } from '@/domain/types';
import { useUndo } from '@/composables/useUndo';

/** The props and handlers of the one `ConfirmDialog` the calling view renders. */
export interface ConfirmState {
  props: {
    open: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    danger: boolean;
  };
  handlers: {
    'update:open': (open: boolean) => void;
    confirm: () => void;
    cancel: () => void;
  };
}

/** Asks (when there is content), deletes a section and offers Undo (PLAN §7.2, §7.10). */
export function useDeleteSection(): {
  deleteSection(
    section: Pick<Section, 'id' | 'name'>,
    opts?: { navigateTo?: RouteLocationRaw },
  ): Promise<'deleted' | 'cancelled'>;
  /** Drives one `<ConfirmDialog v-bind="confirm.props" v-on="confirm.handlers" />`. */
  confirm: ConfirmState;
} {
  const router = useRouter();
  const undo = useUndo();
  let answer: ((isConfirmed: boolean) => void) | null = null;

  const confirm: ConfirmState = reactive({
    props: {
      open: false,
      title: copy.deleteSection,
      message: '',
      confirmLabel: copy.delete,
      danger: true,
    },
    handlers: {
      'update:open': (open: boolean) => {
        confirm.props.open = open;
      },
      confirm: () => settle(true),
      cancel: () => settle(false),
    },
  });

  function settle(isConfirmed: boolean): void {
    confirm.props.open = false;
    answer?.(isConfirmed);
    answer = null;
  }

  function ask(message: string): Promise<boolean> {
    confirm.props.message = message;
    confirm.props.open = true;
    return new Promise((resolve) => {
      answer = resolve;
    });
  }

  async function deleteSection(
    section: Pick<Section, 'id' | 'name'>,
    opts: { navigateTo?: RouteLocationRaw } = {},
  ): Promise<'deleted' | 'cancelled'> {
    const counts = await countSectionContents(section.id);
    const hasContent = counts.subsections > 0 || counts.items > 0;
    if (hasContent && !(await ask(copy.deleteSectionConfirm(section.name, counts)))) {
      return 'cancelled';
    }
    // PLAN §7.10: navigate away first, so the view never shows "no longer exists".
    if (opts.navigateTo !== undefined) {
      await router.replace(opts.navigateTo);
    }
    undo.offer(await deleteSectionRecord(section.id), copy.deletedToast(section.name));
    return 'deleted';
  }

  return { deleteSection, confirm };
}
