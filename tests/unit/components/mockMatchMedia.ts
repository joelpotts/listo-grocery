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

export interface MockedViewport {
  /** Changes the viewport width and notifies every `min-width` query. */
  setWidth: (widthPx: number) => void;
}

const MIN_WIDTH_QUERY = /^\(min-width:\s*(\d+)px\)$/;
const STANDALONE_QUERY = '(display-mode: standalone)';

/**
 * Replaces `window.matchMedia` with a viewport of `widthPx`: `(min-width: Npx)` queries follow the
 * width and `(display-mode: standalone)` follows `isStandalone`; any other query never matches.
 */
export function mockViewport(
  widthPx: number,
  options: { isStandalone?: boolean } = {},
): MockedViewport {
  let width = widthPx;
  const queries = new Set<{ query: string; listeners: Set<ChangeListener> }>();

  function matches(query: string): boolean {
    const minWidth = MIN_WIDTH_QUERY.exec(query)?.[1];
    if (minWidth !== undefined) {
      return width >= Number(minWidth);
    }
    return query === STANDALONE_QUERY && options.isStandalone === true;
  }

  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => {
      const entry = { query, listeners: new Set<ChangeListener>() };
      queries.add(entry);
      return {
        media: query,
        get matches() {
          return matches(query);
        },
        addEventListener: (_type: string, listener: ChangeListener) =>
          entry.listeners.add(listener),
        removeEventListener: (_type: string, listener: ChangeListener) =>
          entry.listeners.delete(listener),
      };
    }),
  );

  return {
    setWidth(next) {
      width = next;
      queries.forEach(({ query, listeners }) => {
        listeners.forEach((listener) =>
          listener({ matches: matches(query) } as MediaQueryListEvent),
        );
      });
    },
  };
}
