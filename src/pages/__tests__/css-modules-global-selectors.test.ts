import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import fg from 'fast-glob';

/**
 * Global classes defined in src/styles/shared.css that MUST be wrapped in
 * :global() when referenced inside .module.css files.
 */
const GLOBAL_CLASSES = [
  'btn-primary', 'btn-secondary', 'btn-danger', 'btn-outline', 'btn-back', 'btn-sm', 'btn-link',
  'form-group', 'form-label', 'form-input', 'form-textarea', 'form-actions', 'form-error',
  'error-message', 'validation-message', 'required',
  'modal-overlay', 'modal-content', 'modal-header', 'modal-body', 'modal-footer', 'modal-close', 'modal-actions',
  'loading-state', 'loading-spinner', 'empty-state', 'spinner',
  'status-badge', 'badge',
  'section-header', 'section-title', 'page-title', 'page-subtitle',
  'header-content', 'header-title-group', 'header-actions',
  'step-description',
  'review-form-modal-overlay', 'review-form-modal-content', 'review-form-btn',
  'analytics-section', 'terms-checkbox-group',
];

// Build a set for fast lookup
const GLOBAL_SET = new Set(GLOBAL_CLASSES);

// Regex to extract all class names from a selector line: matches .some-class
const CLASS_RE = /\.([a-zA-Z_][a-zA-Z0-9_-]*)/g;

/**
 * Check if a given class occurrence is already wrapped in :global().
 * We look backwards from the match position for `:global(` and check if
 * the class is inside that wrapper.
 */
function isInsideGlobal(line: string, matchIndex: number, className: string): boolean {
  // Look for :global( patterns that might contain this match
  const globalRe = /:global\(([^)]*)\)/g;
  let m: RegExpExecArray | null;
  while ((m = globalRe.exec(line)) !== null) {
    const globalStart = m.index;
    const globalEnd = globalStart + m[0].length;
    // Check if our match position falls inside this :global() block
    if (matchIndex >= globalStart && matchIndex + className.length + 1 <= globalEnd) {
      return true;
    }
  }
  return false;
}

/**
 * Check if a class is the ONLY top-level selector (i.e., it's being defined
 * locally, not used as a descendant/compound reference).
 *
 * A class is a "standalone definition" if the entire selector is just that
 * class, possibly with pseudo-classes or pseudo-elements, or compound with
 * local classes. We flag it only when it appears as a DESCENDANT of another
 * selector or in a compound with another selector.
 */
function isStandaloneDefinition(line: string, className: string): boolean {
  // Trim the line and remove everything after {
  const selectorPart = line.split('{')[0].trim();
  if (!selectorPart) return false;

  // If the selector is just this class (possibly with pseudo/attribute selectors), it's a definition
  // e.g. `.btn-primary { ... }` or `.btn-primary:hover { ... }`
  const standaloneRe = new RegExp(`^\\s*\\.${escapeRegex(className)}(\\s*[:[]|\\s*$|\\s*\\{)`);
  if (standaloneRe.test(selectorPart)) {
    return true;
  }

  return false;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isInsideComment(lines: string[], lineIndex: number): boolean {
  const line = lines[lineIndex].trim();
  // Single-line comment patterns
  if (line.startsWith('//') || line.startsWith('*') || line.startsWith('/*')) {
    return true;
  }
  // Check if we're inside a multi-line comment
  let inComment = false;
  for (let i = 0; i <= lineIndex; i++) {
    const l = lines[i];
    let j = 0;
    while (j < l.length) {
      if (inComment) {
        const endIdx = l.indexOf('*/', j);
        if (endIdx === -1) {
          break; // still in comment
        }
        inComment = false;
        j = endIdx + 2;
      } else {
        const startIdx = l.indexOf('/*', j);
        if (startIdx === -1) break;
        const endIdx = l.indexOf('*/', startIdx + 2);
        if (endIdx === -1) {
          inComment = true;
          break;
        }
        j = endIdx + 2;
      }
    }
  }
  return inComment;
}

describe('CSS Modules :global() for shared.css classes', () => {
  const moduleCssFiles = fg.sync('src/**/*.module.css');

  moduleCssFiles.forEach((filePath) => {
    it(`${filePath} wraps shared.css classes in :global()`, () => {
      const content = fs.readFileSync(path.resolve(filePath), 'utf-8');
      const lines = content.split('\n');
      const errors: string[] = [];

      lines.forEach((line, lineIndex) => {
        // Skip comment lines
        if (isInsideComment(lines, lineIndex)) return;

        // Skip lines that are pure property declarations (not selectors)
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('}') || trimmed.startsWith('@')) return;
        // If line contains : but no { it's likely a property, unless it has a selector dot
        if (trimmed.includes(':') && !trimmed.includes('{') && !trimmed.includes('.')) return;

        // Find all class references in this line
        let match: RegExpExecArray | null;
        const classRe = new RegExp(CLASS_RE.source, 'g');

        while ((match = classRe.exec(line)) !== null) {
          const className = match[1];
          if (!GLOBAL_SET.has(className)) continue;

          const dotIndex = match.index; // position of the dot

          // Check if already inside :global()
          if (isInsideGlobal(line, dotIndex, className)) continue;

          // Check if this is a standalone class definition (the class is the root selector)
          // We only flag when the global class appears as a descendant or compound part
          const selectorPart = line.split('{')[0];

          // Find if there's any selector component BEFORE this class reference
          const beforeDot = selectorPart.substring(0, dotIndex).trim();

          // If nothing before the dot (or only whitespace/combinators), this is the
          // first/root selector — it's a local definition, not a reference to a global class
          // UNLESS it's a compound selector like .status-badge.success where status-badge is global
          if (!beforeDot || /^,\s*$/.test(beforeDot)) {
            // Check for compound: is there something AFTER this class in the same compound selector?
            const afterClass = selectorPart.substring(dotIndex + className.length + 1);
            const nextChar = afterClass[0];
            // If next char is . (compound) or [ (attribute), the global class is being used
            // as a compound base — needs :global()
            if (nextChar === '.' || nextChar === '[') {
              errors.push(
                `Line ${lineIndex + 1}: .${className} is a global class used in compound selector — wrap in :global(.${className})`
              );
            }
            // Otherwise it's a standalone definition — skip
            continue;
          }

          // The class appears after some other selector — it's a descendant/nested reference
          errors.push(
            `Line ${lineIndex + 1}: .${className} is a global class from shared.css — wrap in :global(.${className})`
          );
        }
      });

      expect(errors, `\n${filePath}:\n${errors.join('\n')}`).toHaveLength(0);
    });
  });
});
