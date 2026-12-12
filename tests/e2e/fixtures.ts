import { test as base } from '@playwright/test';

import { startGuards } from './helpers/guards';

interface GuardOptions {
  /** Set with `test.use({ allowConsoleErrors: true })` in a spec that triggers console errors on purpose. */
  allowConsoleErrors: boolean;
}

/**
 * Playwright `test` for every spec: an automatic guard fails the test on a console
 * error, page error, CSP violation or request to another origin (PLAN §14.1, §14.3).
 */
export const test = base.extend<{ guards: void } & GuardOptions>({
  allowConsoleErrors: [false, { option: true }],
  guards: [
    async ({ context, baseURL, allowConsoleErrors }, use) => {
      const guards = await startGuards(context, new URL(baseURL ?? 'http://localhost').origin);
      await use();
      await guards.assertClean({ allowConsoleErrors });
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
