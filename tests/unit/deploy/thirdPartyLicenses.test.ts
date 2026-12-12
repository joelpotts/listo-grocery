import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { packageDirOf, readPackage, renderLicenses } from '../../../scripts/thirdPartyLicenses';

function fakePackage(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'listo-licence-'));
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  return dir;
}

describe('packageDirOf', () => {
  it.each([
    ['/app/node_modules/dexie/dist/dexie.mjs', '/app/node_modules/dexie'],
    ['/app/node_modules/@vue/shared/dist/shared.js', '/app/node_modules/@vue/shared'],
    ['/app/node_modules/a/node_modules/b/index.js', '/app/node_modules/a/node_modules/b'],
    ['\0/app/node_modules/qrcode/lib/browser.js?commonjs-module', '/app/node_modules/qrcode'],
    ['C:\\app\\node_modules\\zod\\index.js', 'C:/app/node_modules/zod'],
  ])('%s is in %s', (id, dir) => {
    expect(packageDirOf(id)).toBe(dir);
  });

  it.each(['/app/src/main.ts', '\0vite/preload-helper.js', 'plugin-vue:export-helper'])(
    '%s is not a package',
    (id) => {
      expect(packageDirOf(id)).toBeNull();
    },
  );
});

describe('readPackage', () => {
  it('reads the manifest and every LICENSE and NOTICE file', () => {
    const dir = fakePackage({
      'package.json': JSON.stringify({ name: 'shelf', version: '1.2.3', license: 'Apache-2.0' }),
      'LICENSE.txt': 'Licence text',
      NOTICE: 'Notice text',
      'README.md': 'Not a licence',
    });

    expect(readPackage(dir, 'A note')).toEqual({
      name: 'shelf',
      version: '1.2.3',
      license: 'Apache-2.0',
      note: 'A note',
      texts: ['Licence text', 'Notice text'],
    });
  });

  it('keeps each text only up to cutAt', () => {
    const dir = fakePackage({
      'package.json': JSON.stringify({ name: 'tool', version: '1.0.0', license: 'MIT' }),
      'LICENSE.md': 'Own licence\n# Bundled\nOther licences',
    });

    expect(readPackage(dir, undefined, '# Bundled').texts).toEqual(['Own licence']);
  });

  it('fails when a package ships no licence text', () => {
    const dir = fakePackage({
      'package.json': JSON.stringify({ name: 'bare', version: '0.1.0', license: 'MIT' }),
    });

    expect(() => readPackage(dir)).toThrow('bare ships no LICENSE file');
  });
});

describe('renderLicenses', () => {
  it('lists the components by name, then each full text', () => {
    const text = renderLicenses([
      { name: 'zeta', version: '2.0.0', license: 'MIT', texts: ['Zeta licence'] },
      { name: 'alpha', version: '1.0.0', license: 'ISC', note: 'Copied', texts: ['A1', 'A2'] },
    ]);

    expect(text).toContain('- alpha 1.0.0 (ISC)\n- zeta 2.0.0 (MIT)');
    expect(text.indexOf('alpha 1.0.0\nLicense: ISC\nNote: Copied')).toBeLessThan(
      text.indexOf('zeta 2.0.0\nLicense: MIT'),
    );
    expect(text).toContain('A1\n\n---\n\nA2');
    expect(text).toContain('Zeta licence');
  });
});
