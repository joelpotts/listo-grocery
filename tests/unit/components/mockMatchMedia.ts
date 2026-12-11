import { vi } from 'vitest';

type ChangeListener = (event: MediaQueryListEvent) => void;

export interface MockedMedia {
  /** Sets whether the query matches and notifies its listeners. */
  setMatches: (matches: boolean) => void;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
}

/** Replaces `window.matchMedia` with a single mocked query that starts as `matches`. */
export function mockMatchMedia(matches: boolean): MockedMedia {
  const listeners = new Set<ChangeListener>();
  let current = matches;
  const addEventListener = vi.fn((_type: string, listener: ChangeListener) => {
    listeners.add(listener);
  });
  const removeEventListener = vi.fn((_type: string, listener: ChangeListener) => {
    listeners.delete(listener);
  });

  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      media: query,
      get matches() {
        return current;
      },
      addEventListener,
      removeEventListener,
    })),
  );

  return {
    setMatches(next) {
      current = next;
      listeners.forEach((listener) => listener({ matches: next } as MediaQueryListEvent));
    },
    addEventListener,
    removeEventListener,
  };
}
