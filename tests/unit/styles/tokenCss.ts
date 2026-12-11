import { readFileSync } from 'node:fs';

const TOKENS_PATH = new URL('../../../src/styles/tokens.css', import.meta.url);

/** Finds the `{ … }` body that follows `selector` (the first match, nesting-aware). */
function blockAfter(css: string, selector: string): string {
  const start = css.indexOf(selector);
  if (start === -1) {
    throw new Error(`tokenCss: selector not found: ${selector}`);
  }
  const open = css.indexOf('{', start);
  let depth = 0;
  for (let index = open; index < css.length; index++) {
    depth += css[index] === '{' ? 1 : css[index] === '}' ? -1 : 0;
    if (depth === 0) {
      return css.slice(open + 1, index);
    }
  }
  throw new Error(`tokenCss: unclosed block for ${selector}`);
}

/** Reads `--name: value;` declarations of one block (nested blocks are skipped by the caller). */
function parseDeclarations(block: string): Map<string, string> {
  const declarations = new Map<string, string>();
  for (const match of block.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    const [, name, value] = match;
    if (name !== undefined && value !== undefined) {
      declarations.set(name, value.trim());
    }
  }
  return declarations;
}

export interface TokenSets {
  light: Map<string, string>;
  darkAttribute: Map<string, string>;
  darkSystem: Map<string, string>;
  reducedMotion: Map<string, string>;
  css: string;
}

/** Parses tokens.css into the light set and both dark sets. */
export function readTokenSets(): TokenSets {
  const css = readFileSync(TOKENS_PATH, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const darkSystemBlock = blockAfter(css, '@media (prefers-color-scheme: dark)');
  const reducedMotionBlock = blockAfter(css, '@media (prefers-reduced-motion: reduce)');
  return {
    light: parseDeclarations(blockAfter(css, ':root {')),
    darkAttribute: parseDeclarations(blockAfter(css, ":root[data-theme='dark']")),
    darkSystem: parseDeclarations(blockAfter(darkSystemBlock, ":root:not([data-theme='light'])")),
    reducedMotion: parseDeclarations(blockAfter(reducedMotionBlock, ':root')),
    css,
  };
}
