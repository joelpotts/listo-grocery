/** Width from which the top navbar replaces the app bar and menu (PLAN §8.1, D12). */
export const BREAKPOINT_NAVBAR_PX = 768;

/** Width from which pages use several columns and sheets become dialogs (PLAN §8.1, D12). */
export const BREAKPOINT_WIDE_PX = 1024;

// CSS can't use custom properties in media queries: components write
// `@media (min-width: 768px)` and `@media (min-width: 1024px)` and cite this file.
