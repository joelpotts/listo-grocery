import { now } from '@/db/clock';
import { getMeta, setMeta } from '@/db/metaRepo';

/** Records the first saved data and asks for persistent storage once (PLAN §6.2, D6). */
export async function noteFirstData(): Promise<void> {
  if ((await getMeta('firstDataAt')) === undefined) {
    await setMeta('firstDataAt', now());
  }
  if ((await getMeta('persistRequested')) === undefined) {
    await requestPersistentStorage();
    await setMeta('persistRequested', true);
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
