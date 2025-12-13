// Geração de insights de catálogo

import type { Insight } from '@types/insights';
import type { CatalogData } from '@types/insights';
import type { SellerAnalyticsPro } from '@hooks/analytics/use-seller-analytics-pro';

/**
 * Gera insights baseados em dados do catálogo
 */
export function generateCatalogInsights(
  catalogData: CatalogData | null,
  analytics: SellerAnalyticsPro
): Insight[] {
  const insights: Insight[] = [];
  if (!catalogData) return insights;
  
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  
  // Insight: Produtos sem Sistema de Qualidade > 50%
  const qualityPercentage = catalogData.totalProducts > 0
    ? (catalogData.productsWithoutQuality / catalogData.totalProducts) * 100
    : 0;
  
  if (qualityPercentage > 50) {
    insights.push({
      id: 'low_quality_coverage',
      type: 'critical',
      title: 'Sistema de Qualidade Incompleto',
      description: 'Mais da metade dos seus produtos não tem o Sistema de Qualidade preenchido. Complete as especificações para ganhar selos que aumentam a confiança do cliente.',
      trigger: `${qualityPercentage.toFixed(1)}% dos produtos sem Sistema de Qualidade`,
      category: 'catalog',
      metadata: {
        totalProducts: catalogData.totalProducts,
        productsWithoutQuality: catalogData.productsWithoutQuality,
        percentage: qualityPercentage,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Sem guia de medidas + vende roupas
  if (!catalogData.hasCustomSizeGuide && catalogData.hasClothingProducts) {
    insights.push({
      id: 'missing_size_guide',
      type: 'alert',
      title: 'Guia de Medidas Personalizado',
      description: 'Você ainda não criou um guia de medidas personalizado para sua marca. Medidas precisas reduzem dúvidas e aumentam a chance de compra.',
      trigger: 'Vendedor sem guia de medidas personalizado',
      category: 'catalog',
      metadata: {
        hasClothingProducts: catalogData.hasClothingProducts,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Estoque baixo + alta visualização
  if (catalogData.lowStockHighViews.length > 0) {
    const productNames = catalogData.lowStockHighViews
      .slice(0, 3)
      .map(p => p.name)
      .join(', ');
    
    insights.push({
      id: 'low_stock_high_views',
      type: 'critical',
      title: 'Produtos Populares com Estoque Baixo',
      description: 'Você tem produtos populares com estoque baixo. Considere repor o estoque para não perder vendas.',
      trigger: `${catalogData.lowStockHighViews.length} produto(s) popular(es) com estoque ≤ 3 unidades`,
      category: 'catalog',
      metadata: {
        products: catalogData.lowStockHighViews,
        productNames,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  return insights;
}
