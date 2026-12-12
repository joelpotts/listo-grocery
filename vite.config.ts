import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

import packageJson from './package.json' with { type: 'json' };
import { pwaOptions } from './pwa.config';
import { thirdPartyLicensesPlugin } from './scripts/thirdPartyLicenses';
import { headersFor } from './scripts/vercelHeaders';
import type { VercelConfig } from './scripts/vercelHeaders';

const vercelConfig = JSON.parse(readFileSync('vercel.json', 'utf8')) as VercelConfig;

/** Serves `vite preview` with the headers of vercel.json (PLAN §14.3), the single source. */
const vercelHeadersPlugin: Plugin = {
  name: 'listo-vercel-headers',
  configurePreviewServer(server) {
    server.middlewares.use((request, response, next) => {
      const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
      for (const [name, value] of Object.entries(headersFor(pathname, vercelConfig))) {
        response.setHeader(name, value);
      }
      next();
    });
  },
};

const WEBPACK_GLOBAL_EVAL = 'g = g || new Function("return this")();';

/**
 * vuedraggable's bundled webpack `global` shim calls `new Function("return this")()`,
 * which the CSP blocks (no 'unsafe-eval', PLAN §14.3) and reports as a violation even
 * though the code catches the error. `globalThis` gives the same result without eval.
 */
const noEvalGlobalPlugin: Plugin = {
  name: 'listo-no-eval-global',
  transform(code, id) {
    if (!id.includes('/vuedraggable/dist/') || !code.includes(WEBPACK_GLOBAL_EVAL)) return null;
    return code.replace(WEBPACK_GLOBAL_EVAL, 'g = g || globalThis;');
  },
};

const SERVICE_WORKER_NOTE =
  'Bundled into the service worker (sw.js and workbox-*.js) by vite-plugin-pwa.';
const HELPER_NOTE = 'Small runtime helpers that the build adds to the app bundle.';

/** Ships every third-party licence with the app (dist/third-party-licenses.txt). */
const licensesPlugin = thirdPartyLicensesPlugin(fileURLToPath(new URL('.', import.meta.url)), [
  ...['workbox-core', 'workbox-precaching', 'workbox-routing', 'workbox-strategies'].map(
    (name) => ({ kind: 'package' as const, name, note: SERVICE_WORKER_NOTE }),
  ),
  { kind: 'package', name: 'vite', note: HELPER_NOTE, cutAt: '# Licenses of bundled dependencies' },
  { kind: 'package', name: 'rolldown', note: HELPER_NOTE },
  { kind: 'package', name: '@vitejs/plugin-vue', note: HELPER_NOTE },
  { kind: 'package', name: 'vite-plugin-pwa', note: 'The service worker registration code.' },
  {
    kind: 'file',
    name: 'jsQR',
    version: '1.4.0',
    license: 'Apache-2.0',
    note: 'Vendored inside qr-scanner (its scanner worker is based on jsQR, a port of the ZXing library, Apache-2.0).',
    files: ['scripts/licenses/jsqr.LICENSE.txt'],
  },
  {
    kind: 'file',
    name: 'Lucide icons',
    version: '1.90.0',
    license: 'ISC, and MIT for the icons derived from Feather',
    note: 'Icon shapes copied into src/components/icons.ts.',
    files: ['src/components/icons.LICENSE.txt'],
  },
]);

export default defineConfig({
  plugins: [vue(), VitePWA(pwaOptions), noEvalGlobalPlugin, vercelHeadersPlugin, licensesPlugin],
  define: {
    __APP_VERSION__: JSON.stringify(packageJson.version),
    __BUILD_DATE__: JSON.stringify(Date.now()),
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  preview: { port: Number(process.env.PORT ?? 4173), strictPort: true },
});
