import type { VitePWAOptions } from 'vite-plugin-pwa';

/** Service worker and manifest options (PLAN §11). Kept apart from vite.config.ts so tests can read them. */
export const pwaOptions: Partial<VitePWAOptions> = {
  // PLAN §11.2 (P1): a new worker waits until every Listo window is closed; no update prompt, no reload.
  registerType: 'prompt',
  injectRegister: null,
  devOptions: { enabled: false },
  workbox: {
    skipWaiting: false,
    clientsClaim: false,
    globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
    navigateFallback: '/index.html',
    navigateFallbackDenylist: [/^\/assets\//],
  },
  manifest: {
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
  },
};
