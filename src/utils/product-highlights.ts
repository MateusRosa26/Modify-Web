import type { ProductBase } from '@hooks/product';

export interface ProductHighlight {
  label: string;
  value: string;
  icon?: string;
}

/**
 * Extrai informações técnicas do produto para exibir como bullets visuais
 * acima da descrição completa
 */
export function extractProductHighlights(product: ProductBase): ProductHighlight[] {
  const highlights: ProductHighlight[] = [];

  if (!product.quality) {
    return highlights;
  }

  // Material principal
  if (product.quality.fabric_matrix?.display_name) {
    highlights.push({
      label: 'Material',
      value: product.quality.fabric_matrix.display_name,
      icon: '🧶'
    });
  }

  // Acabamentos
  if (product.quality.finishing && product.quality.finishing.length > 0) {
    const finishingNames = product.quality.finishing
      .map(f => f.params?.display_name)
      .filter(Boolean)
      .join(', ');
    
    if (finishingNames) {
      highlights.push({
        label: 'Acabamento',
        value: finishingNames,
        icon: '✨'
      });
    }
  }

  // Performance
  if (product.quality.performance && product.quality.performance.length > 0) {
    const performanceNames = product.quality.performance
      .map(p => p.params?.display_name)
      .filter(Boolean)
      .join(', ');
    
    if (performanceNames) {
      highlights.push({
        label: 'Desempenho',
        value: performanceNames,
        icon: '🚀'
      });
    }
  }

  // Construção
  if (product.quality.construction && product.quality.construction.length > 0) {
    const constructionNames = product.quality.construction
      .map(c => c.params?.display_name)
      .filter(Boolean)
      .join(', ');
    
    if (constructionNames) {
      highlights.push({
        label: 'Construção',
        value: constructionNames,
        icon: '🛠️'
      });
    }
  }

  // Nível de qualidade (se disponível)
  if (product.quality.quality_levels?.display_name) {
    highlights.push({
      label: 'Qualidade',
      value: product.quality.quality_levels.display_name,
      icon: '⭐'
    });
  }

  // Gramatura (se disponível e relevante)
  if (product.quality.grammage_points && product.quality.grammage_points > 0) {
    // Podemos adicionar a gramatura se houver dados disponíveis
    // Por enquanto, não incluímos pois precisaria de mais informações
  }

  return highlights;
}
