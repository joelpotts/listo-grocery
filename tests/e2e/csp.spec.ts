import { readFileSync } from 'node:fs';

import { headersFor } from '../../scripts/vercelHeaders';
import type { VercelConfig } from '../../scripts/vercelHeaders';

import { expect, test } from './fixtures';

const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as VercelConfig;

function expectHeaders(actual: Record<string, string>, pathname: string): void {
  for (const [name, value] of Object.entries(headersFor(pathname, config))) {
    expect(actual[name.toLowerCase()], `${name} on ${pathname}`).toBe(value);
  }
}

test('J12: pages and assets carry the headers of vercel.json', async ({ request }) => {
  const home = await request.get('/');
  const indexHtml = await home.text();
  const scriptPath = /src="(\/assets\/[^"]+\.js)"/.exec(indexHtml)?.[1];
  expect(scriptPath, 'a built script in index.html').toBeTruthy();

  const paths = [
    '/',
    '/library',
    scriptPath!,
    '/sw.js',
    '/manifest.webmanifest',
    '/index.html',
    '/theme-init.js',
  ];
  for (const pathname of paths) {
    const response = await request.get(pathname);
    expect(response.ok(), pathname).toBe(true);
    expectHeaders(response.headers(), pathname);
  }

  const assetResponse = await request.get(scriptPath!);
  expect(assetResponse.headers()['cache-control']).toBe('public, max-age=31536000, immutable');
  for (const pathname of ['/sw.js', '/manifest.webmanifest', '/index.html', '/theme-init.js']) {
    expect((await request.get(pathname)).headers()['cache-control']).toBe('no-cache');
  }
});

test('J12: the main routes record no violation, console error or foreign request', async ({
  page,
}) => {
  for (const route of ['/', '/library', '/import', '/settings', '/archive', '/no-such-page']) {
    await page.goto(route);
    await expect(page.locator('#app')).not.toBeEmpty();
    await page.waitForLoadState('networkidle');
  }
});

test.describe('guard self-test', () => {
  test.fail('an injected inline <style> element fails the test', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      const style = document.createElement('style');
      style.textContent = 'body{}';
      document.head.append(style);
    });
    await page.waitForTimeout(200);
  });
});
