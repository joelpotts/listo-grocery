import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const CONTENT_SECURITY_POLICY =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self'; media-src 'self' blob:; manifest-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

const noCache = (source: string) => ({
  source,
  headers: [{ key: 'Cache-Control', value: 'no-cache' }],
});

// PLAN §14.3
const expected = {
  rewrites: [{ source: '/((?!.*\\.).*)', destination: '/index.html' }],
  headers: [
    {
      source: '/assets/(.*)',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    },
    noCache('/sw.js'),
    noCache('/registerSW.js'),
    noCache('/manifest.webmanifest'),
    noCache('/index.html'),
    noCache('/theme-init.js'),
    noCache('/workbox-(.*).js'),
    {
      source: '/(.*)',
      headers: [
        { key: 'Content-Security-Policy', value: CONTENT_SECURITY_POLICY },
        { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
      ],
    },
  ],
};

describe('vercel.json', () => {
  it('matches PLAN §14.3 exactly', () => {
    expect(JSON.parse(readFileSync('vercel.json', 'utf8'))).toEqual(expected);
  });

  it('never allows unsafe-inline or unsafe-eval', () => {
    expect(readFileSync('vercel.json', 'utf8')).not.toMatch(/unsafe-(inline|eval)/);
  });
});
