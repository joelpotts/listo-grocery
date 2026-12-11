import { afterEach, describe, expect, it } from 'vitest';

import { now, resetClock } from '@/db/clock';
import { db } from '@/db/schema';
import { fixedClock, resetDb } from './db';

afterEach(resetClock);

describe('resetDb', () => {
  it('leaves all six tables empty', async () => {
    await db.sections.put({ id: 's1', name: 'Dinner', order: 0, createdAt: 1, updatedAt: 1 });
    await db.meta.put({ key: 'theme', value: 'dark' });

    await resetDb();

    for (const table of db.tables) {
      expect(await table.count()).toBe(0);
    }
    expect(db.tables).toHaveLength(6);
  });
});

describe('fixedClock', () => {
  it('starts at the given time and moves by advance', () => {
    const clock = fixedClock(5000);

    expect(now()).toBe(5000);
    clock.advance(1000);
    expect(now()).toBe(6000);
    expect(clock.now()).toBe(6000);
  });

  it('is undone by resetClock', () => {
    fixedClock(5000);

    resetClock();

    expect(Math.abs(now() - Date.now())).toBeLessThan(1000);
  });
});
