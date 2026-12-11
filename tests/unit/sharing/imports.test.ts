import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

function importSources(file: string): string[] {
  const text = readFileSync(`src/sharing/${file}`, 'utf8');
  return [...text.matchAll(/^import[^;]*?from\s+'([^']+)'/gms)].map((match) => match[1] ?? '');
}

describe('sharing module boundaries', () => {
  it.each(['envelope.ts', 'decode.ts'])('%s imports no vue, dexie or db code', (file) => {
    const sources = importSources(file);

    expect(sources.length).toBeGreaterThan(0);
    expect(sources.filter((s) => s === 'vue' || s === 'dexie' || s.startsWith('@/db'))).toEqual([]);
  });

  it('encode.ts imports only the two repos from the db', () => {
    const dbSources = importSources('encode.ts').filter((s) => s.startsWith('@/db'));

    expect(dbSources.sort()).toEqual(['@/db/libraryRepo', '@/db/listsRepo']);
  });
});
