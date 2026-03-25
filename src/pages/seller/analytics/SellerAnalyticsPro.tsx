import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSellerAnalyticsPro } from '@hooks/analytics/use-seller-analytics-pro';
import { formatCurrency, formatPercentage, formatNumber } from '@utils/formatters';
import { InsightsSection } from '@components/analytics/InsightsSection';
import { exportToCSV, exportToExcel, exportToPDF } from '@utils/analytics/export-analytics';
import { FiArrowLeft, FiTrendingUp, FiTrendingDown, FiDownload, FiBarChart2, FiEye, FiShoppingCart, FiCheckCircle, FiClock, FiUsers, FiDollarSign, FiPackage, FiTag, FiPercent, FiStar, FiXCircle, FiRotateCcw, FiSearch } from 'react-icons/fi';
import './SellerAnalyticsPro.css';

// Imports dos ícones de categorias
import ModaPetIcon from '@assets/Icons/Categorias/moda pet.svg?url';
import MacacoesIcon from '@assets/Icons/Categorias/Macacoes.svg?url';
import CamisetasETopsIcon from '@assets/Icons/Categorias/Camisetas e Tops.svg?url';
import BlusasECamisasIcon from '@assets/Icons/Categorias/Blusas e Camisas.svg?url';
import CalcasIcon from '@assets/Icons/Categorias/Calcas.svg?url';
import ShortsEBermudasIcon from '@assets/Icons/Categorias/Shorts e Bermudas.svg?url';
import CasacosEJaquetasIcon from '@assets/Icons/Categorias/Casacos e Jaquetas.svg?url';
import CalcadosIcon from '@assets/Icons/Categorias/Calcados.svg?url';
import BolsasEAcessoriosIcon from '@assets/Icons/Categorias/Bolsas e Acessorios.svg?url';
import IntimaEHomewearIcon from '@assets/Icons/Categorias/Intima e Homewear.svg?url';
import PraiaIcon from '@assets/Icons/Categorias/Praia.svg?url';
import InfantilIcon from '@assets/Icons/Categorias/infantil.svg?url';
import VestidosIcon from '@assets/Icons/Categorias/Vestidos.svg?url';
import SaiasIcon from '@assets/Icons/Categorias/Saias.svg?url';

// Função para mapear o nome da categoria para o ícone SVG correspondente
const getCategoryIcon = (categoryName: string): string => {
  const iconMap: { [key: string]: string } = {
    'Moda Pet': ModaPetIcon,
    'Macacões': MacacoesIcon,
    'Macacoes': MacacoesIcon,
    'Camisetas e Tops': CamisetasETopsIcon,
    'Blusas e Camisas': BlusasECamisasIcon,
    'Calças': CalcasIcon,
    'Calcas': CalcasIcon,
    'Shorts e Bermudas': ShortsEBermudasIcon,
    'Casacos e Jaquetas': CasacosEJaquetasIcon,
    'Calçados': CalcadosIcon,
    'Calcados': CalcadosIcon,
    'Bolsas e Acessórios': BolsasEAcessoriosIcon,
    'Bolsas e Acessorios': BolsasEAcessoriosIcon,
    'Íntima e Homewear': IntimaEHomewearIcon,
    'Intima e Homewear': IntimaEHomewearIcon,
    'Praia': PraiaIcon,
    'Infantil': InfantilIcon,
    'Vestidos': VestidosIcon,
    'Saias': SaiasIcon,
  };

  // Tenta encontrar o mapeamento exato
  if (iconMap[categoryName]) {
    return iconMap[categoryName];
  }

  // Tenta encontrar por correspondência parcial (case-insensitive)
  const normalizedName = categoryName.trim();
  for (const [key, value] of Object.entries(iconMap)) {
    if (key.toLowerCase().trim() === normalizedName.toLowerCase()) {
      return value;
    }
  }

  // Fallback: retorna o primeiro ícone disponível ou um placeholder
  return ModaPetIcon;
};

// Componente de Gráfico de Pizza para Segmentação
interface PieChartData {
  label: string;
  value: number;
  color: string;
}

interface SegmentationPieChartProps {
  data: PieChartData[];
}

const SegmentationPieChart: React.FC<SegmentationPieChartProps> = ({ data }) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState<{ x: number; y: number } | null>(null);
  
  const size = 140;
  const radius = size / 2 - 10;
  const centerX = size / 2;
  const centerY = size / 2;
  
  // Filtrar apenas segmentos com valor > 0
  const filteredData = data.filter(item => item.value > 0);
  
  // Calcular ângulos para cada segmento
  let currentAngle = -90; // Começar do topo
  const total = filteredData.reduce((sum, item) => sum + item.value, 0);
  
  const segments = filteredData.map((item) => {
    const percentage = total > 0 ? item.value / total : 0;
    const angle = percentage * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + angle;
    
    // Calcular coordenadas do arco
    const startAngleRad = (startAngle * Math.PI) / 180;
    const endAngleRad = (endAngle * Math.PI) / 180;
    
    const x1 = centerX + radius * Math.cos(startAngleRad);
    const y1 = centerY + radius * Math.sin(startAngleRad);
    const x2 = centerX + radius * Math.cos(endAngleRad);
    const y2 = centerY + radius * Math.sin(endAngleRad);
    
    const largeArcFlag = angle > 180 ? 1 : 0;
    
    const pathData = [
      `M ${centerX} ${centerY}`,
      `L ${x1} ${y1}`,
      `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}`,
      'Z'
    ].join(' ');
    
    // Calcular ponto médio do segmento para posicionar tooltip
    const midAngle = (startAngle + endAngle) / 2;
    const midAngleRad = (midAngle * Math.PI) / 180;
    const tooltipX = centerX + (radius * 0.7) * Math.cos(midAngleRad);
    const tooltipY = centerY + (radius * 0.7) * Math.sin(midAngleRad);
    
    currentAngle = endAngle;
    
    return {
      path: pathData,
      color: item.color,
      label: item.label,
      percentage: item.value,
      tooltipX,
      tooltipY
    };
  });
  
  const handleMouseEnter = (index: number, event: React.MouseEvent<SVGPathElement>) => {
    setHoveredIndex(index);
    const svgElement = event.currentTarget.closest('svg');
    const wrapperElement = event.currentTarget.closest('.pie-chart-wrapper');
    if (svgElement && wrapperElement && segments[index]) {
      const svgRect = svgElement.getBoundingClientRect();
      const wrapperRect = wrapperElement.getBoundingClientRect();
      setTooltipPosition({
        x: (svgRect.left - wrapperRect.left) + segments[index].tooltipX,
        y: (svgRect.top - wrapperRect.top) + segments[index].tooltipY
      });
    }
  };
  
  const handleMouseLeave = () => {
    setHoveredIndex(null);
    setTooltipPosition(null);
  };
  
  const handleMouseMove = (index: number, event: React.MouseEvent<SVGPathElement>) => {
    if (hoveredIndex === index && segments[index]) {
      const svgElement = event.currentTarget.closest('svg');
      const wrapperElement = event.currentTarget.closest('.pie-chart-wrapper');
      if (svgElement && wrapperElement) {
        const svgRect = svgElement.getBoundingClientRect();
        const wrapperRect = wrapperElement.getBoundingClientRect();
        setTooltipPosition({
          x: (svgRect.left - wrapperRect.left) + segments[index].tooltipX,
          y: (svgRect.top - wrapperRect.top) + segments[index].tooltipY
        });
      }
    }
  };
  
  if (filteredData.length === 0) {
    return (
      <div className="pie-chart-empty">
        <p>Sem dados para exibir</p>
      </div>
    );
  }
  
  const hoveredSegment = hoveredIndex !== null ? segments[hoveredIndex] : null;
  
  return (
    <div className="pie-chart-wrapper">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {segments.map((segment, index) => (
          <path
            key={index}
            d={segment.path}
            fill={segment.color}
            stroke="#FFFFFF"
            strokeWidth="2"
            className="pie-segment"
            style={{
              opacity: hoveredIndex === null ? 1 : hoveredIndex === index ? 1 : 0.5,
              transition: 'opacity 0.2s ease'
            }}
            onMouseEnter={(e) => handleMouseEnter(index, e)}
            onMouseLeave={handleMouseLeave}
            onMouseMove={(e) => handleMouseMove(index, e)}
          />
        ))}
      </svg>
      {hoveredSegment && tooltipPosition && (
        <div
          className="pie-chart-tooltip"
          style={{
            left: `${tooltipPosition.x}px`,
            top: `${tooltipPosition.y}px`
          }}
        >
          <div className="tooltip-label">{hoveredSegment.label}</div>
          <div className="tooltip-value">{formatPercentage(hoveredSegment.percentage)}</div>
        </div>
      )}
    </div>
  );
};

// Componente para renderizar uma linha de produto com gerenciamento de estado de imagem
interface ProductImageRowProps {
  product: {
    product_id: string;
    name: string;
    image_url?: string | null;
    sales: number;
    revenue: number;
  };
  rank: number;
}

const ProductImageRow: React.FC<ProductImageRowProps> = ({ product, rank }) => {
  const [imageError, setImageError] = useState(false);
  const [imageLoading, setImageLoading] = useState(!!product.image_url);

  const handleImageError = () => {
    setImageError(true);
    setImageLoading(false);
  };

  const handleImageLoad = () => {
    setImageLoading(false);
  };

  return (
    <div className="product-row">
      {/* Ranking */}
      <div className="product-rank">{rank}º</div>
      
      {/* Imagem */}
      <div className="product-image">
        {product.image_url && !imageError ? (
          <>
            {imageLoading && (
              <div className="no-image product-image-placeholder">📦</div>
            )}
            <img
              src={product.image_url}
              alt={product.name}
              width={64}
              height={64}
              loading="lazy"
              onError={handleImageError}
              onLoad={handleImageLoad}
              className={imageLoading ? 'product-image-loading' : 'product-image-loaded'}
            />
          </>
        ) : (
          <div className="no-image">📦</div>
        )}
      </div>
      
      {/* Nome */}
      <div className="product-info">
        <h3>{product.name}</h3>
      </div>
      
      {/* Vendas */}
      <div className="product-sales">
        {formatNumber(product.sales)}
      </div>
      
      {/* Total Vendas */}
      <div className="product-revenue">
        {formatCurrency(product.revenue)}
      </div>
    </div>
  );
};

export const SellerAnalyticsPro: React.FC = () => {
  const navigate = useNavigate();
  const [selectedPeriod, setSelectedPeriod] = useState<'7d' | '30d' | '60d' | '90d'>('30d');
  const [peakHoursView, setPeakHoursView] = useState<'views' | 'sales' | 'conversion'>('views');
  const [categoryView, setCategoryView] = useState<'revenue' | 'sales' | 'ticket' | 'views' | 'cart'>('revenue');
  
  // Estados para seção "Produtos Mais Vendidos"
  const [productsSortOrder, setProductsSortOrder] = useState<'most' | 'least'>('most');
  const [productsSelectedCategory, setProductsSelectedCategory] = useState<string>('all');
  const [productsSearchQuery, setProductsSearchQuery] = useState<string>('');
  const [productsDebouncedSearch, setProductsDebouncedSearch] = useState<string>('');
  const [productsCurrentPage, setProductsCurrentPage] = useState<number>(1);
  const productsItemsPerPage = 5;
  
  const { data: analytics, isLoading, error } = useSellerAnalyticsPro(selectedPeriod);
  
  // Query separada para dados fixos de 30 dias (usado apenas no header)
  const { data: headerAnalytics } = useSellerAnalyticsPro('30d');

  // Debug: Log analytics data
  React.useEffect(() => {
    if (analytics) {
      console.log("📊 ANALYTICS PRO PAGE - Full data:", analytics);
      console.log("📊 ANALYTICS PRO PAGE - Sales count:", analytics.sales_count);
      console.log("📊 ANALYTICS PRO PAGE - Category performance:", analytics.category_performance);
      console.log("📊 ANALYTICS PRO PAGE - Period comparison:", analytics.period_comparison);
      
      // Debug: Comparação entre métricas (apenas para visualização)
      // NOTA: category_performance.sales_count conta ITENS, enquanto 
      // period_comparison.sales_count conta PEDIDOS. São métricas diferentes.
      const totalCategorySales = analytics.category_performance.reduce((sum, cat) => sum + cat.sales_count, 0);
      console.log("📊 ANALYTICS PRO PAGE - Total sales in categories:", totalCategorySales);
      console.log("📊 ANALYTICS PRO PAGE - Total sales in comparison:", analytics.period_comparison.current_period.sales_count);
      
      // Nota: A soma de vendas por categoria pode ser maior que o total de pedidos
      // porque um pedido pode conter itens de múltiplas categorias
      // Isso é esperado e não é um erro
      // Nota: A soma de vendas por categoria pode ser diferente do total de pedidos
      // porque categorias contam itens vendidos, não pedidos únicos
      // Isso é esperado e não é um erro
      if (totalCategorySales !== analytics.period_comparison.current_period.sales_count) {
        // Log informativo (não é erro - são métricas diferentes)
        console.log("ℹ️ INFO: Diferença entre vendas por categoria e total de pedidos (esperado - métricas diferentes):");
        console.log(`   - Vendas nas categorias (itens): ${totalCategorySales}`);
        console.log(`   - Vendas no comparativo (pedidos únicos): ${analytics.period_comparison.current_period.sales_count}`);
        console.log("   Categorias contam itens vendidos, comparativo conta pedidos únicos.");
      }
    }
  }, [analytics]);

  // Debounce para busca de produtos
  useEffect(() => {
    const timer = setTimeout(() => {
      setProductsDebouncedSearch(productsSearchQuery);
      setProductsCurrentPage(1); // Resetar para primeira página ao buscar
    }, 300);
    return () => clearTimeout(timer);
  }, [productsSearchQuery]);

  // Resetar página quando filtros mudarem
  useEffect(() => {
    setProductsCurrentPage(1);
  }, [productsSelectedCategory, productsDebouncedSearch, productsSortOrder]);

  // Lógica de filtragem, ordenação e paginação para produtos
  const getFilteredAndPaginatedProducts = () => {
    if (!analytics?.all_products) return { filtered: [], paginated: [], totalPages: 0 };

    // 1. Filtrar por categoria
    let filtered = productsSelectedCategory === 'all'
      ? analytics.all_products
      : analytics.all_products.filter(p => p.category_id === productsSelectedCategory);

    // 2. Filtrar por busca
    if (productsDebouncedSearch) {
      filtered = filtered.filter(p =>
        p.name.toLowerCase().includes(productsDebouncedSearch.toLowerCase())
      );
    }

    // 3. Ordenar
    const sorted = [...filtered].sort((a, b) => {
      if (productsSortOrder === 'most') {
        return b.sales - a.sales;
      } else {
        return a.sales - b.sales;
      }
    });

    // 4. Paginar
    const totalPages = Math.ceil(sorted.length / productsItemsPerPage);
    const startIndex = (productsCurrentPage - 1) * productsItemsPerPage;
    const paginated = sorted.slice(startIndex, startIndex + productsItemsPerPage);

    return { filtered: sorted, paginated, totalPages };
  };

  const { filtered: filteredProducts, paginated: paginatedProducts, totalPages: productsTotalPages } = getFilteredAndPaginatedProducts();

  // Função para gerar números de página com ellipsis
  const generatePageNumbers = (totalPages: number, currentPage: number): (number | string)[] => {
    const pages: (number | string)[] = [];
    const maxVisible = 7;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 5; i++) {
          pages.push(i);
        }
        pages.push('...');
        pages.push(totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1);
        pages.push('...');
        for (let i = totalPages - 4; i <= totalPages; i++) {
          pages.push(i);
        }
      } else {
        pages.push(1);
        pages.push('...');
        for (let i = currentPage - 1; i <= currentPage + 1; i++) {
          pages.push(i);
        }
        pages.push('...');
        pages.push(totalPages);
      }
    }

    return pages;
  };

  if (isLoading) {
    return (
      <div className="analytics-pro-loading">
        <div className="loading-spinner"></div>
        <h2>Carregando Analytics PRO...</h2>
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="analytics-pro-error">
        <h2>Erro ao carregar analytics</h2>
        <p>{error?.message || 'Erro desconhecido'}</p>
        <button onClick={() => navigate('/area-do-vendedor')}>Voltar ao Início</button>
      </div>
    );
  }

  const periodLabels = {
    '7d': '7 dias',
    '30d': '30 dias',
    '60d': '60 dias',
    '90d': '90 dias'
  };

  const getTrendIcon = (value: number) => {
    return value >= 0 ? <FiTrendingUp className="trend-up" /> : <FiTrendingDown className="trend-down" />;
  };


  const formatStoreDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', { 
      day: '2-digit', 
      month: '2-digit', 
      year: 'numeric' 
    });
  };

  return (
    <div className="analytics-pro">
      <div className="analytics-pro-container">
      {/* Header */}
      <div className="analytics-pro-header">
        <button className="btn-back" onClick={() => navigate('/area-do-vendedor')}>
          <FiArrowLeft /> Voltar
        </button>
        <div className="header-content">
          <div className="header-title-group">
            <h1>Analytics Pro</h1>
            <p>Insights detalhados para impulsionar suas vendas</p>
          </div>
        </div>
        <div className="header-actions">
          <div className="period-selector">
            {(['7d', '30d', '60d', '90d'] as const).map(period => (
              <button
                key={period}
                className={`period-btn ${selectedPeriod === period ? 'active' : ''}`}
                onClick={() => setSelectedPeriod(period)}
              >
                {periodLabels[period]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="analytics-content">
        {/* 1. Visão Geral - KPIs Principais (SEMPRE 30 dias fixos - apenas header) */}
        <div className="analytics-section">
          <div className="overview-section">
            <div className="section-header">
              <div>
                <h2>Visão Geral</h2>
                <span>Últimos 30 dias</span>
              </div>
            </div>
            <div className="metrics-grid">
              <div className="metric-card">
                <div className="metric-header">
                  <h3>Receita</h3>
                </div>
                <div className="metric-value">{formatCurrency(headerAnalytics?.sales_revenue || 0)}</div>
                <div className={`metric-trend ${headerAnalytics && headerAnalytics.period_comparison.growth_percentage >= 0 ? 'positive' : 'negative'}`}>
                  {headerAnalytics && getTrendIcon(headerAnalytics.period_comparison.growth_percentage)}
                  <span>{headerAnalytics ? formatPercentage(Math.abs(headerAnalytics.period_comparison.growth_percentage)) : '0,00%'}</span>
                  <span className="trend-label">vs período anterior</span>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <h3>Vendas</h3>
                </div>
                <div className="metric-value">{headerAnalytics?.sales_count || 0}</div>
                <div className={`metric-trend ${
                  headerAnalytics && headerAnalytics.period_comparison.previous_period.sales_count > 0
                    ? ((headerAnalytics.period_comparison.current_period.sales_count - headerAnalytics.period_comparison.previous_period.sales_count) / headerAnalytics.period_comparison.previous_period.sales_count) * 100 >= 0 ? 'positive' : 'negative'
                    : 'neutral'
                }`}>
                  {headerAnalytics && getTrendIcon(
                    headerAnalytics.period_comparison.previous_period.sales_count > 0
                      ? ((headerAnalytics.period_comparison.current_period.sales_count - headerAnalytics.period_comparison.previous_period.sales_count) / headerAnalytics.period_comparison.previous_period.sales_count) * 100
                      : 0
                  )}
                  <span>
                    {headerAnalytics && headerAnalytics.period_comparison.previous_period.sales_count > 0
                      ? formatPercentage(Math.abs(((headerAnalytics.period_comparison.current_period.sales_count - headerAnalytics.period_comparison.previous_period.sales_count) / headerAnalytics.period_comparison.previous_period.sales_count) * 100))
                      : '0,00%'}
                  </span>
                  <span className="trend-label">vs período anterior</span>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <h3>Visualizações</h3>
                </div>
                <div className="metric-value">{formatNumber(headerAnalytics?.product_views || 0)}</div>
                <div className={`metric-trend ${
                  headerAnalytics && headerAnalytics.period_comparison.previous_period.product_views > 0
                    ? ((headerAnalytics.period_comparison.current_period.product_views - headerAnalytics.period_comparison.previous_period.product_views) / headerAnalytics.period_comparison.previous_period.product_views) * 100 >= 0 ? 'positive' : 'negative'
                    : 'neutral'
                }`}>
                  {headerAnalytics && getTrendIcon(
                    headerAnalytics.period_comparison.previous_period.product_views > 0
                      ? ((headerAnalytics.period_comparison.current_period.product_views - headerAnalytics.period_comparison.previous_period.product_views) / headerAnalytics.period_comparison.previous_period.product_views) * 100
                      : 0
                  )}
                  <span>
                    {headerAnalytics && headerAnalytics.period_comparison.previous_period.product_views > 0
                      ? formatPercentage(Math.abs(((headerAnalytics.period_comparison.current_period.product_views - headerAnalytics.period_comparison.previous_period.product_views) / headerAnalytics.period_comparison.previous_period.product_views) * 100))
                      : '0,00%'}
                  </span>
                  <span className="trend-label">vs período anterior</span>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <h3>Conversão</h3>
                </div>
                <div className="metric-value">{formatPercentage(headerAnalytics?.conversion_rate || 0)}</div>
                <div className={`metric-trend ${
                  headerAnalytics && headerAnalytics.period_comparison.previous_period.conversion_rate > 0
                    ? (headerAnalytics.period_comparison.current_period.conversion_rate - headerAnalytics.period_comparison.previous_period.conversion_rate) >= 0 ? 'positive' : 'negative'
                    : 'neutral'
                }`}>
                  {headerAnalytics && getTrendIcon(
                    headerAnalytics.period_comparison.previous_period.conversion_rate > 0
                      ? headerAnalytics.period_comparison.current_period.conversion_rate - headerAnalytics.period_comparison.previous_period.conversion_rate
                      : 0
                  )}
                  <span>
                    {headerAnalytics && headerAnalytics.period_comparison.previous_period.conversion_rate > 0
                      ? formatPercentage(Math.abs(headerAnalytics.period_comparison.current_period.conversion_rate - headerAnalytics.period_comparison.previous_period.conversion_rate))
                      : '0,00%'}
                  </span>
                  <span className="trend-label">vs período anterior</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Evolução do Período - 6 métricas em grid 3x2 */}
        <div className="analytics-section">
          <div className="comparison-section">
            <div className="section-header">
              <div>
                <h2>Evolução do Período</h2>
                <span>Análise comparativa dos últimos {periodLabels[selectedPeriod]}</span>
              </div>
            </div>

            <div className="evolution-grid">
              {/* Linha 1 - Card Receita */}
              <div className="evolution-card">
                <div className="evolution-icon-wrapper">
                  <FiDollarSign className="evolution-react-icon" />
                </div>
                <div className="evolution-content">
                  <h4>Receita Total</h4>
                  <div className="evolution-value">{formatCurrency(analytics.period_comparison.current_period.sales_revenue)}</div>
                  <div className={`evolution-trend ${analytics.period_comparison.growth_percentage >= 0 ? 'positive' : 'negative'}`}>
                    {getTrendIcon(analytics.period_comparison.growth_percentage)}
                    <span>{formatPercentage(Math.abs(analytics.period_comparison.growth_percentage))}</span>
                  </div>
                  <div className="evolution-transition">
                    <span className="evolution-previous">{formatCurrency(analytics.period_comparison.previous_period.sales_revenue)}</span>
                    <span className="evolution-arrow">→</span>
                    <span className="evolution-current">{formatCurrency(analytics.period_comparison.current_period.sales_revenue)}</span>
                  </div>
                </div>
              </div>

              {/* Linha 1 - Card Vendas */}
              <div className="evolution-card">
                <div className="evolution-icon-wrapper">
                  <FiPackage className="evolution-react-icon" />
                </div>
                <div className="evolution-content">
                  <h4>Total de Vendas</h4>
                  <div className="evolution-value">{analytics.period_comparison.current_period.sales_count}</div>
                  <div className={`evolution-trend ${
                    analytics.period_comparison.previous_period.sales_count > 0
                      ? ((analytics.period_comparison.current_period.sales_count - analytics.period_comparison.previous_period.sales_count) / analytics.period_comparison.previous_period.sales_count) * 100 >= 0 ? 'positive' : 'negative'
                      : 'neutral'
                  }`}>
                    {getTrendIcon(
                      analytics.period_comparison.previous_period.sales_count > 0
                        ? ((analytics.period_comparison.current_period.sales_count - analytics.period_comparison.previous_period.sales_count) / analytics.period_comparison.previous_period.sales_count) * 100
                        : 0
                    )}
                    <span>
                      {analytics.period_comparison.previous_period.sales_count > 0
                        ? formatPercentage(Math.abs(((analytics.period_comparison.current_period.sales_count - analytics.period_comparison.previous_period.sales_count) / analytics.period_comparison.previous_period.sales_count) * 100))
                        : '0,00%'}
                    </span>
                  </div>
                  <div className="evolution-transition">
                    <span className="evolution-previous">{analytics.period_comparison.previous_period.sales_count}</span>
                    <span className="evolution-arrow">→</span>
                    <span className="evolution-current">{analytics.period_comparison.current_period.sales_count}</span>
                  </div>
                </div>
              </div>

              {/* Linha 1 - Card Ticket Médio */}
              <div className="evolution-card">
                <div className="evolution-icon-wrapper">
                  <FiTag className="evolution-react-icon" />
                </div>
                <div className="evolution-content">
                  <h4>Ticket Médio</h4>
                  <div className="evolution-value">{formatCurrency(analytics.period_comparison.current_period.avg_ticket)}</div>
                  <div className={`evolution-trend ${
                    analytics.period_comparison.previous_period.avg_ticket > 0
                      ? ((analytics.period_comparison.current_period.avg_ticket - analytics.period_comparison.previous_period.avg_ticket) / analytics.period_comparison.previous_period.avg_ticket) * 100 >= 0 ? 'positive' : 'negative'
                      : 'neutral'
                  }`}>
                    {getTrendIcon(
                      analytics.period_comparison.previous_period.avg_ticket > 0
                        ? ((analytics.period_comparison.current_period.avg_ticket - analytics.period_comparison.previous_period.avg_ticket) / analytics.period_comparison.previous_period.avg_ticket) * 100
                        : 0
                    )}
                    <span>
                      {analytics.period_comparison.previous_period.avg_ticket > 0
                        ? formatPercentage(Math.abs(((analytics.period_comparison.current_period.avg_ticket - analytics.period_comparison.previous_period.avg_ticket) / analytics.period_comparison.previous_period.avg_ticket) * 100))
                        : '0,00%'}
                    </span>
                  </div>
                  <div className="evolution-transition">
                    <span className="evolution-previous">{formatCurrency(analytics.period_comparison.previous_period.avg_ticket)}</span>
                    <span className="evolution-arrow">→</span>
                    <span className="evolution-current">{formatCurrency(analytics.period_comparison.current_period.avg_ticket)}</span>
                  </div>
                </div>
              </div>

              {/* Linha 2 - Card Visualizações */}
              <div className="evolution-card">
                <div className="evolution-icon-wrapper">
                  <FiEye className="evolution-react-icon" />
                </div>
                <div className="evolution-content">
                  <h4>Visualizações</h4>
                  <div className="evolution-value">{formatNumber(analytics.period_comparison.current_period.product_views)}</div>
                  <div className={`evolution-trend ${
                    analytics.period_comparison.previous_period.product_views > 0
                      ? ((analytics.period_comparison.current_period.product_views - analytics.period_comparison.previous_period.product_views) / analytics.period_comparison.previous_period.product_views) * 100 >= 0 ? 'positive' : 'negative'
                      : 'neutral'
                  }`}>
                    {getTrendIcon(
                      analytics.period_comparison.previous_period.product_views > 0
                        ? ((analytics.period_comparison.current_period.product_views - analytics.period_comparison.previous_period.product_views) / analytics.period_comparison.previous_period.product_views) * 100
                        : 0
                    )}
                    <span>
                      {analytics.period_comparison.previous_period.product_views > 0
                        ? formatPercentage(Math.abs(((analytics.period_comparison.current_period.product_views - analytics.period_comparison.previous_period.product_views) / analytics.period_comparison.previous_period.product_views) * 100))
                        : '0,00%'}
                    </span>
                  </div>
                  <div className="evolution-transition">
                    <span className="evolution-previous">{formatNumber(analytics.period_comparison.previous_period.product_views)}</span>
                    <span className="evolution-arrow">→</span>
                    <span className="evolution-current">{formatNumber(analytics.period_comparison.current_period.product_views)}</span>
                  </div>
                </div>
              </div>

              {/* Linha 2 - Card Conversão */}
              <div className="evolution-card">
                <div className="evolution-icon-wrapper">
                  <FiPercent className="evolution-react-icon" />
                </div>
                <div className="evolution-content">
                  <h4>Taxa de Conversão</h4>
                  <div className="evolution-value">{formatPercentage(analytics.period_comparison.current_period.conversion_rate)}</div>
                  <div className={`evolution-trend ${
                    analytics.period_comparison.previous_period.conversion_rate > 0
                      ? (analytics.period_comparison.current_period.conversion_rate - analytics.period_comparison.previous_period.conversion_rate) >= 0 ? 'positive' : 'negative'
                      : 'neutral'
                  }`}>
                    {getTrendIcon(
                      analytics.period_comparison.previous_period.conversion_rate > 0
                        ? analytics.period_comparison.current_period.conversion_rate - analytics.period_comparison.previous_period.conversion_rate
                        : 0
                    )}
                    <span>
                      {analytics.period_comparison.previous_period.conversion_rate > 0
                        ? formatPercentage(Math.abs(analytics.period_comparison.current_period.conversion_rate - analytics.period_comparison.previous_period.conversion_rate))
                        : '0,00%'}
                    </span>
                  </div>
                  <div className="evolution-transition">
                    <span className="evolution-previous">{formatPercentage(analytics.period_comparison.previous_period.conversion_rate)}</span>
                    <span className="evolution-arrow">→</span>
                    <span className="evolution-current">{formatPercentage(analytics.period_comparison.current_period.conversion_rate)}</span>
                  </div>
                </div>
              </div>

              {/* Linha 2 - Card Avaliações */}
              <div className="evolution-card">
                <div className="evolution-icon-wrapper">
                  <FiStar className="evolution-react-icon" />
                </div>
                <div className="evolution-content">
                  <h4>Avaliação Média</h4>
                  <div className="evolution-value">{analytics.period_comparison.current_period.customer_rating.toFixed(1)}</div>
                  <div className={`evolution-trend ${
                    analytics.period_comparison.previous_period.customer_rating > 0
                      ? (analytics.period_comparison.current_period.customer_rating - analytics.period_comparison.previous_period.customer_rating) >= 0 ? 'positive' : 'negative'
                      : 'neutral'
                  }`}>
                    {getTrendIcon(
                      analytics.period_comparison.previous_period.customer_rating > 0
                        ? analytics.period_comparison.current_period.customer_rating - analytics.period_comparison.previous_period.customer_rating
                        : 0
                    )}
                    <span>
                      {analytics.period_comparison.previous_period.customer_rating > 0
                        ? (analytics.period_comparison.current_period.customer_rating - analytics.period_comparison.previous_period.customer_rating).toFixed(1)
                        : '0,0'}
                    </span>
                  </div>
                  <div className="evolution-transition">
                    <span className="evolution-previous">{analytics.period_comparison.previous_period.customer_rating.toFixed(1)}</span>
                    <span className="evolution-arrow">→</span>
                    <span className="evolution-current">{analytics.period_comparison.current_period.customer_rating.toFixed(1)}</span>
                  </div>
                </div>
              </div>
            </div>

            <p className="evolution-footer">Período anterior → Período atual</p>
          </div>
        </div>

        {/* 3. Analytics Avançadas - Métricas de retenção/abandono */}
        <div className="analytics-section">
          <div className="advanced-section">
            <div className="section-header">
              <div>
                <h2>Analytics Avançadas</h2>
                <span>Métricas PRO</span>
              </div>
              <p className="section-note">
                Dados calculados desde a abertura da loja ({formatStoreDate(analytics.store_created_at)})
              </p>
            </div>

            <div className="advanced-metrics-grid">
              <div className="advanced-metric-card">
                <div className="metric-icon"><FiPackage /></div>
                <div className="advanced-metric-card-content">
                  <div className="advanced-metric-card-info">
                    <h3>Valor em Estoque</h3>
                    <p>Valor total dos produtos ativos em estoque</p>
                  </div>
                  <div className="advanced-metric-card-values">
                    <div className="metric-value-large">
                      {analytics.total_stock_value > 0
                        ? formatCurrency(analytics.total_stock_value)
                        : formatCurrency(0)}
                    </div>
                    <div className="metric-change">
                      {analytics.total_stock_value > 0
                        ? 'Valor avaliado considerando descontos ativos'
                        : 'Sem produtos em estoque'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="advanced-metric-card">
                <div className="metric-icon"><FiDollarSign /></div>
                <div className="advanced-metric-card-content">
                  <div className="advanced-metric-card-info">
                    <h3>Receita de Clientes Recorrentes</h3>
                    <p>Receita gerada por clientes que compraram 2+ vezes</p>
                  </div>
                  <div className="advanced-metric-card-values">
                    <div className="metric-value-large">
                      {analytics.loyal_customers_revenue > 0
                        ? formatCurrency(analytics.loyal_customers_revenue)
                        : formatCurrency(0)}
                    </div>
                    <div className="metric-change">
                      {analytics.loyal_customers_percentage > 0
                        ? `${formatPercentage(analytics.loyal_customers_percentage)} da receita total`
                        : 'Sem receita de clientes recorrentes'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="advanced-metric-card">
                <div className="metric-icon"><FiUsers /></div>
                <div className="advanced-metric-card-content">
                  <div className="advanced-metric-card-info">
                    <h3>Clientes Recorrentes</h3>
                    <p>Percentual de clientes que compraram 2+ vezes</p>
                  </div>
                  <div className="advanced-metric-card-values">
                    <div className="metric-value-large">
                      {analytics.total_customers > 0 
                        ? formatPercentage(analytics.repeat_customers)
                        : '0,00%'}
                    </div>
                    <div className="metric-change">
                      {analytics.total_customers > 0
                        ? `${formatNumber(analytics.repeat_customers_count)} de ${formatNumber(analytics.total_customers)} clientes`
                        : 'Sem dados suficientes'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="advanced-metric-card">
                <div className="metric-icon"><FiShoppingCart /></div>
                <div className="advanced-metric-card-content">
                  <div className="advanced-metric-card-info">
                    <h3>Abandono de Carrinho</h3>
                    <p>Carrinhos iniciados que não viraram compra</p>
                  </div>
                  <div className="advanced-metric-card-values">
                    <div className="metric-value-large">
                      {analytics.cart_abandonment_data && analytics.cart_abandonment_data.total_unique_carts > 0 
                        ? formatPercentage(analytics.cart_abandonment)
                        : '0,00%'}
                    </div>
                    <div className="metric-change">
                      {analytics.cart_abandonment_data && analytics.cart_abandonment_data.total_unique_carts > 0 
                        ? `${analytics.cart_abandonment_data.abandoned_carts} carrinhos abandonados`
                        : 'Sem dados suficientes'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="advanced-metric-card">
                <div className="metric-icon"><FiXCircle /></div>
                <div className="advanced-metric-card-content">
                  <div className="advanced-metric-card-info">
                    <h3>Pedidos Cancelados</h3>
                    <p>Pedidos cancelados desde a abertura da loja</p>
                  </div>
                  <div className="advanced-metric-card-values">
                    <div className="metric-value-large">
                      {analytics.cancelled_orders_count > 0
                        ? `${formatNumber(analytics.cancelled_orders_count)} pedidos`
                        : '0 pedidos'}
                    </div>
                    <div className="metric-change">
                      {analytics.cancelled_orders_percentage > 0
                        ? `${formatPercentage(analytics.cancelled_orders_percentage)} do total`
                        : 'Sem cancelamentos'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="advanced-metric-card">
                <div className="metric-icon"><FiRotateCcw /></div>
                <div className="advanced-metric-card-content">
                  <div className="advanced-metric-card-info">
                    <h3>Devoluções</h3>
                    <p>Devoluções desde a abertura da loja</p>
                  </div>
                  <div className="advanced-metric-card-values">
                    <div className="metric-value-large">
                      {analytics.refunded_orders_count > 0
                        ? `${formatNumber(analytics.refunded_orders_count)} devoluções`
                        : '0 devoluções'}
                    </div>
                    <div className="metric-change">
                      {analytics.refunded_orders_percentage > 0
                        ? `${formatPercentage(analytics.refunded_orders_percentage)} das vendas`
                        : 'Sem devoluções'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4. Funil de Vendas - Jornada do cliente */}
        <div className="analytics-section">
          <div className="funnel-section">
            <div className="section-header">
              <div>
                <h2>Funil de Vendas</h2>
                <span>Jornada completa do cliente</span>
              </div>
              <p className="section-note">
                Dados dos últimos {periodLabels[selectedPeriod]}
              </p>
            </div>
            
            <div className="advanced-metrics-grid">
              <div className="advanced-metric-card">
                <div className="metric-icon"><FiEye /></div>
                <div className="advanced-metric-card-content">
                  <div className="advanced-metric-card-info">
                    <h3>Visitas à loja</h3>
                    <p>Total de acessos à sua loja</p>
                  </div>
                  <div className="advanced-metric-card-values">
                    <div className="metric-value-large">
                      {formatNumber(analytics.sales_funnel.store_views)}
                    </div>
                    <div className={`metric-change ${
                      (analytics.sales_funnel.store_views - (analytics.period_comparison.previous_period.store_views || 0)) >= 0 ? 'positive' : 'negative'
                    }`}>
                      {(analytics.sales_funnel.store_views - (analytics.period_comparison.previous_period.store_views || 0)) >= 0 ? '+' : ''}
                      {formatNumber(analytics.sales_funnel.store_views - (analytics.period_comparison.previous_period.store_views || 0))} vs período anterior
                    </div>
                  </div>
                </div>
              </div>

              <div className="advanced-metric-card">
                <div className="metric-icon"><FiBarChart2 /></div>
                <div className="advanced-metric-card-content">
                  <div className="advanced-metric-card-info">
                    <h3>Produtos visualizados</h3>
                    <p>Acessos aos seus produtos na plataforma</p>
                  </div>
                  <div className="advanced-metric-card-values">
                    <div className="metric-value-large">
                      {formatNumber(analytics.sales_funnel.product_views)}
                    </div>
                    <div className={`metric-change ${
                      (analytics.product_views - (analytics.period_comparison.previous_period.product_views || 0)) >= 0 ? 'positive' : 'negative'
                    }`}>
                      {(analytics.product_views - (analytics.period_comparison.previous_period.product_views || 0)) >= 0 ? '+' : ''}
                      {formatNumber(analytics.product_views - (analytics.period_comparison.previous_period.product_views || 0))} vs período anterior
                    </div>
                  </div>
                </div>
              </div>

              <div className="advanced-metric-card">
                <div className="metric-icon"><FiShoppingCart /></div>
                <div className="advanced-metric-card-content">
                  <div className="advanced-metric-card-info">
                    <h3>Adicionados ao carrinho</h3>
                    <p>Carrinhos iniciados (sessões únicas)</p>
                  </div>
                  <div className="advanced-metric-card-values">
                    <div className="metric-value-large">
                      {formatNumber(analytics.sales_funnel.cart_adds)}
                    </div>
                    <div className={`metric-change ${
                      (analytics.sales_funnel.cart_adds - ((analytics.period_comparison?.previous_period as any)?.sales_funnel?.cart_adds || 0)) >= 0 ? 'positive' : 'negative'
                    }`}>
                      {(analytics.sales_funnel.cart_adds - ((analytics.period_comparison?.previous_period as any)?.sales_funnel?.cart_adds || 0)) >= 0 ? '+' : ''}
                      {formatNumber(analytics.sales_funnel.cart_adds - ((analytics.period_comparison?.previous_period as any)?.sales_funnel?.cart_adds || 0))} vs período anterior
                    </div>
                  </div>
                </div>
              </div>

              <div className="advanced-metric-card">
                <div className="metric-icon"><FiClock /></div>
                <div className="advanced-metric-card-content">
                  <div className="advanced-metric-card-info">
                    <h3>Revisões de pedidos</h3>
                    <p>Clientes que começaram a finalizar</p>
                  </div>
                  <div className="advanced-metric-card-values">
                    <div className="metric-value-large">
                      {formatNumber(analytics.sales_funnel.order_reviews)}
                    </div>
                    <div className={`metric-change ${
                      (analytics.sales_funnel.order_reviews - ((analytics.period_comparison?.previous_period as any)?.sales_funnel?.order_reviews || 0)) >= 0 ? 'positive' : 'negative'
                    }`}>
                      {(analytics.sales_funnel.order_reviews - ((analytics.period_comparison?.previous_period as any)?.sales_funnel?.order_reviews || 0)) >= 0 ? '+' : ''}
                      {formatNumber(analytics.sales_funnel.order_reviews - ((analytics.period_comparison?.previous_period as any)?.sales_funnel?.order_reviews || 0))} vs período anterior
                    </div>
                  </div>
                </div>
              </div>

              <div className="advanced-metric-card">
                <div className="metric-icon"><FiCheckCircle /></div>
                <div className="advanced-metric-card-content">
                  <div className="advanced-metric-card-info">
                    <h3>Vendas concluídas</h3>
                    <p>Pedidos finalizados com sucesso</p>
                  </div>
                  <div className="advanced-metric-card-values">
                    <div className="metric-value-large">
                      {formatNumber(analytics.sales_funnel.sales_completed)}
                    </div>
                    <div className={`metric-change ${
                      (analytics.sales_funnel.sales_completed - (analytics.period_comparison.previous_period.sales_count || 0)) >= 0 ? 'positive' : 'negative'
                    }`}>
                      {(analytics.sales_funnel.sales_completed - (analytics.period_comparison.previous_period.sales_count || 0)) >= 0 ? '+' : ''}
                      {formatNumber(analytics.sales_funnel.sales_completed - (analytics.period_comparison.previous_period.sales_count || 0))} vs período anterior
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 5. Segmentação de Clientes - Análise por recência */}
        <div className="analytics-section">
          <div className="segmentation-section">
            <div className="section-header">
              <div>
                <h2>Segmentação de Clientes</h2>
                <span>Análise por recência de compra</span>
              </div>
              <p className="section-note">
                Dados calculados desde a abertura da loja ({formatStoreDate(analytics.store_created_at)})
              </p>
            </div>

            <div className="segmentation-grid">
              <div className="segmentation-card">
                <div className="segmentation-card-header">
                  <h3>Ativos</h3>
                  <span className="segmentation-days">{analytics.customer_segmentation.ativo.days_range}</span>
                </div>
                <p className="segmentation-justification">{analytics.customer_segmentation.ativo.justification}</p>
                <div className="segmentation-stats">
                  <div className="segmentation-count">
                    <span className="segmentation-number">{formatNumber(analytics.customer_segmentation.ativo.count)}</span>
                    <span className="segmentation-label">{analytics.customer_segmentation.ativo.count === 1 ? 'cliente' : 'clientes'}</span>
                  </div>
                  <div className="segmentation-percentage">
                    {formatPercentage(analytics.customer_segmentation.ativo.percentage)}
                  </div>
                </div>
              </div>

              <div className="segmentation-card">
                <div className="segmentation-card-header">
                  <h3>Esfriando</h3>
                  <span className="segmentation-days">{analytics.customer_segmentation.precisa_atencao.days_range}</span>
                </div>
                <p className="segmentation-justification">{analytics.customer_segmentation.precisa_atencao.justification}</p>
                <div className="segmentation-stats">
                  <div className="segmentation-count">
                    <span className="segmentation-number">{formatNumber(analytics.customer_segmentation.precisa_atencao.count)}</span>
                    <span className="segmentation-label">{analytics.customer_segmentation.precisa_atencao.count === 1 ? 'cliente' : 'clientes'}</span>
                  </div>
                  <div className="segmentation-percentage">
                    {formatPercentage(analytics.customer_segmentation.precisa_atencao.percentage)}
                  </div>
                </div>
              </div>

              <div className="segmentation-card">
                <div className="segmentation-card-header">
                  <h3>Em Risco</h3>
                  <span className="segmentation-days">{analytics.customer_segmentation.em_risco.days_range}</span>
                </div>
                <p className="segmentation-justification">{analytics.customer_segmentation.em_risco.justification}</p>
                <div className="segmentation-stats">
                  <div className="segmentation-count">
                    <span className="segmentation-number">{formatNumber(analytics.customer_segmentation.em_risco.count)}</span>
                    <span className="segmentation-label">{analytics.customer_segmentation.em_risco.count === 1 ? 'cliente' : 'clientes'}</span>
                  </div>
                  <div className="segmentation-percentage">
                    {formatPercentage(analytics.customer_segmentation.em_risco.percentage)}
                  </div>
                </div>
              </div>

              <div className="segmentation-card">
                <div className="segmentation-card-header">
                  <h3>Dormentes</h3>
                  <span className="segmentation-days">{analytics.customer_segmentation.dormente.days_range}</span>
                </div>
                <p className="segmentation-justification">{analytics.customer_segmentation.dormente.justification}</p>
                <div className="segmentation-stats">
                  <div className="segmentation-count">
                    <span className="segmentation-number">{formatNumber(analytics.customer_segmentation.dormente.count)}</span>
                    <span className="segmentation-label">{analytics.customer_segmentation.dormente.count === 1 ? 'cliente' : 'clientes'}</span>
                  </div>
                  <div className="segmentation-percentage">
                    {formatPercentage(analytics.customer_segmentation.dormente.percentage)}
                  </div>
                </div>
              </div>

              <div className="segmentation-card">
                <div className="segmentation-card-header">
                  <h3>Inativos</h3>
                  <span className="segmentation-days">{analytics.customer_segmentation.inativo.days_range}</span>
                </div>
                <p className="segmentation-justification">{analytics.customer_segmentation.inativo.justification}</p>
                <div className="segmentation-stats">
                  <div className="segmentation-count">
                    <span className="segmentation-number">{formatNumber(analytics.customer_segmentation.inativo.count)}</span>
                    <span className="segmentation-label">{analytics.customer_segmentation.inativo.count === 1 ? 'cliente' : 'clientes'}</span>
                  </div>
                  <div className="segmentation-percentage">
                    {formatPercentage(analytics.customer_segmentation.inativo.percentage)}
                  </div>
                </div>
              </div>

              {/* Gráfico de Pizza - Distribuição dos Segmentos */}
              <div className="segmentation-card segmentation-chart-card">
                <div className="segmentation-chart-header">
                  <h3>Saúde da base de clientes</h3>
                </div>
                <div className="segmentation-chart-content">
                  <div className="segmentation-chart-container">
                    <SegmentationPieChart 
                      data={[
                        { label: 'Ativos', value: analytics.customer_segmentation.ativo.percentage, color: '#10b981' },
                        { label: 'Esfriando', value: analytics.customer_segmentation.precisa_atencao.percentage, color: '#f59e0b' },
                        { label: 'Em Risco', value: analytics.customer_segmentation.em_risco.percentage, color: '#f97316' },
                        { label: 'Dormentes', value: analytics.customer_segmentation.dormente.percentage, color: '#ef4444' },
                        { label: 'Inativos', value: analytics.customer_segmentation.inativo.percentage, color: '#991b1b' }
                      ]}
                    />
                  </div>
                  <div className="segmentation-chart-legend">
                    <div className="chart-legend-item">
                      <span className="legend-color" style={{ backgroundColor: '#10b981' }}></span>
                      <span className="legend-label">Ativos</span>
                    </div>
                    <div className="chart-legend-item">
                      <span className="legend-color" style={{ backgroundColor: '#f59e0b' }}></span>
                      <span className="legend-label">Esfriando</span>
                    </div>
                    <div className="chart-legend-item">
                      <span className="legend-color" style={{ backgroundColor: '#f97316' }}></span>
                      <span className="legend-label">Em Risco</span>
                    </div>
                    <div className="chart-legend-item">
                      <span className="legend-color" style={{ backgroundColor: '#ef4444' }}></span>
                      <span className="legend-label">Dormentes</span>
                    </div>
                    <div className="chart-legend-item">
                      <span className="legend-color" style={{ backgroundColor: '#991b1b' }}></span>
                      <span className="legend-label">Inativos</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* NOVA SEÇÃO: Insights - Recomendações Estratégicas */}
        {analytics && (
          <InsightsSection 
            analytics={analytics} 
            period={selectedPeriod}
          />
        )}

        {/* 6. Análise por Categoria - Performance por categoria */}
        <div className="analytics-section">
          <div className="category-section">
            <div className="section-header">
              <div>
                <h2>Análise por Categoria</h2>
                <span>Performance</span>
              </div>
            </div>

            <div className="category-tabs">
              <button 
                className={`category-tab ${categoryView === 'revenue' ? 'active' : ''}`}
                onClick={() => setCategoryView('revenue')}
              >
                Receita
              </button>
              <button 
                className={`category-tab ${categoryView === 'sales' ? 'active' : ''}`}
                onClick={() => setCategoryView('sales')}
              >
                Vendas
              </button>
              <button 
                className={`category-tab ${categoryView === 'ticket' ? 'active' : ''}`}
                onClick={() => setCategoryView('ticket')}
              >
                Ticket
              </button>
              <button 
                className={`category-tab ${categoryView === 'views' ? 'active' : ''}`}
                onClick={() => setCategoryView('views')}
              >
                Visualizações
              </button>
              <button 
                className={`category-tab ${categoryView === 'cart' ? 'active' : ''}`}
                onClick={() => setCategoryView('cart')}
              >
                Adições ao Carrinho
              </button>
            </div>

            <div className="category-list">
              {(() => {
                // Ordenar categorias baseado no filtro selecionado
                const sortedCategories = [...analytics.category_performance].sort((a, b) => {
                  if (categoryView === 'revenue') {
                    return b.revenue - a.revenue;
                  } else if (categoryView === 'sales') {
                    return b.sales_count - a.sales_count;
                  } else if (categoryView === 'ticket') {
                    return b.avg_ticket - a.avg_ticket;
                  } else if (categoryView === 'views') {
                    return b.views - a.views;
                  } else if (categoryView === 'cart') {
                    return b.cart_adds - a.cart_adds;
                  }
                  return 0;
                });

                // Calcular totais para porcentagem
                let totalValue = 0;
                if (categoryView === 'revenue') {
                  totalValue = sortedCategories.reduce((sum, c) => sum + c.revenue, 0);
                } else if (categoryView === 'sales') {
                  totalValue = sortedCategories.reduce((sum, c) => sum + c.sales_count, 0);
                } else if (categoryView === 'ticket') {
                  totalValue = sortedCategories.reduce((sum, c) => sum + c.avg_ticket, 0);
                } else if (categoryView === 'views') {
                  totalValue = sortedCategories.reduce((sum, c) => sum + c.views, 0);
                } else if (categoryView === 'cart') {
                  totalValue = sortedCategories.reduce((sum, c) => sum + c.cart_adds, 0);
                }

                return sortedCategories.map((category, index) => {
                  let categoryValue = 0;
                  let displayValue = '';
                  
                  if (categoryView === 'revenue') {
                    categoryValue = category.revenue;
                    displayValue = formatCurrency(category.revenue);
                  } else if (categoryView === 'sales') {
                    categoryValue = category.sales_count;
                    displayValue = formatNumber(category.sales_count);
                  } else if (categoryView === 'ticket') {
                    categoryValue = category.avg_ticket;
                    displayValue = formatCurrency(category.avg_ticket);
                  } else if (categoryView === 'views') {
                    categoryValue = category.views;
                    displayValue = formatNumber(category.views);
                  } else if (categoryView === 'cart') {
                    categoryValue = category.cart_adds;
                    displayValue = formatNumber(category.cart_adds);
                  }
                  
                  const percentage = totalValue > 0 ? (categoryValue / totalValue) * 100 : 0;
                
                const categoryIconPath = getCategoryIcon(category.category);
                
                return (
                  <div key={index} className="category-item">
                    <div className="category-info">
                      <div className="category-icon-wrapper">
                        <img 
                          src={categoryIconPath} 
                          alt={category.category}
                          className="category-icon-img"
                          onError={(e) => {
                            // Fallback caso o ícone não seja encontrado
                            const target = e.target as HTMLImageElement;
                            target.style.display = 'none';
                          }}
                        />
                      </div>
                      <div className="category-details">
                        <h3>{category.category}</h3>
                        <div className="category-progress">
                          <div className="progress-bar">
                            <div className="progress-fill" style={{ width: `${percentage}%` }}></div>
                          </div>
                          <span>{formatPercentage(percentage)} do total</span>
                        </div>
                      </div>
                    </div>
                    <div className="category-value">
                      <div className="value-amount">{displayValue}</div>
                      <span>{formatPercentage(percentage)} do total</span>
                    </div>
                  </div>
                );
              });
              })()}
            </div>
          </div>
        </div>

        {/* 7. Produtos Mais Vendidos - O que está vendendo bem */}
        <div className="analytics-section">
          <div className="products-section">
            <div className="section-header">
              <h2>Produtos Mais Vendidos</h2>
            </div>

            {/* Barra de Filtros */}
            <div className="products-filters">
              {/* Tabs de Ordenação */}
              <div className="products-filter-tabs">
                <button
                  className={`products-filter-tab ${productsSortOrder === 'most' ? 'active' : ''}`}
                  onClick={() => setProductsSortOrder('most')}
                >
                  Mais vendidos
                </button>
                <button
                  className={`products-filter-tab ${productsSortOrder === 'least' ? 'active' : ''}`}
                  onClick={() => setProductsSortOrder('least')}
                >
                  Menos vendidos
                </button>
              </div>

              {/* Filtro de Categoria */}
              <select
                className="products-category-filter"
                value={productsSelectedCategory}
                onChange={(e) => setProductsSelectedCategory(e.target.value)}
              >
                <option value="all">Todos produtos</option>
                {analytics.product_categories?.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>

              {/* Campo de Busca */}
              <div className="products-search-input">
                <FiSearch />
                <input
                  type="text"
                  placeholder="Buscar produtos"
                  value={productsSearchQuery}
                  onChange={(e) => setProductsSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {/* Lista de Produtos */}
            <div className="products-table">
              {/* Cabeçalho da tabela */}
              <div className="products-table-header">
                <div className="product-header-rank">Item</div>
                <div className="product-header-name"></div>
                <div className="product-header-sales">Vendas</div>
                <div className="product-header-revenue">Total vendas</div>
              </div>

              {paginatedProducts.length > 0 ? (
                paginatedProducts.map((product, index) => {
                  const rank = (productsCurrentPage - 1) * productsItemsPerPage + index + 1;
                  return (
                    <ProductImageRow
                      key={product.product_id}
                      product={product}
                      rank={rank}
                    />
                  );
                })
              ) : (
                <div className="products-empty">
                  <p>Nenhum produto encontrado</p>
                </div>
              )}
            </div>

            {/* Paginação */}
            {filteredProducts.length > 0 && (
              <div className="products-pagination">
                <span className="products-pagination-info">
                  Exibindo {paginatedProducts.length} de {filteredProducts.length}
                </span>
                
                <div className="products-pagination-controls">
                  <button
                    className="products-pagination-btn"
                    disabled={productsCurrentPage === 1}
                    onClick={() => setProductsCurrentPage(p => p - 1)}
                  >
                    ← Anterior
                  </button>
                  
                  {/* Números de página */}
                  {generatePageNumbers(productsTotalPages, productsCurrentPage).map((page, idx) => (
                    <button
                      key={idx}
                      className={`products-pagination-btn ${page === productsCurrentPage ? 'active' : ''}`}
                      onClick={() => typeof page === 'number' && setProductsCurrentPage(page)}
                      disabled={page === '...'}
                    >
                      {page}
                    </button>
                  ))}
                  
                  <button
                    className="products-pagination-btn"
                    disabled={productsCurrentPage === productsTotalPages}
                    onClick={() => setProductsCurrentPage(p => p + 1)}
                  >
                    Próximo →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 8. Horários de Pico - Dados operacionais */}
        <div className="analytics-section">
          <div className="peak-hours-section">
            <div className="section-header">
              <div>
                <h2>Horários de Pico</h2>
                <span>Análise Temporal</span>
              </div>
            </div>

            <div className="peak-tabs">
              <button 
                className={`peak-tab ${peakHoursView === 'views' ? 'active' : ''}`}
                onClick={() => setPeakHoursView('views')}
              >
                Visualizações
              </button>
              <button 
                className={`peak-tab ${peakHoursView === 'sales' ? 'active' : ''}`}
                onClick={() => setPeakHoursView('sales')}
              >
                Vendas
              </button>
              <button 
                className={`peak-tab ${peakHoursView === 'conversion' ? 'active' : ''}`}
                onClick={() => setPeakHoursView('conversion')}
              >
                Conversão
              </button>
            </div>

            <div className="peak-hours-chart">
              {analytics.peak_hours.length === 0 || 
               (peakHoursView === 'views' && analytics.peak_hours.every(h => h.views === 0)) ||
               (peakHoursView === 'sales' && analytics.peak_hours.every(h => h.sales === 0)) ||
               (peakHoursView === 'conversion' && analytics.peak_hours.every(h => h.conversion_rate === 0)) ? (
                <div className="no-data-message">
                  <p>Não há dados suficientes para exibir {peakHoursView === 'views' ? 'visualizações' : peakHoursView === 'sales' ? 'vendas' : 'conversão'} por horário.</p>
                  <p className="no-data-hint">Os dados serão exibidos conforme mais eventos forem registrados.</p>
                </div>
              ) : (
                <div className="chart-bars">
                  {analytics.peak_hours
                    .sort((a, b) => a.hour - b.hour)
                    .slice(0, 24)
                    .map((hour) => {
                      let value = 0;
                      let maxValue = 1;
                      
                      if (peakHoursView === 'views') {
                        value = hour.views;
                        maxValue = Math.max(...analytics.peak_hours.map(h => h.views), 1);
                      } else if (peakHoursView === 'sales') {
                        value = hour.sales;
                        maxValue = Math.max(...analytics.peak_hours.map(h => h.sales), 1);
                      } else if (peakHoursView === 'conversion') {
                        value = hour.conversion_rate;
                        maxValue = Math.max(...analytics.peak_hours.map(h => h.conversion_rate), 1);
                      }
                      
                      // Calcular altura proporcional: usar toda a altura disponível (280px - padding)
                      const availableHeight = 280 - 48; // altura total - padding top e bottom
                      const heightPercentage = maxValue > 0 ? (value / maxValue) * 100 : 0;
                      // Para valores > 0, garantir altura mínima de 2px para visibilidade
                      const barHeightPx = value > 0 
                        ? Math.max((availableHeight * heightPercentage) / 100, 2) 
                        : 0;
                      
                      return (
                        <div key={hour.hour} className="chart-bar-container">
                          <div 
                            className="chart-bar" 
                            style={{ 
                              height: `${barHeightPx}px`
                            }}
                          >
                            {value > 0 && (
                              <span className="bar-value">
                                {peakHoursView === 'conversion' ? formatPercentage(value) : formatNumber(value)}
                              </span>
                            )}
                          </div>
                          <span className="bar-label">{String(hour.hour).padStart(2, '0')}:00</span>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            <div className="peak-hours-lists">
              <div className="peak-list">
                <h3>Horários de Pico</h3>
                <ul>
                  {analytics.peak_hours
                    .sort((a, b) => {
                      if (peakHoursView === 'views') return b.views - a.views;
                      if (peakHoursView === 'sales') return b.sales - a.sales;
                      return b.conversion_rate - a.conversion_rate;
                    })
                    .slice(0, 3)
                    .map((hour, index) => {
                      let value = '';
                      let label = '';
                      
                      if (peakHoursView === 'views') {
                        value = formatNumber(hour.views);
                        label = 'Visualizações';
                      } else if (peakHoursView === 'sales') {
                        value = formatNumber(hour.sales);
                        label = 'Vendas';
                      } else {
                        value = formatPercentage(hour.conversion_rate);
                        label = 'Convertido';
                      }
                      
                      return (
                        <li key={index}>
                          {String(hour.hour).padStart(2, '0')}:00h - {value} {label}
                        </li>
                      );
                    })}
                </ul>
              </div>
              <div className="low-list">
                <h3>Horários de Baixa</h3>
                <ul>
                  {analytics.peak_hours
                    .sort((a, b) => {
                      if (peakHoursView === 'views') return a.views - b.views;
                      if (peakHoursView === 'sales') return a.sales - b.sales;
                      return a.conversion_rate - b.conversion_rate;
                    })
                    .slice(0, 3)
                    .map((hour, index) => {
                      let value = '';
                      let label = '';
                      
                      if (peakHoursView === 'views') {
                        value = formatNumber(hour.views);
                        label = 'Visualizações';
                      } else if (peakHoursView === 'sales') {
                        value = formatNumber(hour.sales);
                        label = 'Vendas';
                      } else {
                        value = formatPercentage(hour.conversion_rate);
                        label = 'Convertido';
                      }
                      
                      return (
                        <li key={index}>
                          {String(hour.hour).padStart(2, '0')}:00h - {value} {label}
                        </li>
                      );
                    })}
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* 9. Exportar Dados - Ação final */}
        <div className="analytics-section">
          <div className="export-section">
            <div className="section-header">
              <h2>Exportar Dados</h2>
            </div>

            <div className="export-card">
              <div className="export-icon"><FiDownload /></div>
              <div className="export-content">
                <h3>Baixe seus dados em diferentes formatos</h3>
                <div className="export-buttons">
                  <button 
                    className="export-btn csv" 
                    onClick={() => {
                      if (analytics) {
                        try {
                          exportToCSV(analytics, periodLabels[selectedPeriod]);
                        } catch (error) {
                          console.error('Erro ao exportar CSV:', error);
                          alert('Erro ao exportar dados para CSV. Por favor, tente novamente.');
                        }
                      }
                    }}
                  >
                    CSV
                  </button>
                  <button
                    className="export-btn excel"
                    onClick={() => {
                      if (analytics) {
                        try {
                          exportToExcel(analytics, periodLabels[selectedPeriod]);
                        } catch (error) {
                          console.error('Erro ao exportar CSV para Excel:', error);
                          alert('Erro ao exportar dados. Por favor, tente novamente.');
                        }
                      }
                    }}
                  >
                    CSV (Excel)
                  </button>
                  <button 
                    className="export-btn pdf" 
                    onClick={() => {
                      if (analytics) {
                        try {
                          exportToPDF(analytics, selectedPeriod);
                        } catch (error) {
                          console.error('Erro ao exportar PDF:', error);
                          alert('Erro ao exportar dados para PDF. Por favor, tente novamente.');
                        }
                      }
                    }}
                  >
                    PDF
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};

