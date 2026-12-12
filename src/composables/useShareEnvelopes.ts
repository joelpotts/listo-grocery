import { ref, watch } from 'vue';
import type { Ref } from 'vue';

import type { ShareTarget } from '@/sharing/shareTarget';
import { listToEnvelope, sectionToEnvelope, subsectionToEnvelope } from '@/sharing/encode';
import type { Envelope } from '@/sharing/envelope';
import { countEnvelope } from '@/sharing/shareSummary';

/** What the share sheet reads once per opening and keeps frozen until it closes. */
export interface LoadedShare {
  /** The target's own name: list, section or subsection. */
  name: string;
  /** True when a list has at least one ticked item. */
  hasTickedItems: boolean;
  /** The whole thing. */
  all: Envelope;
  /** A list without its ticked items; the same as `all` for sections and subsections. */
  unticked: Envelope;
}

async function loadShare(target: ShareTarget): Promise<LoadedShare> {
  if (target.kind === 'list') {
    const [all, unticked] = await Promise.all([
      listToEnvelope(target.id, { onlyUnticked: false }),
      listToEnvelope(target.id, { onlyUnticked: true }),
    ]);
    const hasTickedItems = countEnvelope(all).items !== countEnvelope(unticked).items;
    return { name: all.d.n, hasTickedItems, all, unticked };
  }
  const envelope =
    target.kind === 'section'
      ? await sectionToEnvelope(target.id)
      : await subsectionToEnvelope(target.id);
  return { name: envelope.d.n, hasTickedItems: false, all: envelope, unticked: envelope };
}

/**
 * Reads the envelope(s) for the target each time the sheet opens, once, with no live updates
 * (PLAN §9.4). `loaded` is `null` until the reads resolve; `onFailure` runs when they throw
 * (the target was deleted meanwhile).
 */
export function useShareEnvelopes(
  isOpen: () => boolean,
  target: () => ShareTarget | null,
  onFailure: () => void,
): Readonly<Ref<LoadedShare | null>> {
  const loaded = ref<LoadedShare | null>(null);
  let latestRead = 0;

  async function read(current: ShareTarget): Promise<void> {
    latestRead += 1;
    const thisRead = latestRead;
    try {
      const result = await loadShare(current);
      if (thisRead === latestRead) {
        loaded.value = result;
      }
    } catch (error) {
      if (import.meta.env.DEV) {
        console.warn('useShareEnvelopes: could not read the target', error);
      }
      if (thisRead === latestRead) {
        onFailure();
      }
    }
  }

  // Watch the target's identity, not the object: a parent may pass a new object on every render.
  watch(
    () => [isOpen(), target()?.kind, target()?.id] as const,
    () => {
      loaded.value = null;
      latestRead += 1;
      const current = target();
      if (isOpen() && current !== null) {
        void read(current);
      }
    },
    { immediate: true },
  );

  return loaded;
}
