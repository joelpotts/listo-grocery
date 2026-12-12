import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetClock } from '@/db/clock';
import { noteFirstData, requestPersistenceOnce } from '@/db/firstData';
import { getMeta } from '@/db/metaRepo';
import { db } from '@/db/schema';

import { fixedClock, resetDb } from '../helpers/db';

beforeEach(resetDb);
afterEach(() => {
  resetClock();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('noteFirstData', () => {
  it('sets firstDataAt once and keeps the first value', async () => {
    const clock = fixedClock(5000);

    await noteFirstData();
    clock.advance(1000);
    await noteFirstData();

    expect(await getMeta('firstDataAt')).toBe(5000);
  });

  it('asks for persistent storage once across three calls', async () => {
    const persist = vi.fn().mockResolvedValue(true);
    vi.stubGlobal('navigator', { storage: { persist } });

    await noteFirstData();
    await noteFirstData();
    await noteFirstData();

    expect(persist).toHaveBeenCalledTimes(1);
    expect(await getMeta('persistRequested')).toBe(true);
  });

  it('does not throw and marks persistRequested when persist rejects', async () => {
    const persist = vi.fn().mockRejectedValue(new Error('denied'));
    vi.stubGlobal('navigator', { storage: { persist } });

    await expect(noteFirstData()).resolves.toBeUndefined();

    expect(await getMeta('persistRequested')).toBe(true);
  });

  it('does not throw and marks persistRequested when navigator.storage is missing', async () => {
    vi.stubGlobal('navigator', {});

    await expect(noteFirstData()).resolves.toBeUndefined();

    expect(await getMeta('persistRequested')).toBe(true);
  });
});

describe('requestPersistenceOnce', () => {
  it('does not throw when recording persistRequested fails', async () => {
    vi.stubGlobal('navigator', {});
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(db.meta, 'put').mockRejectedValueOnce(new Error('boom'));

    await expect(requestPersistenceOnce()).resolves.toBeUndefined();

    expect(await getMeta('persistRequested')).toBeUndefined();
  });
});
