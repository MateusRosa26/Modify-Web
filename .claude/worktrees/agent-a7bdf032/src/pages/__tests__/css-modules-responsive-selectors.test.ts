import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('CSS Modules responsive selectors — UserSupport', () => {
  const cssPath = path.resolve(__dirname, '../user/support/UserSupport.module.css');
  const css = fs.readFileSync(cssPath, 'utf-8');

  // Child classes that are used as `.user-support .child` in base rules
  const childClasses = [
    'ticket-detail-header',
    'ticket-detail-content',
    'ticket-header-info',
    'ticket-actions',
    'btn-resolved',
    'btn-delete',
    'user-message',
    'support-message',
    'new-message-form',
    'btn-send',
  ];

  // Extract all @media blocks
  function extractMediaBlocks(source: string): string[] {
    const blocks: string[] = [];
    const mediaRegex = /@media\s*\([^)]*\)\s*\{/g;
    let match: RegExpExecArray | null;

    while ((match = mediaRegex.exec(source)) !== null) {
      const start = match.index;
      let depth = 0;
      let i = source.indexOf('{', start);
      depth = 1;
      i++;
      while (i < source.length && depth > 0) {
        if (source[i] === '{') depth++;
        if (source[i] === '}') depth--;
        i++;
      }
      blocks.push(source.slice(start, i));
    }
    return blocks;
  }

  const mediaBlocks = extractMediaBlocks(css);

  // For each child class, if it appears in base rules as `.user-support .child`,
  // ensure it also appears with `.user-support` prefix inside media queries
  for (const cls of childClasses) {
    it(`media query override for .${cls} should use .user-support parent selector`, () => {
      // Check if this class appears in any media block
      const barePattern = new RegExp(`(?<!\\.user-support\\s)\\.${cls}\\b`);

      for (const block of mediaBlocks) {
        // Check if the class is referenced in this media block
        const classPattern = new RegExp(`\\.${cls}\\b`);
        if (!classPattern.test(block)) continue;

        // It IS in this media block — make sure it's NOT bare (must have .user-support prefix)
        // Split block into individual rule selectors
        const lines = block.split('\n');
        for (const line of lines) {
          const trimmed = line.trim();
          // Skip lines that are not selector lines (no opening brace or property lines)
          if (!trimmed.includes('{') && !trimmed.match(/^\.[a-zA-Z-]/)) continue;
          // Only check lines that contain our class
          if (!classPattern.test(trimmed)) continue;
          // This line references our class — it should have .user-support prefix
          expect(
            barePattern.test(trimmed),
            `Selector for .${cls} in @media block is missing .user-support parent:\n  "${trimmed}"`
          ).toBe(false);
        }
      }
    });
  }
});
