import { defineConfig } from '@playwright/test';

const PORT = 4299;

// PLAN §15.4: the Lighthouse run. `npm run lighthouse` builds first, so the server only previews.
export default defineConfig({
  testDir: 'tests/lighthouse',
  workers: 1,
  retries: 0,
  timeout: 180_000,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [{ name: 'Chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: `PORT=${PORT} npm run preview`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
