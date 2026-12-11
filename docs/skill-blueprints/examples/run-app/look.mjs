// Opens pages of the running web app in headless Chromium and reports what a person would see:
// a screenshot, the accessibility tree, console errors and any request to another origin.
//
// Usage (from the repo root, with the dev server running):
//   node .claude/skills/run-app/look.mjs [options] <route> [<route> ...]
// Routes are hash routes such as "/", "/p/AQUFEBEAGACANCFCNDIt", "/daily/2026-12-09".
// Options:
//   --base <url>        app URL (default http://localhost:5173)
//   --out <dir>         where screenshots go (default: a new folder in the OS temp dir)
//   --mobile            iPhone-sized viewport with touch
//   --dark              prefers-color-scheme: dark
//   --reduced-motion    prefers-reduced-motion: reduce
//   --date <YYYY-MM-DD> fix the browser clock at 12:00 local time on that date
//   --tz <zone>         browser time zone, e.g. Pacific/Auckland (default: the machine's)
//   --keys <keys>       comma-separated keys to press after load, e.g. "Tab,Tab,Enter"
//   --viewport <WxH>    viewport size, e.g. 360x640 (with --mobile: keeps touch, changes the size)
//   --grayscale         take the screenshot in greyscale, to check states don't rely on colour
//   --storage <file>    JSON object of localStorage entries ({ "bp:v1:settings": {...} }) set
//                       before each page loads; values that aren't strings are JSON-encoded
//   --axe               run an axe-core WCAG 2.2 A/AA scan; serious and critical issues count as problems
/* global document -- used inside page.evaluate, which runs in the browser */
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// Playwright is a dev dependency of apps/web, so resolve it from there.
const requireFromWeb = createRequire(resolve('apps/web/package.json'));
const { chromium, devices } = requireFromWeb('@playwright/test');

/** The axe-core Playwright builder, loaded only when --axe is used. */
function loadAxeBuilder() {
  const axeModule = requireFromWeb('@axe-core/playwright');
  return axeModule.default ?? axeModule.AxeBuilder ?? axeModule;
}

/** "360x640" → { width: 360, height: 640 }; exits with a message on anything else. */
function parseViewport(text) {
  const match = /^(\d+)x(\d+)$/.exec(text ?? '');
  if (match === null) {
    console.error(`--viewport needs WIDTHxHEIGHT, e.g. 360x640 (got "${text}")`);
    process.exit(2);
  }
  return { width: Number(match[1]), height: Number(match[2]) };
}

/** Reads the --storage file into string values ready for localStorage. */
function readStorage(path) {
  const parsed = JSON.parse(readFileSync(path, 'utf8'));
  return Object.fromEntries(
    Object.entries(parsed).map(([key, value]) => [
      key,
      typeof value === 'string' ? value : JSON.stringify(value),
    ]),
  );
}

const args = process.argv.slice(2);
const options = {
  base: 'http://localhost:5173',
  out: '',
  mobile: false,
  dark: false,
  reducedMotion: false,
  date: '',
  tz: '',
  keys: [],
  viewport: null,
  grayscale: false,
  storage: null,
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
  } else if (arg === '--dark') {
    options.dark = true;
  } else if (arg === '--reduced-motion') {
    options.reducedMotion = true;
  } else if (arg === '--date') {
    options.date = args[++i];
  } else if (arg === '--tz') {
    options.tz = args[++i];
  } else if (arg === '--keys') {
    options.keys = args[++i].split(',');
  } else if (arg === '--viewport') {
    options.viewport = parseViewport(args[++i]);
  } else if (arg === '--grayscale') {
    options.grayscale = true;
  } else if (arg === '--storage') {
    options.storage = readStorage(args[++i]);
  } else if (arg === '--axe') {
    options.axe = true;
  } else {
    routes.push(arg);
  }
}
if (routes.length === 0) {
  routes.push('/');
}
const outDir = options.out || mkdtempSync(join(tmpdir(), 'balloons-look-'));

const browser = await chromium.launch();
const context = await browser.newContext({
  ...(options.mobile ? devices['iPhone 13'] : { viewport: { width: 1280, height: 800 } }),
  ...(options.viewport ? { viewport: options.viewport } : {}),
  colorScheme: options.dark ? 'dark' : 'light',
  reducedMotion: options.reducedMotion ? 'reduce' : 'no-preference',
  ...(options.tz ? { timezoneId: options.tz } : {}),
});
if (options.storage) {
  // Runs before the app's own scripts on every page, so each route starts from this exact state.
  await context.addInitScript((entries) => {
    localStorage.clear();
    for (const [key, value] of Object.entries(entries)) {
      localStorage.setItem(key, value);
    }
  }, options.storage);
}
const AxeBuilder = options.axe ? loadAxeBuilder() : null;
const baseOrigin = new URL(options.base).origin;
const suffix = [
  options.mobile ? '-mobile' : '',
  options.viewport ? `-${options.viewport.width}x${options.viewport.height}` : '',
  options.dark ? '-dark' : '',
  options.grayscale ? '-grey' : '',
].join('');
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
  page.on('requestfailed', (request) => problems.push(`failed request: ${request.url()}`));

  await page.goto(`${options.base}/#${route}`, { waitUntil: 'networkidle' });
  for (const key of options.keys) {
    await page.keyboard.press(key);
  }
  const name = route.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'home';
  const shot = join(outDir, `${name}${suffix}.png`);
  if (options.grayscale) {
    await page.addStyleTag({ content: 'html { filter: grayscale(1) !important; }' });
  }
  await page.screenshot({ path: shot, fullPage: true });
  const axeLines = [];
  if (AxeBuilder) {
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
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
    const el = document.activeElement;
    return el && el !== document.body
      ? `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 60)}"`
      : 'body';
  });

  console.log(`\n=== #${route}  (url now: ${page.url()})`);
  console.log(`title: ${await page.title()}`);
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
  await page.close();
}

await browser.close();
process.exitCode = failed ? 1 : 0;
