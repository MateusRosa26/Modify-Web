/**
 * Parser simples de YAML frontmatter para o browser (sem dependência de Buffer/Node).
 * Suporta os campos usados pelos posts do blog.
 */

const FRONTMATTER_DELIMITER = '---';

export interface ParsedFrontmatter {
  data: Record<string, unknown>;
  content: string;
}

/**
 * Extrai frontmatter e conteúdo de um markdown com formato ---\nkey: value\n---\ncontent
 */
export function parseFrontmatter(markdown: string): ParsedFrontmatter {
  const trimmed = markdown.trim();
  if (!trimmed.startsWith(FRONTMATTER_DELIMITER)) {
    return { data: {}, content: trimmed };
  }

  const firstEnd = trimmed.indexOf(FRONTMATTER_DELIMITER, FRONTMATTER_DELIMITER.length);
  if (firstEnd === -1) {
    return { data: {}, content: trimmed };
  }

  const yamlBlock = trimmed.slice(FRONTMATTER_DELIMITER.length, firstEnd).trim();
  const content = trimmed.slice(firstEnd + FRONTMATTER_DELIMITER.length).trim();

  const data: Record<string, unknown> = {};
  const lines = yamlBlock.split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const colonIndex = line.indexOf(':');
    if (colonIndex === -1) {
      i++;
      continue;
    }

    const key = line.slice(0, colonIndex).trim();
    const valuePart = line.slice(colonIndex + 1).trim();

    if (valuePart.startsWith('["') || valuePart.startsWith('[')) {
      // Array (tags: ["a", "b"] ou tags: [])
      try {
        data[key] = JSON.parse(valuePart) as string[];
      } catch {
        data[key] = [];
      }
      i++;
      continue;
    }

    if (valuePart === 'true') {
      data[key] = true;
      i++;
      continue;
    }
    if (valuePart === 'false') {
      data[key] = false;
      i++;
      continue;
    }

    if (valuePart.startsWith('"')) {
      // String entre aspas (pode ter : e \n no valor em teoria; nosso formato é uma linha)
      const endQuote = valuePart.indexOf('"', 1);
      if (endQuote !== -1) {
        data[key] = valuePart.slice(1, endQuote).replace(/\\"/g, '"');
      } else {
        data[key] = valuePart.slice(1);
      }
      i++;
      continue;
    }

    // Valor simples sem aspas
    data[key] = valuePart;
    i++;
  }

  return { data, content };
}
