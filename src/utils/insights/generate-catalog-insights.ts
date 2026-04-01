// Geração de insights de catálogo

import type { Insight } from '../../types/insights';
import type { CatalogData } from '../../types/insights';

/**
 * Gera insights baseados em dados do catálogo
 */
export function generateCatalogInsights(
  catalogData: CatalogData | null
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
      type: 'alert',
      title: 'Selos de Qualidade Aumentam Vendas',
      description: 'Mais da metade dos seus produtos não têm especificações de qualidade. Produtos com selo vendem mais — o cliente confia quando vê detalhes sobre tecido, acabamento, performance e confecção.',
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
      title: 'Tabela de Medidas Reduz Dúvidas',
      description: 'Sem guia de medidas, o cliente fica inseguro sobre o tamanho e desiste da compra. Marcas com tabela personalizada têm menos abandono de carrinho e menos trocas.',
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
      title: 'Estoque Crítico em Produtos Populares',
      description: `${productNames} estão com estoque baixo e são dos mais procurados. Cada dia sem estoque é venda perdida — reponha o quanto antes.`,
      trigger: `${catalogData.lowStockHighViews.length} produto(s) popular(es) com estoque ≤ 3 unidades`,
      category: 'catalog',
      action_url: '/vendedor/estoque',
      metadata: {
        products: catalogData.lowStockHighViews,
        productNames,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }


  // Insight: Nenhum produto novo nos últimos 90 dias (slow fashion)
  if (catalogData.newestProductDate) {
    const daysSinceNew = Math.floor(
      (Date.now() - new Date(catalogData.newestProductDate).getTime()) / (1000 * 60 * 60 * 24)
    );
    if (daysSinceNew > 90) {
      insights.push({
        id: 'no_new_products_30d',
        type: 'alert',
        title: 'Seu Catálogo Precisa de Novidades',
        description: `Há ${daysSinceNew} dias sem produtos novos. Clientes de moda buscam novidades constantemente. Adicionar peças novas mantém sua loja relevante e atrai quem já visitou antes.`,
        trigger: `Último produto cadastrado há ${daysSinceNew} dias`,
        category: 'catalog',
        action_url: '/vendedor/produtos/novo',
        created_at: now,
        expires_at: expiresAt,
      });
    }
  }

  return insights;
}
