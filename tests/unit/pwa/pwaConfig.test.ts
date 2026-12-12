import { describe, expect, it } from 'vitest';

import { pwaOptions } from '../../../pwa.config';

describe('pwaOptions', () => {
  it('never takes over or reloads open pages (P1)', () => {
    expect(pwaOptions.registerType).toBe('prompt');
    expect(pwaOptions.injectRegister).toBeNull();
    expect(pwaOptions.devOptions?.enabled).toBe(false);
    expect(pwaOptions.workbox?.skipWaiting).toBe(false);
    expect(pwaOptions.workbox?.clientsClaim).toBe(false);
  });

  it('precaches the app shell and falls back to index.html with no runtime caching', () => {
    expect(pwaOptions.workbox?.globPatterns).toEqual(['**/*.{js,css,html,svg,png,ico}']);
    expect(pwaOptions.workbox?.navigateFallback).toBe('/index.html');
    expect(pwaOptions.workbox).not.toHaveProperty('runtimeCaching');
  });

  it('has the manifest from the story', () => {
    expect(pwaOptions.manifest).toEqual({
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
  });
});
