import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Plugin } from 'vite';

/** One third-party component and the licence texts that must ship with it. */
export interface LicenseEntry {
  name: string;
  version: string;
  license: string;
  /** Why it is listed when it isn't an npm package in the bundle (vendored code, copied icons). */
  note?: string;
  texts: string[];
}

/** A component that the module graph doesn't show: vendored code, copied files, the service worker. */
export type ExtraEntry =
  | {
      kind: 'package';
      name: string;
      note: string;
      /** Keep each licence text only up to this line (Vite's file also lists its own bundled tools). */
      cutAt?: string;
    }
  | { kind: 'file'; name: string; version: string; license: string; note: string; files: string[] };

export const LICENSES_FILE_NAME = 'third-party-licenses.txt';

const LICENSE_FILE = /^(licen[cs]e|copying|notice)(\.|-|$)/i;

/** The package folder of a module id inside node_modules, or null for the app's own code. */
export function packageDirOf(id: string): string | null {
  const path = id.replace(/^\0/, '').split('?')[0]!.replaceAll('\\', '/');
  const marker = '/node_modules/';
  const at = path.lastIndexOf(marker);
  if (at === -1) return null;
  const rest = path.slice(at + marker.length).split('/');
  const nameParts = rest[0]!.startsWith('@') ? rest.slice(0, 2) : rest.slice(0, 1);
  return path.slice(0, at + marker.length) + nameParts.join('/');
}

/** Reads a package's name, version, licence and its LICENSE/NOTICE files. Throws if it has none. */
export function readPackage(dir: string, note?: string, cutAt?: string): LicenseEntry {
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
    name: string;
    version: string;
    license?: string;
  };
  const files = readdirSync(dir)
    .filter((file) => LICENSE_FILE.test(file))
    .sort();
  if (files.length === 0) {
    throw new Error(`${manifest.name} ships no LICENSE file; add it as a 'file' extra.`);
  }
  return {
    name: manifest.name,
    version: manifest.version,
    license: manifest.license ?? 'see text',
    ...(note === undefined ? {} : { note }),
    texts: files.map((file) => {
      const text = readFileSync(join(dir, file), 'utf8');
      const end = cutAt === undefined ? -1 : text.indexOf(cutAt);
      return (end === -1 ? text : text.slice(0, end)).trim();
    }),
  };
}

/** The text file: a header, then one block per component, sorted by name. */
export function renderLicenses(entries: readonly LicenseEntry[]): string {
  const rule = '='.repeat(72);
  const sorted = [...entries].sort((a, b) => a.name.localeCompare(b.name));
  const blocks = sorted.map((entry) =>
    [
      rule,
      `${entry.name} ${entry.version}`,
      `License: ${entry.license}`,
      ...(entry.note === undefined ? [] : [`Note: ${entry.note}`]),
      rule,
      '',
      entry.texts.join('\n\n---\n\n'),
      '',
    ].join('\n'),
  );
  return [
    'Third-party software in Listo',
    '',
    'Listo itself is private and grants no licence. It includes the components below,',
    'each under its own licence. The full licence texts follow.',
    '',
    ...sorted.map((entry) => `- ${entry.name} ${entry.version} (${entry.license})`),
    '',
    ...blocks,
  ].join('\n');
}

/**
 * Writes LICENSES_FILE_NAME into the build with the licence of every npm package in the
 * bundle (from the module graph) plus `extras`. The build fails if a package has no licence text.
 */
export function thirdPartyLicensesPlugin(root: string, extras: readonly ExtraEntry[]): Plugin {
  return {
    name: 'listo-third-party-licenses',
    apply: 'build',
    generateBundle(_options, bundle) {
      const dirs = new Set<string>();
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') continue;
        for (const id of output.moduleIds) {
          const dir = packageDirOf(id);
          if (dir !== null) dirs.add(dir);
        }
      }
      const entries = new Map<string, LicenseEntry>();
      for (const dir of dirs) {
        const entry = readPackage(dir);
        entries.set(entry.name, entry);
      }
      for (const extra of extras) {
        if (extra.kind === 'package') {
          const dir = join(root, 'node_modules', extra.name);
          if (!existsSync(dir)) throw new Error(`${extra.name} is not installed.`);
          entries.set(extra.name, readPackage(dir, extra.note, extra.cutAt));
        } else {
          entries.set(extra.name, {
            name: extra.name,
            version: extra.version,
            license: extra.license,
            note: extra.note,
            texts: extra.files.map((file) => readFileSync(join(root, file), 'utf8').trim()),
          });
        }
      }
      this.emitFile({
        type: 'asset',
        fileName: LICENSES_FILE_NAME,
        source: renderLicenses([...entries.values()]),
      });
    },
  };
}
