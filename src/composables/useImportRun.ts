import { ref } from 'vue';
import type { Ref } from 'vue';
import { useRouter } from 'vue-router';

import { useToast } from '@/composables/useToast';
import { useUndo } from '@/composables/useUndo';
import type { SubsectionTarget } from '@/db/importRepo';
import type { Snapshot } from '@/db/snapshots';
import { assertNever } from '@/domain/assertNever';
import { copy } from '@/domain/copy';
import type { ID, ImportChoice } from '@/domain/types';
import type { Envelope } from '@/sharing/envelope';
import { importList, importSection, importSubsection } from '@/sharing/importer';
import type { ImportClash } from '@/sharing/importer';
import { effectiveChoice } from '@/sharing/importOutcome';

/** What the page knew when the user tapped: the clash it showed and, for subsections, the target. */
export interface ImportRequest {
  envelope: Envelope;
  choice: ImportChoice;
  clash: ImportClash | null;
  target?: SubsectionTarget;
}

interface SavedImport {
  path: string;
  savedId: ID;
  message: (choice: ImportChoice) => string;
  snapshot?: Snapshot;
}

const NO_TARGET_MESSAGE = 'useImportRun: a subsection needs a target';

async function save(request: ImportRequest): Promise<SavedImport> {
  const { envelope, choice, target } = request;
  switch (envelope.t) {
    case 'list': {
      const saved = await importList(envelope, choice);
      return {
        path: `/lists/${saved.listId}`,
        savedId: saved.listId,
        message: (effective) => copy.importToast('list', effective, saved.name),
        ...(saved.snapshot === undefined ? {} : { snapshot: saved.snapshot }),
      };
    }
    case 'section': {
      const saved = await importSection(envelope, choice);
      return {
        path: `/library/${saved.sectionId}`,
        savedId: saved.sectionId,
        message: (effective) => copy.importToast('section', effective, saved.name),
        ...(saved.snapshot === undefined ? {} : { snapshot: saved.snapshot }),
      };
    }
    case 'subsection': {
      if (target === undefined) {
        throw new Error(NO_TARGET_MESSAGE);
      }
      const saved = await importSubsection(envelope, target, choice);
      return {
        path: `/library/${saved.sectionId}`,
        savedId: saved.subsectionId,
        message: (effective) =>
          copy.importToast('subsection', effective, saved.name, saved.sectionName),
        ...(saved.snapshot === undefined ? {} : { snapshot: saved.snapshot }),
      };
    }
    default:
      return assertNever(envelope);
  }
}

/**
 * Saves the previewed envelope with the tapped choice, goes to what was saved, then shows the toast
 * (with Undo after a Replace). A second call while one runs does nothing (PLAN §9.6, D13).
 */
export function useImportRun(): {
  isImporting: Readonly<Ref<boolean>>;
  run: (request: ImportRequest) => Promise<boolean>;
} {
  const router = useRouter();
  const toast = useToast();
  const undo = useUndo();
  const isImporting = ref(false);

  /** Resolves true when the import was saved; false when it failed (the tables are unchanged). */
  async function run(request: ImportRequest): Promise<boolean> {
    if (isImporting.value) {
      return false;
    }
    isImporting.value = true;
    try {
      const saved = await save(request);
      const effective = effectiveChoice(request.choice, {
        clashId: request.clash?.id,
        savedId: saved.savedId,
        hasSnapshot: saved.snapshot !== undefined,
      });
      await router.push(saved.path);
      const message = saved.message(effective);
      if (saved.snapshot !== undefined) {
        undo.offer(saved.snapshot, message);
      } else {
        toast.show({ message });
      }
      return true;
    } catch (error) {
      if (import.meta.env.DEV) {
        console.warn('useImportRun: the import failed', error);
      }
      toast.show({ message: copy.importFailed });
      isImporting.value = false;
      return false;
    }
  }

  return { isImporting, run };
}
