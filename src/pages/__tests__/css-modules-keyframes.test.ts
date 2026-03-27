import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import fg from 'fast-glob';

describe('CSS Modules @keyframes consistency', () => {
  const moduleCssFiles = fg.sync('src/**/*.module.css');

  moduleCssFiles.forEach((filePath) => {
    it(`${filePath} defines @keyframes for every animation used`, () => {
      const content = fs.readFileSync(path.resolve(filePath), 'utf-8');

      // Find all animation references
      const animationRefs = content.match(/animation:\s*([a-zA-Z_-]+)/g) || [];
      const animationNames = animationRefs.map((m) => m.replace(/animation:\s*/, ''));

      // Find all @keyframes definitions
      const keyframeDefs = content.match(/@keyframes\s+([a-zA-Z_-]+)/g) || [];
      const definedNames = keyframeDefs.map((m) => m.replace(/@keyframes\s+/, ''));

      // CSS built-in animation keywords that are not keyframe names
      const cssKeywords = ['none', 'inherit', 'initial', 'unset', 'revert'];

      for (const name of animationNames) {
        if (cssKeywords.includes(name)) continue;
        const isGlobalAnimation = content.includes(`:global(${name})`);
        if (!isGlobalAnimation) {
          expect(definedNames, `Missing @keyframes ${name} in ${filePath}`).toContain(name);
        }
      }
    });
  });
});
