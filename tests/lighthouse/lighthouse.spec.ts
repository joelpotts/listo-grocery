import { readFileSync, writeFileSync } from 'node:fs';

import { chromium, expect, test } from '@playwright/test';
import lighthouse from 'lighthouse';

import { seedDatabase } from '../e2e/helpers/seed';

const sampleBackup = JSON.parse(
  readFileSync('.claude/skills/run-app/fixtures/sample-backup.json', 'utf8'),
) as { data: Parameters<typeof seedDatabase>[1] };

const DEBUGGING_PORT = 9229;
const BASE_URL = 'http://localhost:4299';
const PAGES = ['/', '/library'];
const THRESHOLDS = { performance: 90, accessibility: 95, 'best-practices': 95 };

type Category = keyof typeof THRESHOLDS;
type Scores = Record<Category, number>;

/** Today as YYYY-MM-DD in local time. */
function today(): string {
  const now = new Date();
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// eslint-disable-next-line no-empty-pattern -- Playwright needs a destructuring pattern; no fixture is used.
test('Lighthouse: mobile scores meet PLAN §15.4 on / and /library', async ({}, testInfo) => {
  // A persistent context is the browser's default context, so the tab Lighthouse opens sees the seeded IndexedDB.
  const context = await chromium.launchPersistentContext(testInfo.outputPath('profile'), {
    baseURL: BASE_URL,
    args: [`--remote-debugging-port=${DEBUGGING_PORT}`],
  });
  const results = new Map<string, Scores>();
  let version = '';
  try {
    const page = context.pages()[0] ?? (await context.newPage());
    await seedDatabase(page, sampleBackup.data);

    for (const path of PAGES) {
      const run = await lighthouse(`${BASE_URL}${path}`, {
        port: DEBUGGING_PORT,
        output: 'json',
        logLevel: 'error',
        onlyCategories: ['performance', 'accessibility', 'best-practices'],
        formFactor: 'mobile',
        disableStorageReset: true,
      });
      if (run === undefined) {
        throw new Error(`Lighthouse returned no result for ${path}`);
      }
      version = run.lhr.lighthouseVersion;
      const categories = run.lhr.categories;
      results.set(path, {
        performance: Math.round((categories['performance']?.score ?? 0) * 100),
        accessibility: Math.round((categories['accessibility']?.score ?? 0) * 100),
        'best-practices': Math.round((categories['best-practices']?.score ?? 0) * 100),
      });
    }
  } finally {
    await context.close();
  }

  const rows = PAGES.map((path) => {
    const scores = results.get(path);
    return `| \`${path}\` | ${scores?.performance} | ${scores?.accessibility} | ${scores?.['best-practices']} |`;
  });
  writeFileSync(
    'docs/lighthouse.md',
    [
      '# Lighthouse (mobile)',
      '',
      `Date: ${today()}`,
      `Lighthouse: ${version}`,
      '',
      'Run with `npm run lighthouse` against the production build, with the sample data seeded.',
      `Thresholds (PLAN §15.4): Performance >= ${THRESHOLDS.performance}, Accessibility >= ${THRESHOLDS.accessibility}, Best Practices >= ${THRESHOLDS['best-practices']}.`,
      '',
      '| Page | Performance | Accessibility | Best Practices |',
      '|---|---|---|---|',
      ...rows,
      '',
    ].join('\n'),
  );

  for (const path of PAGES) {
    const scores = results.get(path);
    for (const [category, minimum] of Object.entries(THRESHOLDS)) {
      expect(scores?.[category as Category], `${path} ${category}`).toBeGreaterThanOrEqual(minimum);
    }
  }
});
