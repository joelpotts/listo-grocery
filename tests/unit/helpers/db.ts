import { setClock } from '@/db/clock';
import { db } from '@/db/schema';

/** Empties the database by deleting and reopening it. */
export async function resetDb(): Promise<void> {
  await db.delete();
  await db.open();
}

/** Installs a clock that starts at `startMs` and only moves with `advance`. Call `resetClock()` after. */
export function fixedClock(startMs: number): { now: () => number; advance: (ms: number) => void } {
  let current = startMs;
  const now = (): number => current;
  setClock(now);
  return {
    now,
    advance(ms: number): void {
      current += ms;
    },
  };
}
