import { readdirSync, readFileSync } from 'node:fs';

import { expect, test } from './fixtures';

/** Every built JS file: the app chunks and the service worker files. */
function builtScripts(): string {
  const top = readdirSync('dist').filter((file) => file.endsWith('.js'));
  const assets = readdirSync('dist/assets').filter((file) => file.endsWith('.js'));
  return [...top.map((file) => `dist/${file}`), ...assets.map((file) => `dist/assets/${file}`)]
    .map((path) => readFileSync(path, 'utf8'))
    .join('\n');
}

test('the build serves the third-party licences', async ({ request }) => {
  const response = await request.get('/third-party-licenses.txt');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('text/plain');
  const text = await response.text();
  for (const name of ['dexie', 'vue', 'qr-scanner', 'jsQR', 'Lucide icons', 'zod']) {
    expect(text, name).toMatch(new RegExp(`^- ${name} `, 'm'));
  }
});

test('every Workbox module in the build has its licence listed', async ({ request }) => {
  const text = await (await request.get('/third-party-licenses.txt')).text();
  const modules = new Set([...builtScripts().matchAll(/workbox:([a-z-]+):/g)].map((m) => m[1]));
  expect(modules.size).toBeGreaterThan(0);
  for (const module of modules) {
    expect(text, `workbox-${module}`).toMatch(new RegExp(`^- workbox-${module} `, 'm'));
  }
});
