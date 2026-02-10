/**
 * Mapeia nome da subcategoria para clothing_type (slug) usado em quality_grammage_rules.
 * Centralizado para uso no wizard de qualidade, submit e exibição.
 */
export function mapSubcategoryNameToClothingType(subcategoryName: string | null | undefined): string | null {
  if (!subcategoryName || typeof subcategoryName !== 'string') return null;
  const name = subcategoryName.toLowerCase().trim();

  if (name === 'camiseta' || name.includes('camiseta')) {
    return 'camiseta';
  }
  if (name === 'manga longa' || name.includes('manga longa')) {
    return 'manga_longa';
  }
  if (name === 'moletom' || name.includes('moletom')) {
    if (name.includes('casaco') || name.includes('jaqueta')) return 'casaco_moletom';
    if (name.includes('calça') || name.includes('calca')) return 'calca_moletom';
    return 'casaco_moletom';
  }
  if (name === 'jeans' || name.includes('jeans')) {
    if (name.includes('calça') || name.includes('calca')) return 'calca_jeans';
    return 'calca_jeans';
  }
  if (name.includes('lã') || name.includes('merino') || name.includes('la_merino')) {
    return 'camiseta';
  }

  return null;
}
