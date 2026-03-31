import type { Insight } from '../../types/insights';

interface ProductInsightData {
  id: string;
  name: string;
  views: number;
  sales: number;
  favorites: number;
  conversionRate: number;
  prevSales: number;
  avgStoreConversion: number;
}

export function generateProductInsights(products: ProductInsightData[]): Insight[] {
  const insights: Insight[] = [];
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

  const avgViews = products.reduce((s, p) => s + p.views, 0) / (products.length || 1);
  const avgFavorites = products.reduce((s, p) => s + p.favorites, 0) / (products.length || 1);

  for (const product of products) {
    // Product with high views but low conversion
    if (product.views > avgViews && product.conversionRate < product.avgStoreConversion * 0.5 && product.views > 10) {
      insights.push({
        id: `product_low_conversion_${product.id}`,
        type: 'alert',
        title: `${product.name} Atrai mas Não Converte`,
        description: `Este produto tem muitas visualizações mas conversão abaixo da média da loja. Revise fotos, descrição e preço.`,
        trigger: `Views: ${product.views}, Conversão: ${product.conversionRate.toFixed(1)}% (média loja: ${product.avgStoreConversion.toFixed(1)}%)`,
        category: 'product',
        action_url: `/vendedor/produtos`,
        metadata: { product_id: product.id },
        created_at: now,
        expires_at: expiresAt,
      });
      break; // Only one product insight at a time
    }

    // High favorites but low sales
    if (product.favorites > avgFavorites * 2 && product.sales === 0 && product.favorites >= 3) {
      insights.push({
        id: `product_high_favorites_low_sales_${product.id}`,
        type: 'alert',
        title: `${product.name} com Demanda Não Convertida`,
        description: `Este produto é muito favoritado mas não vende. Considere criar um cupom direcionado ou ajustar o preço.`,
        trigger: `Favoritos: ${product.favorites}, Vendas: ${product.sales}`,
        category: 'product',
        action_url: `/vendedor/cupons`,
        metadata: { product_id: product.id },
        created_at: now,
        expires_at: expiresAt,
      });
      break;
    }

    // Product declining
    if (product.prevSales >= 3 && product.sales < product.prevSales * 0.6) {
      const decline = ((product.sales - product.prevSales) / product.prevSales) * 100;
      insights.push({
        id: `product_declining_${product.id}`,
        type: 'alert',
        title: `${product.name} em Queda`,
        description: `Vendas deste produto caíram ${Math.abs(decline).toFixed(0)}% em relação ao período anterior. Revise preço e fotos.`,
        trigger: `Vendas: ${product.sales} (anterior: ${product.prevSales})`,
        category: 'product',
        action_url: `/vendedor/produtos`,
        metadata: { product_id: product.id, decline_pct: decline },
        created_at: now,
        expires_at: expiresAt,
      });
      break;
    }
  }

  return insights;
}
