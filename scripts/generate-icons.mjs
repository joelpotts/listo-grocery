// Renders the committed PNG icons from the SVG sources (LST-22). Run with `npm run icons`.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

const root = new URL('../', import.meta.url);

const OUTPUTS = [
  { file: 'public/icons/icon-192.png', source: 'icon.svg', sizePx: 192 },
  { file: 'public/icons/icon-512.png', source: 'icon.svg', sizePx: 512 },
  { file: 'public/icons/icon-512-maskable.png', source: 'icon-maskable.svg', sizePx: 512 },
  { file: 'public/apple-touch-icon.png', source: 'icon-maskable.svg', sizePx: 180 },
];

async function renderPng(browser, svgText, sizePx) {
  const page = await browser.newPage({ viewport: { width: sizePx, height: sizePx } });
  const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svgText).toString('base64')}`;
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}img{display:block;width:${sizePx}px;height:${sizePx}px}</style><img src="${dataUrl}" alt="">`,
  );
  await page.waitForFunction(() => document.images[0]?.complete);
  const png = await page.screenshot({ omitBackground: true });
  await page.close();
  return png;
}

const browser = await chromium.launch();
try {
  for (const { file, source, sizePx } of OUTPUTS) {
    const svgText = await readFile(new URL(`scripts/icon-sources/${source}`, root), 'utf8');
    const png = await renderPng(browser, svgText, sizePx);
    await writeFile(fileURLToPath(new URL(file, root)), png);
  }
} finally {
  await browser.close();
}
