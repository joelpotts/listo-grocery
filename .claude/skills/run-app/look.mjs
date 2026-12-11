// Opens pages of the running Listo app in a headless browser and reports what a person would see:
// a screenshot, the accessibility tree, console errors, failed and third-party requests, and
// (optionally) an axe accessibility scan.
//
// Usage (from the repo root, with the dev or preview server running):
//   node .claude/skills/run-app/look.mjs [options] <route> [<route> ...]
// Routes are history-mode paths such as "/", "/library", "/lists/<id>", "/import#1.<code>".
// Options:
//   --base <url>          app URL (default http://localhost:5173; preview: http://localhost:4173)
//   --out <dir>           where screenshots go (default: a new folder in the OS temp dir; never the repo)
//   --mobile              Pixel 7 profile (Chromium) with touch
//   --iphone              iPhone 14 profile on WebKit (needs: npx playwright install webkit)
//   --viewport <WxH>      exact size, e.g. 360x640 (with --mobile/--iphone: keeps touch, changes the size)
//   --dark                prefers-color-scheme: dark (the default theme follows the system)
//   --reduced-motion      prefers-reduced-motion: reduce
//   --date <YYYY-MM-DD>   fix the browser clock at 12:00 local time (default list names, backup reminder)
//   --seed <file>         a Listo backup JSON (PLAN §10.1): its tables are written into IndexedDB
//                         before the routes load; "{}"-like empty data gives a first visit
//   --click <role=name>   click an element by ARIA role and accessible name after load, e.g.
//                         "button=Add from library"; repeatable, runs before --keys
//   --keys <keys>         comma-separated keys to press after load, e.g. "Tab,Tab,Enter"
//   --grayscale           take the screenshot in greyscale, to check states don't rely on colour
//   --offline             load each route once online, wait for the service worker, then reload offline
//                         (needs a production preview: --base http://localhost:4173)
//   --axe                 axe-core WCAG 2.1 A/AA scan; serious and critical issues count as problems
// Exit code 1 if any route had problems.
/* global document, window, indexedDB, navigator -- used inside page.evaluate, which runs in the browser */
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// Playwright is a dev dependency of the repo root package.
const requireFromRoot = createRequire(resolve('package.json'));
const { chromium, webkit, devices } = requireFromRoot('@playwright/test');

const DATA_TABLES = ['sections', 'subsections', 'items', 'lists', 'listItems'];

/** Prints a message and exits with code 2 (bad usage). */
function fail(message) {
  console.error(message);
  process.exit(2);
}

/** "360x640" → { width: 360, height: 640 }. */
function parseViewport(text) {
  const match = /^(\d+)x(\d+)$/.exec(text ?? '');
  if (match === null) {
    fail(`--viewport needs WIDTHxHEIGHT, e.g. 360x640 (got "${text}")`);
  }
  return { width: Number(match[1]), height: Number(match[2]) };
}

/** Reads a backup file and returns { tableName: records[] } for the data tables. */
function readSeed(path) {
  const backup = JSON.parse(readFileSync(path, 'utf8'));
  const data = backup.data ?? {};
  return Object.fromEntries(DATA_TABLES.map((table) => [table, data[table] ?? []]));
}

/** "button=Add from library" → { role: 'button', name: 'Add from library' }. */
function parseClick(text) {
  const separator = (text ?? '').indexOf('=');
  if (separator <= 0) {
    fail(`--click needs role=name, e.g. "button=Add from library" (got "${text}")`);
  }
  return { role: text.slice(0, separator), name: text.slice(separator + 1) };
}

/** The axe-core Playwright builder, loaded only when --axe is used. */
function loadAxeBuilder() {
  const axeModule = requireFromRoot('@axe-core/playwright');
  return axeModule.default ?? axeModule.AxeBuilder ?? axeModule;
}

const args = process.argv.slice(2);
const options = {
  base: 'http://localhost:5173',
  out: '',
  mobile: false,
  iphone: false,
  viewport: null,
  dark: false,
  reducedMotion: false,
  date: '',
  seed: null,
  clicks: [],
  keys: [],
  grayscale: false,
  offline: false,
  axe: false,
};
const routes = [];
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--base') {
    options.base = args[++i];
  } else if (arg === '--out') {
    options.out = args[++i];
  } else if (arg === '--mobile') {
    options.mobile = true;
  } else if (arg === '--iphone') {
    options.iphone = true;
  } else if (arg === '--viewport') {
    options.viewport = parseViewport(args[++i]);
  } else if (arg === '--dark') {
    options.dark = true;
  } else if (arg === '--reduced-motion') {
    options.reducedMotion = true;
  } else if (arg === '--date') {
    options.date = args[++i];
  } else if (arg === '--seed') {
    options.seed = readSeed(args[++i]);
  } else if (arg === '--click') {
    options.clicks.push(parseClick(args[++i]));
  } else if (arg === '--keys') {
    options.keys = (args[++i] ?? '').split(',').filter(Boolean);
  } else if (arg === '--grayscale') {
    options.grayscale = true;
  } else if (arg === '--offline') {
    options.offline = true;
  } else if (arg === '--axe') {
    options.axe = true;
  } else if (arg.startsWith('--')) {
    fail(`Unknown option ${arg}`);
  } else {
    routes.push(arg);
  }
}
if (routes.length === 0) {
  routes.push('/');
}
if (options.mobile && options.iphone) {
  fail('Use either --mobile or --iphone, not both');
}
const outDir = options.out || mkdtempSync(join(tmpdir(), 'listo-look-'));
const baseOrigin = new URL(options.base).origin;

/** Writes the seed tables into the app's IndexedDB (the app must have opened it once). */
async function seedDatabase(page, tables) {
  await page.goto(`${options.base}/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(
    async () => (await indexedDB.databases()).some((database) => database.name === 'listo'),
    undefined,
    { timeout: 10_000 },
  );
  await page.evaluate(
    (seedTables) =>
      new Promise((resolvePromise, rejectPromise) => {
        const request = indexedDB.open('listo');
        request.onerror = () => rejectPromise(request.error);
        request.onsuccess = () => {
          const database = request.result;
          const names = Object.keys(seedTables).filter((name) => database.objectStoreNames.contains(name));
          const transaction = database.transaction(names, 'readwrite');
          for (const name of names) {
            const store = transaction.objectStore(name);
            store.clear();
            for (const record of seedTables[name]) {
              store.put(record);
            }
          }
          transaction.oncomplete = () => {
            database.close();
            resolvePromise();
          };
          transaction.onerror = () => rejectPromise(transaction.error);
        };
      }),
    tables,
  );
}

const browserType = options.iphone ? webkit : chromium;
const browser = await browserType.launch();
const profile = options.iphone
  ? devices['iPhone 14']
  : options.mobile
    ? devices['Pixel 7']
    : { viewport: { width: 1280, height: 820 } };
const context = await browser.newContext({
  ...profile,
  ...(options.viewport ? { viewport: options.viewport } : {}),
  colorScheme: options.dark ? 'dark' : 'light',
  reducedMotion: options.reducedMotion ? 'reduce' : 'no-preference',
  serviceWorkers: 'allow',
});
const AxeBuilder = options.axe ? loadAxeBuilder() : null;
const suffix = [
  options.mobile ? '-mobile' : '',
  options.iphone ? '-iphone' : '',
  options.viewport ? `-${options.viewport.width}x${options.viewport.height}` : '',
  options.dark ? '-dark' : '',
  options.grayscale ? '-grey' : '',
  options.offline ? '-offline' : '',
].join('');

if (options.seed) {
  const seedPage = await context.newPage();
  await seedDatabase(seedPage, options.seed);
  await seedPage.close();
  console.log(
    `seeded: ${DATA_TABLES.map((table) => `${options.seed[table].length} ${table}`).join(', ')}`,
  );
}

let failed = false;
for (const route of routes) {
  const page = await context.newPage();
  if (options.date) {
    await page.clock.setFixedTime(new Date(`${options.date}T12:00:00`));
  }
  const problems = [];
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') {
      problems.push(`console.${message.type()}: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith(baseOrigin) && !url.startsWith('data:') && !url.startsWith('blob:')) {
      problems.push(`third-party request: ${url}`);
    }
  });
  page.on('requestfailed', (request) => {
    if (!options.offline) {
      problems.push(`failed request: ${request.url()}`);
    }
  });

  const url = `${options.base}${route.startsWith('/') ? route : `/${route}`}`;
  await page.goto(url, { waitUntil: 'networkidle' });
  if (options.offline) {
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload({ waitUntil: 'networkidle' });
    await context.setOffline(true);
    await page.reload({ waitUntil: 'load' });
  }
  for (const click of options.clicks) {
    await page.getByRole(click.role, { name: click.name }).first().click();
  }
  for (const key of options.keys) {
    await page.keyboard.press(key);
  }
  await page.waitForTimeout(250); // let sheets and toasts finish their ≤ 200 ms transitions

  const name = route.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 60) || 'home';
  const shot = join(outDir, `${name}${suffix}.png`);
  if (options.grayscale) {
    await page.addStyleTag({ content: 'html { filter: grayscale(1) !important; }' });
  }
  await page.screenshot({ path: shot, fullPage: true });

  const axeLines = [];
  if (AxeBuilder) {
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    for (const violation of results.violations) {
      const where = violation.nodes
        .slice(0, 3)
        .map((node) => node.target.join(' '))
        .join(' | ');
      const line = `axe ${violation.impact}: ${violation.id} (${violation.nodes.length}x) ${violation.help} at ${where}`;
      if (violation.impact === 'serious' || violation.impact === 'critical') {
        problems.push(line);
      } else {
        axeLines.push(line);
      }
    }
  }
  const tree = await page.locator('body').ariaSnapshot();
  writeFileSync(shot.replace(/\.png$/, '.aria.yml'), tree);
  const focused = await page.evaluate(() => {
    const element = document.activeElement;
    return element && element !== document.body
      ? `${element.tagName.toLowerCase()} "${(element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 60)}"`
      : 'body';
  });
  const theme = await page.evaluate(() => document.documentElement.dataset.theme ?? 'system');

  console.log(`\n=== ${route}  (url now: ${page.url()})`);
  console.log(`title: ${await page.title()}`);
  console.log(`theme attribute: ${theme}`);
  console.log(`screenshot: ${shot}`);
  console.log(`focused element: ${focused}`);
  console.log('accessibility tree:');
  console.log(tree.split('\n').slice(0, 60).join('\n'));
  if (AxeBuilder) {
    console.log(
      axeLines.length > 0
        ? `axe (minor/moderate, not counted as problems):\n  - ${axeLines.join('\n  - ')}`
        : 'axe: no minor or moderate issues',
    );
  }
  if (problems.length > 0) {
    failed = true;
    console.log('PROBLEMS:');
    for (const problem of problems) {
      console.log(`  - ${problem}`);
    }
  } else {
    console.log('problems: none');
  }
  if (options.offline) {
    await context.setOffline(false);
  }
  await page.close();
}

await browser.close();
process.exitCode = failed ? 1 : 0;
