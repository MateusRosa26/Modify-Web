import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import fg from 'fast-glob';

/**
 * Bare element selectors in CSS Modules are NOT hashed/scoped — they leak globally.
 * This test scans all .module.css files and flags any bare element selectors
 * at root level (depth 0) that are not nested inside a class rule.
 */

const BARE_ELEMENTS = new Set([
  'section', 'div', 'span', 'p',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'a', 'button', 'input', 'textarea', 'select',
  'table', 'tr', 'td', 'th',
  'ul', 'ol', 'li',
  'img', 'form', 'nav', 'header', 'footer', 'main', 'aside',
]);

/**
 * Regex that matches a bare element selector at the start of a selector.
 * Matches: `section {`, `section:hover {`, `section h2 {`
 * Does NOT match: `.my-class section {` (that's scoped under a class)
 */
const BARE_ELEMENT_SELECTOR_RE = /^([a-z][a-z0-9]*)/;

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, (match) =>
    match.replace(/[^\n]/g, ' ')
  );
}

describe('CSS Modules: no bare element selectors at root level', () => {
  const moduleCssFiles = fg.sync('src/**/*.module.css');

  moduleCssFiles.forEach((filePath) => {
    it(`${filePath} has no bare element selectors at root level`, () => {
      const content = fs.readFileSync(path.resolve(filePath), 'utf-8');
      const cleaned = stripComments(content);
      const lines = cleaned.split('\n');
      const errors: string[] = [];

      let braceDepth = 0;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();

        // Skip empty lines, closing braces only, @-rules
        if (!trimmed || trimmed === '}') {
          // Count braces anyway
          for (const ch of trimmed) {
            if (ch === '{') braceDepth++;
            if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
          }
          continue;
        }

        // Handle @keyframes and @media — they open a block but selectors inside
        // are still at "root" from CSS Modules' perspective
        if (trimmed.startsWith('@')) {
          for (const ch of trimmed) {
            if (ch === '{') braceDepth++;
            if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
          }
          continue;
        }

        // Only check selectors at depth 0 (root) or depth 1 (inside @media/@keyframes)
        // Depth 2+ means we're inside a class rule block — that's fine
        if (braceDepth <= 1 && trimmed.includes('{')) {
          // This line contains a selector + opening brace
          const selectorPart = trimmed.split('{')[0].trim();

          if (selectorPart) {
            // Split by commas for grouped selectors
            const selectors = selectorPart.split(',');

            for (const sel of selectors) {
              const s = sel.trim();
              if (!s) continue;

              // Check if the selector starts with a bare element (not a class or ID)
              const match = s.match(BARE_ELEMENT_SELECTOR_RE);
              if (match) {
                const element = match[1];
                if (BARE_ELEMENTS.has(element)) {
                  errors.push(
                    `Line ${i + 1}: bare element selector "${s}" leaks globally — scope it under a class (e.g., .parent ${s})`
                  );
                }
              }
            }
          }
        }

        // Update brace depth
        for (const ch of trimmed) {
          if (ch === '{') braceDepth++;
          if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
        }
      }

      expect(errors, `\n${filePath}:\n${errors.join('\n')}`).toHaveLength(0);
    });
  });
});
