// src/utils/product/derive-variant-sku.ts

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // remove acentos (combining diacritical marks)
    .replace(/[^a-zA-Z0-9]+/g, '-')   // espaços e símbolos → hífen
    .replace(/^-+|-+$/g, '')          // trim hífens
    .toUpperCase();
}

export function deriveVariantSku(
  baseSku: string | null | undefined,
  sizeName: string | null | undefined,
  colorName: string | null | undefined,
): string | null {
  const normalizedBase = baseSku ? normalize(baseSku) : '';
  if (normalizedBase === '') return null;

  const parts: string[] = [normalizedBase];
  if (sizeName) {
    const s = normalize(sizeName);
    if (s !== '') parts.push(s);
  }
  if (colorName) {
    const c = normalize(colorName);
    if (c !== '') parts.push(c);
  }
  return parts.join('-');
}
