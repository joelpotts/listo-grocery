import { now } from '@/db/clock';
import { getMeta, setMeta } from '@/db/metaRepo';

/** Records the first saved data and asks for persistent storage once (PLAN §6.2, D6). */
export async function noteFirstData(): Promise<void> {
  await recordFirstDataAt();
  await requestPersistenceOnce();
}

/**
 * Sets `firstDataAt` to now when it is unset (D6). Joins a running transaction that includes
 * `meta`, so a write that adds data can record it atomically (PLAN §10.4 step 3).
 */
export async function recordFirstDataAt(): Promise<void> {
  if ((await getMeta('firstDataAt')) === undefined) {
    await setMeta('firstDataAt', now());
  }
}

/**
 * Asks for persistent storage once and marks `persistRequested` (PLAN §6.2). Never throws:
 * persistence is a nicety, so a failure here must not fail the write that came before it.
 * Call it outside any transaction (`navigator.storage.persist` is not IndexedDB).
 */
export async function requestPersistenceOnce(): Promise<void> {
  try {
    if ((await getMeta('persistRequested')) === undefined) {
      await requestPersistentStorage();
      await setMeta('persistRequested', true);
    }
  } catch (error) {
    if (import.meta.env.DEV) {
      console.warn('requestPersistenceOnce: could not record the request', error);
    }
  }
}

/** Asks the browser to keep the data; unsupported or refused requests are fine (PLAN §6.2). */
async function requestPersistentStorage(): Promise<void> {
  if (typeof navigator === 'undefined' || typeof navigator.storage?.persist !== 'function') {
    return;
  }
  try {
    await navigator.storage.persist();
  } catch {
    // Persistence is a nicety: the app works the same when the request fails.
  }
}
