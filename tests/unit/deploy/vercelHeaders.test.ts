import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { headersFor } from '../../../scripts/vercelHeaders';
import type { VercelConfig } from '../../../scripts/vercelHeaders';

const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as VercelConfig;
const SECURITY_HEADERS = [
  'Content-Security-Policy',
  'Permissions-Policy',
  'Referrer-Policy',
  'X-Content-Type-Options',
];

describe('headersFor', () => {
  it('gives hashed assets the immutable cache header and the security headers', () => {
    const headers = headersFor('/assets/index-abc.js', config);
    expect(headers['Cache-Control']).toBe('public, max-age=31536000, immutable');
    for (const name of SECURITY_HEADERS) expect(headers[name]).toBeTruthy();
  });

  it.each([
    '/workbox-1a2b.js',
    '/sw.js',
    '/registerSW.js',
    '/manifest.webmanifest',
    '/index.html',
    '/theme-init.js',
  ])('gives %s no-cache', (pathname) => {
    expect(headersFor(pathname, config)['Cache-Control']).toBe('no-cache');
  });

  it('gives app routes only the security headers', () => {
    const headers = headersFor('/library', config);
    expect(Object.keys(headers).sort()).toEqual([...SECURITY_HEADERS].sort());
    expect(Object.keys(headersFor('/', config)).sort()).toEqual([...SECURITY_HEADERS].sort());
  });

  it('treats dots in a source literally', () => {
    expect(headersFor('/swxjs', config)['Cache-Control']).toBeUndefined();
  });

  it('returns nothing for a config without headers', () => {
    expect(headersFor('/', {})).toEqual({});
  });
});
