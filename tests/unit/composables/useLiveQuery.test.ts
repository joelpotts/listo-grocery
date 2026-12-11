import { effectScope, nextTick, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useLiveQuery } from '@/composables/useLiveQuery';
import { db } from '@/db/schema';
import { resetDb } from '../helpers/db';

const section = (id: string, name: string) => ({ id, name, order: 0, createdAt: 1, updatedAt: 1 });

async function settle(): Promise<void> {
  await vi.waitFor(() => undefined);
  await new Promise((resolve) => setTimeout(resolve, 20));
}

beforeEach(resetDb);
afterEach(() => {
  vi.restoreAllMocks();
});

describe('useLiveQuery', () => {
  it('is undefined before the first emission, then the result', async () => {
    await db.sections.put(section('s1', 'Dinner'));
    const scope = effectScope();
    const names = scope.run(() =>
      useLiveQuery(async () => (await db.sections.toArray()).map((s) => s.name)),
    );

    expect(names?.value).toBeUndefined();
    await vi.waitFor(() => expect(names?.value).toEqual(['Dinner']));
    scope.stop();
  });

  it('starts at the initial value', async () => {
    const scope = effectScope();
    const names = scope.run(() => useLiveQuery(() => db.sections.count(), [], 0));

    expect(names?.value).toBe(0);
    scope.stop();
  });

  it('updates after a write', async () => {
    const scope = effectScope();
    const count = scope.run(() => useLiveQuery(() => db.sections.count()));
    await vi.waitFor(() => expect(count?.value).toBe(0));

    await db.sections.put(section('s1', 'Dinner'));

    await vi.waitFor(() => expect(count?.value).toBe(1));
    scope.stop();
  });

  it('re-subscribes when a dep changes', async () => {
    await db.sections.bulkPut([section('s1', 'Dinner'), section('s2', 'Lunch')]);
    const id = ref('s1');
    const scope = effectScope();
    const name = scope.run(() =>
      useLiveQuery(async () => (await db.sections.get(id.value))?.name, id),
    );
    await vi.waitFor(() => expect(name?.value).toBe('Dinner'));

    id.value = 's2';
    await nextTick();

    await vi.waitFor(() => expect(name?.value).toBe('Lunch'));
    scope.stop();
  });

  it('stops updating after the scope is disposed', async () => {
    const scope = effectScope();
    const count = scope.run(() => useLiveQuery(() => db.sections.count()));
    await vi.waitFor(() => expect(count?.value).toBe(0));

    scope.stop();
    await db.sections.put(section('s1', 'Dinner'));
    await settle();

    expect(count?.value).toBe(0);
  });

  it('keeps the last value and warns once when the querier throws', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fail = ref(false);
    const scope = effectScope();
    const count = scope.run(() =>
      useLiveQuery(async () => {
        const total = await db.sections.count();
        if (fail.value) {
          throw new Error('query failed');
        }
        return total;
      }),
    );
    await vi.waitFor(() => expect(count?.value).toBe(0));

    fail.value = true;
    await db.sections.put(section('s1', 'Dinner'));
    await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(1));

    expect(count?.value).toBe(0);
    scope.stop();
  });
});
