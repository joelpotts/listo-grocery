import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

import packageJson from './package.json' with { type: 'json' };
import { pwaOptions } from './pwa.config';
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

export default defineConfig({
  plugins: [vue(), VitePWA(pwaOptions), noEvalGlobalPlugin, vercelHeadersPlugin],
  define: {
    __APP_VERSION__: JSON.stringify(packageJson.version),
    __BUILD_DATE__: JSON.stringify(Date.now()),
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  preview: { port: Number(process.env.PORT ?? 4173), strictPort: true },
});
