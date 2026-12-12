import { expect, test } from './fixtures';

const ICONS = [
  { url: '/icons/icon-192.png', sizePx: 192 },
  { url: '/icons/icon-512.png', sizePx: 512 },
  { url: '/icons/icon-512-maskable.png', sizePx: 512 },
  { url: '/apple-touch-icon.png', sizePx: 180 },
];

const NO_SERVICE_WORKER = 'Playwright WebKit has no service worker support';

test('J10: the manifest has every required field', async ({ request }) => {
  const response = await request.get('/manifest.webmanifest');
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest).toMatchObject({
    name: 'Listo',
    short_name: 'Listo',
    description: 'Shopping lists from your own library of sections. Works offline.',
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    theme_color: '#FFFFFF',
    background_color: '#F2F4F1',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: '/icons/icon-512-maskable.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  });
  expect(manifest).not.toHaveProperty('orientation');
});

for (const { url, sizePx } of ICONS) {
  test(`J10: ${url} is a ${sizePx}px PNG`, async ({ page, request }) => {
    const response = await request.get(url);
    expect(response.headers()['content-type']).toBe('image/png');
    await page.goto('/');
    const size = await page.evaluate(async (iconUrl) => {
      const blob = await (await fetch(iconUrl)).blob();
      const bitmap = await createImageBitmap(blob);
      return { width: bitmap.width, height: bitmap.height };
    }, url);
    expect(size).toEqual({ width: sizePx, height: sizePx });
  });
}

test('J10: a service worker controls the page after a reload', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', NO_SERVICE_WORKER);
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
});

test('J10: the service worker precaches the app shell and icons', async ({
  request,
  browserName,
}) => {
  test.skip(browserName === 'webkit', NO_SERVICE_WORKER);
  const script = await (await request.get('/sw.js')).text();
  for (const url of [
    'index.html',
    'theme-init.js',
    'favicon.svg',
    'icons/icon.svg',
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/icon-512-maskable.png',
    'apple-touch-icon.png',
    'manifest.webmanifest',
  ]) {
    expect(script, url).toContain(url);
  }
});

// D17: the placeholder icon has no mark, so this only checks nothing white leaks outside the safe zone.
// When the owner's logo lands (LST-30), add back `expect(result.whiteCount).toBeGreaterThan(0)` if the mark is white.
test('J10: the maskable icon keeps its mark inside the safe zone', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'Desktop Chrome', 'One browser is enough for pixel checks');
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const blob = await (await fetch('/icons/icon-512-maskable.png')).blob();
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(bitmap, 0, 0);
    const { data, width } = context.getImageData(0, 0, canvas.width, canvas.height);
    let whiteCount = 0;
    let farthestPx = 0;
    for (let index = 0; index < data.length; index += 4) {
      if (data[index]! > 200 && data[index + 1]! > 200 && data[index + 2]! > 200) {
        const pixel = index / 4;
        const x = pixel % width;
        const y = Math.floor(pixel / width);
        whiteCount += 1;
        farthestPx = Math.max(farthestPx, Math.hypot(x - 256, y - 256));
      }
    }
    return { whiteCount, farthestPx };
  });
  expect(result.farthestPx).toBeLessThanOrEqual(204.8);
});
