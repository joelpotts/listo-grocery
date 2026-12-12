/** One header of a `vercel.json` `headers` rule. */
export interface VercelHeader {
  key: string;
  value: string;
}

/** The parts of `vercel.json` that Listo reads. */
export interface VercelConfig {
  rewrites?: { source: string; destination: string }[];
  headers?: { source: string; headers: VercelHeader[] }[];
}

const REGEX_SPECIAL_CHARACTERS = /[.*+?^${}()|[\]\\]/g;

/**
 * Converts a Vercel `source` pattern to an anchored regular expression.
 * Supports only what vercel.json uses: literal paths and `(…)` groups, whose
 * content is a regular expression (path-to-regexp style, e.g. `/assets/(.*)`).
 */
function sourceToRegExp(source: string): RegExp {
  let pattern = '';
  let groupDepth = 0;
  for (const character of source) {
    if (character === '(') groupDepth += 1;
    if (groupDepth > 0) {
      pattern += character;
    } else {
      pattern += character.replace(REGEX_SPECIAL_CHARACTERS, '\\$&');
    }
    if (character === ')') groupDepth -= 1;
  }
  return new RegExp(`^${pattern}$`);
}

/**
 * Returns the response headers Vercel would add for a request path: every
 * matching `headers` rule applies, later rules override earlier ones.
 */
export function headersFor(pathname: string, config: VercelConfig): Record<string, string> {
  const result: Record<string, string> = {};
  for (const rule of config.headers ?? []) {
    if (!sourceToRegExp(rule.source).test(pathname)) continue;
    for (const { key, value } of rule.headers) result[key] = value;
  }
  return result;
}
