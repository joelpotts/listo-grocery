const systemClock = (): number => Date.now();

let clock: () => number = systemClock;

/** The current time in epoch ms; every repository reads time through this (PLAN §4.3). */
export function now(): number {
  return clock();
}

/** Replaces the clock; for tests. */
export function setClock(newClock: () => number): void {
  clock = newClock;
}

/** Puts back `Date.now`. */
export function resetClock(): void {
  clock = systemClock;
}
