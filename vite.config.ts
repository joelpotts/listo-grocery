import { fileURLToPath, URL } from 'node:url';

import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

import packageJson from './package.json' with { type: 'json' };
import { pwaOptions } from './pwa.config';

export default defineConfig({
  plugins: [vue(), VitePWA(pwaOptions)],
  define: { __APP_VERSION__: JSON.stringify(packageJson.version) },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  preview: { port: Number(process.env.PORT ?? 4173), strictPort: true },
});
