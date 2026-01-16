import type { SellerAnalyticsPro } from '@hooks/analytics/use-seller-analytics-pro';
import { formatCurrency, formatPercentage, formatNumber } from '@utils/formatters';

/**
 * Exporta dados de analytics para CSV
 */
export function exportToCSV(analytics: SellerAnalyticsPro, period: string): void {
  try {
    const rows: string[][] = [];
    
    // Cabeçalho principal
    rows.push(['ANÁLISE DE ANALYTICS PRO']);
    rows.push([`Período: ${period}`]);
    rows.push([`Data de exportação: ${new Date().toLocaleString('pt-BR')}`]);
    rows.push([]);
    
    // 1. Métricas Principais
    rows.push(['=== MÉTRICAS PRINCIPAIS ===']);
    rows.push(['Métrica', 'Valor']);
    rows.push(['Receita Total', formatCurrency(analytics.sales_revenue)]);
    rows.push(['Vendas', analytics.sales_count.toString()]);
    rows.push(['Visualizações de Produtos', analytics.product_views.toString()]);
    rows.push(['Visualizações de Loja', analytics.store_views.toString()]);
    rows.push(['Taxa de Conversão', formatPercentage(analytics.conversion_rate)]);
    rows.push(['Ticket Médio', formatCurrency(analytics.avg_ticket)]);
    rows.push(['Avaliação Média', analytics.customer_rating.toFixed(2)]);
    rows.push(['Saldo a Receber', formatCurrency(analytics.pending_balance)]);
    rows.push([]);
    
    // 2. Comparação de Períodos
    rows.push(['=== COMPARAÇÃO DE PERÍODOS ===']);
    rows.push(['Métrica', 'Período Anterior', 'Período Atual', 'Crescimento']);
    rows.push([
      'Receita',
      formatCurrency(analytics.period_comparison.previous_period.sales_revenue),
      formatCurrency(analytics.period_comparison.current_period.sales_revenue),
      formatPercentage(analytics.period_comparison.growth_percentage)
    ]);
    rows.push([
      'Vendas',
      analytics.period_comparison.previous_period.sales_count.toString(),
      analytics.period_comparison.current_period.sales_count.toString(),
      formatPercentage(
        analytics.period_comparison.previous_period.sales_count > 0
          ? ((analytics.period_comparison.current_period.sales_count - analytics.period_comparison.previous_period.sales_count) / analytics.period_comparison.previous_period.sales_count) * 100
          : 0
      )
    ]);
    rows.push([
      'Visualizações',
      analytics.period_comparison.previous_period.product_views.toString(),
      analytics.period_comparison.current_period.product_views.toString(),
      formatPercentage(
        analytics.period_comparison.previous_period.product_views > 0
          ? ((analytics.period_comparison.current_period.product_views - analytics.period_comparison.previous_period.product_views) / analytics.period_comparison.previous_period.product_views) * 100
          : 0
      )
    ]);
    rows.push([
      'Taxa de Conversão',
      formatPercentage(analytics.period_comparison.previous_period.conversion_rate),
      formatPercentage(analytics.period_comparison.current_period.conversion_rate),
      formatPercentage(
        Math.abs(analytics.period_comparison.current_period.conversion_rate - analytics.period_comparison.previous_period.conversion_rate)
      )
    ]);
    rows.push([]);
    
    // 3. Funil de Vendas
    rows.push(['=== FUNIL DE VENDAS ===']);
    rows.push(['Etapa', 'Quantidade', 'Percentual']);
    rows.push(['Visitas à Loja', analytics.sales_funnel.store_views.toString(), '100%']);
    rows.push([
      'Produtos Visualizados',
      analytics.sales_funnel.product_views.toString(),
      formatPercentage(analytics.sales_funnel.funnel_percentages.store_to_product)
    ]);
    rows.push([
      'Adicionados ao Carrinho',
      analytics.sales_funnel.cart_adds.toString(),
      formatPercentage(analytics.sales_funnel.funnel_percentages.product_to_cart)
    ]);
    rows.push([
      'Revisões de Pedidos',
      analytics.sales_funnel.order_reviews.toString(),
      formatPercentage(analytics.sales_funnel.funnel_percentages.cart_to_review)
    ]);
    rows.push([
      'Vendas Concluídas',
      analytics.sales_funnel.sales_completed.toString(),
      formatPercentage(analytics.sales_funnel.funnel_percentages.review_to_sale)
    ]);
    rows.push([]);
    
    // 4. Analytics Avançadas
    rows.push(['=== ANALYTICS AVANÇADAS ===']);
    rows.push(['Métrica', 'Valor']);
    if (analytics.cart_abandonment_data) {
      rows.push(['Abandono de Carrinho', formatPercentage(analytics.cart_abandonment)]);
      rows.push(['Carrinhos Abandonados', analytics.cart_abandonment_data.abandoned_carts.toString()]);
      rows.push(['Total de Carrinhos', analytics.cart_abandonment_data.total_unique_carts.toString()]);
    }
    rows.push(['Clientes Recorrentes', formatPercentage(analytics.repeat_customers)]);
    rows.push(['Total de Clientes', analytics.total_customers.toString()]);
    rows.push(['Clientes Recorrentes (absoluto)', analytics.repeat_customers_count.toString()]);
    rows.push(['Taxa de Churn', formatPercentage(analytics.churn_rate)]);
    rows.push(['Pedidos Cancelados', analytics.cancelled_orders_count.toString()]);
    rows.push(['% Pedidos Cancelados', formatPercentage(analytics.cancelled_orders_percentage)]);
    rows.push(['Devoluções', analytics.refunded_orders_count.toString()]);
    rows.push(['% Devoluções', formatPercentage(analytics.refunded_orders_percentage)]);
    rows.push([]);
    
    // 5. Segmentação de Clientes
    rows.push(['=== SEGMENTAÇÃO DE CLIENTES ===']);
    rows.push(['Segmento', 'Quantidade', 'Percentual', 'Faixa de Dias', 'Justificativa']);
    rows.push([
      'Ativos',
      analytics.customer_segmentation.ativo.count.toString(),
      formatPercentage(analytics.customer_segmentation.ativo.percentage),
      analytics.customer_segmentation.ativo.days_range,
      analytics.customer_segmentation.ativo.justification
    ]);
    rows.push([
      'Esfriando',
      analytics.customer_segmentation.precisa_atencao.count.toString(),
      formatPercentage(analytics.customer_segmentation.precisa_atencao.percentage),
      analytics.customer_segmentation.precisa_atencao.days_range,
      analytics.customer_segmentation.precisa_atencao.justification
    ]);
    rows.push([
      'Em Risco',
      analytics.customer_segmentation.em_risco.count.toString(),
      formatPercentage(analytics.customer_segmentation.em_risco.percentage),
      analytics.customer_segmentation.em_risco.days_range,
      analytics.customer_segmentation.em_risco.justification
    ]);
    rows.push([
      'Dormentes',
      analytics.customer_segmentation.dormente.count.toString(),
      formatPercentage(analytics.customer_segmentation.dormente.percentage),
      analytics.customer_segmentation.dormente.days_range,
      analytics.customer_segmentation.dormente.justification
    ]);
    rows.push([
      'Inativos',
      analytics.customer_segmentation.inativo.count.toString(),
      formatPercentage(analytics.customer_segmentation.inativo.percentage),
      analytics.customer_segmentation.inativo.days_range,
      analytics.customer_segmentation.inativo.justification
    ]);
    rows.push([]);
    
    // 6. Performance por Categoria
    rows.push(['=== PERFORMANCE POR CATEGORIA ===']);
    rows.push(['Categoria', 'Receita', 'Vendas', 'Ticket Médio', 'Visualizações', 'Adições ao Carrinho']);
    analytics.category_performance.forEach(category => {
      rows.push([
        category.category,
        formatCurrency(category.revenue),
        category.sales_count.toString(),
        formatCurrency(category.avg_ticket),
        category.views.toString(),
        category.cart_adds.toString()
      ]);
    });
    rows.push([]);
    
    // 7. Produtos Mais Vendidos
    rows.push(['=== PRODUTOS MAIS VENDIDOS ===']);
    rows.push(['Ranking', 'Produto', 'Vendas', 'Receita', 'Visualizações', 'Taxa de Conversão']);
    analytics.top_products.slice(0, 20).forEach((product, index) => {
      rows.push([
        (index + 1).toString(),
        product.name,
        product.sales.toString(),
        formatCurrency(product.revenue),
        product.views.toString(),
        formatPercentage(product.conversion_rate)
      ]);
    });
    rows.push([]);
    
    // 8. Horários de Pico
    rows.push(['=== HORÁRIOS DE PICO ===']);
    rows.push(['Horário', 'Visualizações', 'Vendas', 'Taxa de Conversão']);
    analytics.peak_hours
      .sort((a, b) => a.hour - b.hour)
      .forEach(hour => {
        rows.push([
          `${String(hour.hour).padStart(2, '0')}:00`,
          hour.views.toString(),
          hour.sales.toString(),
          formatPercentage(hour.conversion_rate)
        ]);
      });
    
    // Converter para CSV
    const csvContent = rows.map(row => 
      row.map(cell => {
        // Escapar células que contêm vírgulas, quebras de linha ou aspas
        const cellStr = String(cell || '');
        if (cellStr.includes(',') || cellStr.includes('\n') || cellStr.includes('"')) {
          return `"${cellStr.replace(/"/g, '""')}"`;
        }
        return cellStr;
      }).join(',')
    ).join('\n');
    
    // Criar blob e fazer download
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `analytics-pro-${period}-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Erro ao exportar para CSV:', error);
    throw new Error('Erro ao exportar dados para CSV');
  }
}

/**
 * Exporta dados de analytics para Excel (formato CSV com extensão .xlsx)
 * Nota: Para verdadeiro Excel, seria necessário uma biblioteca como xlsx
 */
export function exportToExcel(analytics: SellerAnalyticsPro, period: string): void {
  // Por enquanto, vamos usar CSV com extensão .xlsx
  // Em produção, considere usar uma biblioteca como 'xlsx'
  try {
    const rows: string[][] = [];
    
    // Mesma estrutura do CSV, mas com formatação melhorada
    rows.push(['ANÁLISE DE ANALYTICS PRO']);
    rows.push([`Período: ${period}`]);
    rows.push([`Data de exportação: ${new Date().toLocaleString('pt-BR')}`]);
    rows.push([]);
    
    // Métricas principais
    rows.push(['=== MÉTRICAS PRINCIPAIS ===']);
    rows.push(['Métrica', 'Valor']);
    rows.push(['Receita Total', analytics.sales_revenue.toString()]);
    rows.push(['Vendas', analytics.sales_count.toString()]);
    rows.push(['Visualizações de Produtos', analytics.product_views.toString()]);
    rows.push(['Visualizações de Loja', analytics.store_views.toString()]);
    rows.push(['Taxa de Conversão', (analytics.conversion_rate * 100).toFixed(2) + '%']);
    rows.push(['Ticket Médio', analytics.avg_ticket.toString()]);
    rows.push(['Avaliação Média', analytics.customer_rating.toFixed(2)]);
    rows.push(['Saldo a Receber', analytics.pending_balance.toString()]);
    rows.push([]);
    
    // Funil de vendas
    rows.push(['=== FUNIL DE VENDAS ===']);
    rows.push(['Etapa', 'Quantidade', 'Percentual']);
    rows.push(['Visitas à Loja', analytics.sales_funnel.store_views.toString(), '100%']);
    rows.push([
      'Produtos Visualizados',
      analytics.sales_funnel.product_views.toString(),
      (analytics.sales_funnel.funnel_percentages.store_to_product).toFixed(2) + '%'
    ]);
    rows.push([
      'Adicionados ao Carrinho',
      analytics.sales_funnel.cart_adds.toString(),
      (analytics.sales_funnel.funnel_percentages.product_to_cart).toFixed(2) + '%'
    ]);
    rows.push([
      'Revisões de Pedidos',
      analytics.sales_funnel.order_reviews.toString(),
      (analytics.sales_funnel.funnel_percentages.cart_to_review).toFixed(2) + '%'
    ]);
    rows.push([
      'Vendas Concluídas',
      analytics.sales_funnel.sales_completed.toString(),
      (analytics.sales_funnel.funnel_percentages.review_to_sale).toFixed(2) + '%'
    ]);
    rows.push([]);
    
    // Performance por categoria
    rows.push(['=== PERFORMANCE POR CATEGORIA ===']);
    rows.push(['Categoria', 'Receita', 'Vendas', 'Ticket Médio', 'Visualizações', 'Adições ao Carrinho']);
    analytics.category_performance.forEach(category => {
      rows.push([
        category.category,
        category.revenue.toString(),
        category.sales_count.toString(),
        category.avg_ticket.toString(),
        category.views.toString(),
        category.cart_adds.toString()
      ]);
    });
    rows.push([]);
    
    // Produtos mais vendidos
    rows.push(['=== PRODUTOS MAIS VENDIDOS ===']);
    rows.push(['Ranking', 'Produto', 'Vendas', 'Receita', 'Visualizações', 'Taxa de Conversão']);
    analytics.top_products.slice(0, 20).forEach((product, index) => {
      rows.push([
        (index + 1).toString(),
        product.name,
        product.sales.toString(),
        product.revenue.toString(),
        product.views.toString(),
        (product.conversion_rate * 100).toFixed(2) + '%'
      ]);
    });
    
    // Converter para CSV (Excel aceita CSV)
    const csvContent = rows.map(row => 
      row.map(cell => {
        const cellStr = String(cell || '');
        if (cellStr.includes(',') || cellStr.includes('\n') || cellStr.includes('"')) {
          return `"${cellStr.replace(/"/g, '""')}"`;
        }
        return cellStr;
      }).join(',')
    ).join('\n');
    
    // Criar blob e fazer download
    const blob = new Blob(['\ufeff' + csvContent], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `analytics-pro-${period}-${new Date().toISOString().split('T')[0]}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Erro ao exportar para Excel:', error);
    throw new Error('Erro ao exportar dados para Excel');
  }
}

/**
 * Exporta dados de analytics para PDF
 * Nota: Usa window.print() para gerar PDF. Para PDFs mais complexos, considere usar jsPDF
 */
export function exportToPDF(analytics: SellerAnalyticsPro, period: string): void {
  try {
    // Criar uma nova janela com o conteúdo formatado
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      throw new Error('Não foi possível abrir a janela de impressão');
    }
    
    const periodLabels: { [key: string]: string } = {
      '7d': '7 dias',
      '30d': '30 dias',
      '60d': '60 dias',
      '90d': '90 dias'
    };
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Analytics Pro - ${periodLabels[period] || period}</title>
          <style>
            @media print {
              @page {
                margin: 2cm;
              }
            }
            body {
              font-family: Arial, sans-serif;
              padding: 20px;
              color: #333;
            }
            h1 {
              color: #2563eb;
              border-bottom: 3px solid #2563eb;
              padding-bottom: 10px;
            }
            h2 {
              color: #1e40af;
              margin-top: 30px;
              border-bottom: 2px solid #3b82f6;
              padding-bottom: 5px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin: 20px 0;
            }
            th, td {
              border: 1px solid #ddd;
              padding: 8px;
              text-align: left;
            }
            th {
              background-color: #3b82f6;
              color: white;
              font-weight: bold;
            }
            tr:nth-child(even) {
              background-color: #f9fafb;
            }
            .metric-card {
              display: inline-block;
              margin: 10px;
              padding: 15px;
              border: 2px solid #e5e7eb;
              border-radius: 8px;
              min-width: 200px;
            }
            .metric-label {
              font-size: 12px;
              color: #6b7280;
              margin-bottom: 5px;
            }
            .metric-value {
              font-size: 24px;
              font-weight: bold;
              color: #1f2937;
            }
            .section {
              margin-bottom: 40px;
            }
            .footer {
              margin-top: 40px;
              padding-top: 20px;
              border-top: 2px solid #e5e7eb;
              font-size: 12px;
              color: #6b7280;
              text-align: center;
            }
          </style>
        </head>
        <body>
          <h1>Analytics Pro - Relatório Completo</h1>
          <p><strong>Período:</strong> ${periodLabels[period] || period}</p>
          <p><strong>Data de exportação:</strong> ${new Date().toLocaleString('pt-BR')}</p>
          
          <div class="section">
            <h2>Métricas Principais</h2>
            <div class="metric-card">
              <div class="metric-label">Receita Total</div>
              <div class="metric-value">${formatCurrency(analytics.sales_revenue)}</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">Vendas</div>
              <div class="metric-value">${analytics.sales_count}</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">Visualizações</div>
              <div class="metric-value">${formatNumber(analytics.product_views)}</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">Taxa de Conversão</div>
              <div class="metric-value">${formatPercentage(analytics.conversion_rate)}</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">Ticket Médio</div>
              <div class="metric-value">${formatCurrency(analytics.avg_ticket)}</div>
            </div>
          </div>
          
          <div class="section">
            <h2>Funil de Vendas</h2>
            <table>
              <thead>
                <tr>
                  <th>Etapa</th>
                  <th>Quantidade</th>
                  <th>Percentual</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Visitas à Loja</td>
                  <td>${formatNumber(analytics.sales_funnel.store_views)}</td>
                  <td>100%</td>
                </tr>
                <tr>
                  <td>Produtos Visualizados</td>
                  <td>${formatNumber(analytics.sales_funnel.product_views)}</td>
                  <td>${formatPercentage(analytics.sales_funnel.funnel_percentages.store_to_product)}</td>
                </tr>
                <tr>
                  <td>Adicionados ao Carrinho</td>
                  <td>${formatNumber(analytics.sales_funnel.cart_adds)}</td>
                  <td>${formatPercentage(analytics.sales_funnel.funnel_percentages.product_to_cart)}</td>
                </tr>
                <tr>
                  <td>Revisões de Pedidos</td>
                  <td>${formatNumber(analytics.sales_funnel.order_reviews)}</td>
                  <td>${formatPercentage(analytics.sales_funnel.funnel_percentages.cart_to_review)}</td>
                </tr>
                <tr>
                  <td>Vendas Concluídas</td>
                  <td>${formatNumber(analytics.sales_funnel.sales_completed)}</td>
                  <td>${formatPercentage(analytics.sales_funnel.funnel_percentages.review_to_sale)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          
          <div class="section">
            <h2>Performance por Categoria</h2>
            <table>
              <thead>
                <tr>
                  <th>Categoria</th>
                  <th>Receita</th>
                  <th>Vendas</th>
                  <th>Ticket Médio</th>
                  <th>Visualizações</th>
                </tr>
              </thead>
              <tbody>
                ${analytics.category_performance.map(cat => `
                  <tr>
                    <td>${cat.category}</td>
                    <td>${formatCurrency(cat.revenue)}</td>
                    <td>${cat.sales_count}</td>
                    <td>${formatCurrency(cat.avg_ticket)}</td>
                    <td>${formatNumber(cat.views)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          
          <div class="section">
            <h2>Top 10 Produtos Mais Vendidos</h2>
            <table>
              <thead>
                <tr>
                  <th>Ranking</th>
                  <th>Produto</th>
                  <th>Vendas</th>
                  <th>Receita</th>
                  <th>Taxa de Conversão</th>
                </tr>
              </thead>
              <tbody>
                ${analytics.top_products.slice(0, 10).map((product, index) => `
                  <tr>
                    <td>${index + 1}º</td>
                    <td>${product.name}</td>
                    <td>${product.sales}</td>
                    <td>${formatCurrency(product.revenue)}</td>
                    <td>${formatPercentage(product.conversion_rate)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          
          <div class="section">
            <h2>Analytics Avançadas</h2>
            <table>
              <thead>
                <tr>
                  <th>Métrica</th>
                  <th>Valor</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Abandono de Carrinho</td>
                  <td>${analytics.cart_abandonment_data ? formatPercentage(analytics.cart_abandonment) : 'N/A'}</td>
                </tr>
                <tr>
                  <td>Clientes Recorrentes</td>
                  <td>${formatPercentage(analytics.repeat_customers)}</td>
                </tr>
                <tr>
                  <td>Total de Clientes</td>
                  <td>${formatNumber(analytics.total_customers)}</td>
                </tr>
                <tr>
                  <td>Taxa de Churn</td>
                  <td>${formatPercentage(analytics.churn_rate)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          
          <div class="footer">
            <p>Relatório gerado em ${new Date().toLocaleString('pt-BR')}</p>
            <p>Modify - Analytics Pro</p>
          </div>
          
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    
    printWindow.document.close();
  } catch (error) {
    console.error('Erro ao exportar para PDF:', error);
    throw new Error('Erro ao exportar dados para PDF');
  }
}

