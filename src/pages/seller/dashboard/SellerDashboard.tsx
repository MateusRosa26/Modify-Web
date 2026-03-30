import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSellerAnalyticsAdapter } from '@hooks/analytics/use-seller-analytics-adapter';
import { type SellerOrder } from '@hooks/seller/use-seller-orders';
import { OrderCard } from '@components/orders/OrderCard';
import { formatCurrency, formatPercentage, formatNumber, stripHtml } from '@utils/formatters';
import {
  FiPackage,
  FiShoppingCart,
  FiShoppingBag,
  FiClock,
  FiTrendingUp,
  FiTrendingDown,
  FiEye,
  FiPlus,
  FiTag,
  FiStar,
  FiHome,
  FiBox,
  FiHeart,
  FiDollarSign,
} from 'react-icons/fi';
import { RiShirtLine } from 'react-icons/ri';
import s from './SellerDashboard.module.css';

const statusLabels: Record<string, string> = {
  PENDING_PAYMENT: 'Aguardando Pagamento',
  PAYMENT_CONFIRMED: 'Pagamento Confirmado',
  READY_TO_SHIP: 'Pronto para envio',
  IN_PRODUCTION: 'Em produção',
  LABEL_GENERATED: 'Etiqueta Gerada',
  LABEL_EXPIRED: 'Etiqueta Expirada',
  SHIPPED: 'Postado',
  DELIVERED: 'Concluído',
  COMPLETED: 'Concluído',
  CANCELLED: 'Cancelado',
  REFUNDED: 'Reembolsado',
  DISPUTED: 'Em Disputa',
};

type StatsPeriod = '7d' | '30d' | '60d';

export const SellerDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<StatsPeriod>('30d');

  const {
    stats,
    periodComparison,
    recentOrders,
    top5Products,
    isLoading,
    error,
  } = useSellerAnalyticsAdapter(period);

  const getTrendIcon = (value: number) =>
    value >= 0 ? <FiTrendingUp className={s['stat-trend-icon']} /> : <FiTrendingDown className={s['stat-trend-icon']} />;

  if (isLoading) {
    return (
      <div className={s['dashboard-loading']}>
        <div className="loading-spinner"></div>
        <h2>Carregando dashboard...</h2>
        {error && <p className="error-message">Erro: {error.message}</p>}
      </div>
    );
  }

  if (error) {
    return (
      <div className={s['dashboard-error']}>
        <h2>Erro ao carregar dashboard</h2>
        <p>{error.message}</p>
      </div>
    );
  }

  return (
    <div className={s['seller-dashboard']}>
      {/* Dashboard Header */}
      <div className={s['dashboard-header-simple']}>
        <div className={s['dashboard-header-left']}>
          <div className={s['dashboard-title-wrapper']}>
            <h1>Início</h1>
          </div>
        </div>
        <div className={s['dashboard-header-actions']}>
          <div className={s['period-selector']}>
            <span className={s['period-label']}>Período:</span>
            <button
              type="button"
              className={`${s['period-btn']} ${period === '7d' ? s['active'] : ''}`}
              onClick={() => setPeriod('7d')}
            >
              7 dias
            </button>
            <button
              type="button"
              className={`${s['period-btn']} ${period === '30d' ? s['active'] : ''}`}
              onClick={() => setPeriod('30d')}
            >
              30 dias
            </button>
            <button
              type="button"
              className={`${s['period-btn']} ${period === '60d' ? s['active'] : ''}`}
              onClick={() => setPeriod('60d')}
            >
              60 dias
            </button>
          </div>
          <button
            type="button"
            className={s['btn-new-product']}
            onClick={() => navigate('/seller/products/new')}
          >
            <FiPlus size={20} />
            Novo Produto
          </button>
        </div>
      </div>

      {/* Estatísticas: comparativo período anterior → atual (equivalente à página de insights) */}
      <div className={s['stats-section']}>
        <div className={s['stats-section-inner']}>
          <p className={s['stats-section-period-label']}>Período anterior → Período atual</p>
          <div className={`${s['stats-grid']} ${s['stats-grid-two-rows']}`}>
          {/* Card 1: Receita total */}
          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <FiDollarSign className={s['stat-icon-react']} />
            </div>
            <div className={s['stat-content']}>
              <h3>Receita total</h3>
              <div className={s['evolution-value']}>{formatCurrency(stats?.totalSales)}</div>
              <div className={`${s['evolution-trend']} ${periodComparison ? (periodComparison.growthPct.salesRevenue >= 0 ? s['positive'] : s['negative']) : s['neutral']}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.salesRevenue)}
                <span>{periodComparison ? formatPercentage(Math.abs(periodComparison.growthPct.salesRevenue)) : '0,00%'}</span>
              </div>
              <div className={s['evolution-transition']}>
                <span className={s['evolution-previous']}>{formatCurrency(periodComparison?.previous.salesRevenue ?? 0)}</span>
                <span className={s['evolution-arrow']}>→</span>
                <span className={s['evolution-current']}>{formatCurrency(periodComparison?.current.salesRevenue ?? 0)}</span>
              </div>
            </div>
          </div>
          {/* Card 2: Vendas */}
          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <FiShoppingBag className={s['stat-icon-react']} />
            </div>
            <div className={s['stat-content']}>
              <h3>Vendas</h3>
              <div className={s['evolution-value']}>{formatNumber(stats?.totalOrders ?? 0)}</div>
              <div className={`${s['evolution-trend']} ${periodComparison ? (periodComparison.growthPct.salesCount >= 0 ? s['positive'] : s['negative']) : s['neutral']}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.salesCount)}
                <span>{periodComparison ? formatPercentage(Math.abs(periodComparison.growthPct.salesCount)) : '0,00%'}</span>
              </div>
              <div className={s['evolution-transition']}>
                <span className={s['evolution-previous']}>{periodComparison?.previous.salesCount ?? 0}</span>
                <span className={s['evolution-arrow']}>→</span>
                <span className={s['evolution-current']}>{periodComparison?.current.salesCount ?? 0}</span>
              </div>
            </div>
          </div>
          {/* Card 3: Taxa de Conversão */}
          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <FiTrendingUp className={s['stat-icon-react']} />
            </div>
            <div className={s['stat-content']}>
              <h3>Taxa de Conversão</h3>
              <div className={s['evolution-value']}>{formatPercentage(stats?.conversion)}</div>
              <div className={`${s['evolution-trend']} ${periodComparison ? (periodComparison.growthPct.conversion >= 0 ? s['positive'] : s['negative']) : s['neutral']}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.conversion)}
                <span>{periodComparison ? formatPercentage(Math.abs(periodComparison.growthPct.conversion)) : '0,00%'}</span>
              </div>
              <div className={s['evolution-transition']}>
                <span className={s['evolution-previous']}>{formatPercentage(periodComparison?.previous.conversion ?? 0)}</span>
                <span className={s['evolution-arrow']}>→</span>
                <span className={s['evolution-current']}>{formatPercentage(periodComparison?.current.conversion ?? 0)}</span>
              </div>
            </div>
          </div>
          {/* Card 4: Ticket Médio */}
          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <FiTag className={s['stat-icon-react']} />
            </div>
            <div className={s['stat-content']}>
              <h3>Ticket Médio</h3>
              <div className={s['evolution-value']}>{formatCurrency(stats?.averageTicket)}</div>
              <div className={`${s['evolution-trend']} ${periodComparison ? (periodComparison.growthPct.avgTicket >= 0 ? s['positive'] : s['negative']) : s['neutral']}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.avgTicket)}
                <span>{periodComparison ? formatPercentage(Math.abs(periodComparison.growthPct.avgTicket)) : '0,00%'}</span>
              </div>
              <div className={s['evolution-transition']}>
                <span className={s['evolution-previous']}>{formatCurrency(periodComparison?.previous.avgTicket ?? 0)}</span>
                <span className={s['evolution-arrow']}>→</span>
                <span className={s['evolution-current']}>{formatCurrency(periodComparison?.current.avgTicket ?? 0)}</span>
              </div>
            </div>
          </div>
          {/* Card 5: Avaliação */}
          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <FiStar className={s['stat-icon-react']} />
            </div>
            <div className={s['stat-content']}>
              <h3>Avaliação</h3>
              <div className={s['evolution-value']}>{stats?.rating != null ? stats.rating.toFixed(1) : '—'}</div>
              <div className={`${s['evolution-trend']} ${periodComparison ? (periodComparison.growthPct.rating >= 0 ? s['positive'] : s['negative']) : s['neutral']}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.rating)}
                <span>{periodComparison ? (periodComparison.growthPct.rating >= 0 ? '+' : '') + periodComparison.growthPct.rating.toFixed(1) : '0,0'}</span>
              </div>
              <div className={s['evolution-transition']}>
                <span className={s['evolution-previous']}>{(periodComparison?.previous.rating ?? 0).toFixed(1)}</span>
                <span className={s['evolution-arrow']}>→</span>
                <span className={s['evolution-current']}>{(periodComparison?.current.rating ?? 0).toFixed(1)}</span>
              </div>
            </div>
          </div>
          {/* Card 6: Favoritos */}
          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <FiHeart className={s['stat-icon-react']} />
            </div>
            <div className={s['stat-content']}>
              <h3>Favoritos</h3>
              <div className={s['evolution-value']}>{formatNumber(stats?.totalFavorites ?? 0)}</div>
              <div className={`${s['evolution-trend']} ${periodComparison ? (periodComparison.growthPct.favorites >= 0 ? s['positive'] : s['negative']) : s['neutral']}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.favorites)}
                <span>{periodComparison ? formatPercentage(Math.abs(periodComparison.growthPct.favorites)) : '0,00%'}</span>
              </div>
              <div className={s['evolution-transition']}>
                <span className={s['evolution-previous']}>{formatNumber(periodComparison?.previous.favorites ?? 0)}</span>
                <span className={s['evolution-arrow']}>→</span>
                <span className={s['evolution-current']}>{formatNumber(periodComparison?.current.favorites ?? 0)}</span>
              </div>
            </div>
          </div>
          {/* Card 7: Visitas à Loja */}
          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <FiHome className={s['stat-icon-react']} />
            </div>
            <div className={s['stat-content']}>
              <h3>Visitas à Loja</h3>
              <div className={s['evolution-value']}>{formatNumber(stats?.storeViews ?? 0)}</div>
              <div className={`${s['evolution-trend']} ${periodComparison ? (periodComparison.growthPct.storeViews >= 0 ? s['positive'] : s['negative']) : s['neutral']}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.storeViews)}
                <span>{periodComparison ? formatPercentage(Math.abs(periodComparison.growthPct.storeViews)) : '0,00%'}</span>
              </div>
              <div className={s['evolution-transition']}>
                <span className={s['evolution-previous']}>{formatNumber(periodComparison?.previous.storeViews ?? 0)}</span>
                <span className={s['evolution-arrow']}>→</span>
                <span className={s['evolution-current']}>{formatNumber(periodComparison?.current.storeViews ?? 0)}</span>
              </div>
            </div>
          </div>
          {/* Card 8: Visitas a produtos */}
          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <FiEye className={s['stat-icon-react']} />
            </div>
            <div className={s['stat-content']}>
              <h3>Visitas a produtos</h3>
              <div className={s['evolution-value']}>{formatNumber(stats?.productViews ?? 0)}</div>
              <div className={`${s['evolution-trend']} ${periodComparison ? (periodComparison.growthPct.productViews >= 0 ? s['positive'] : s['negative']) : s['neutral']}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.productViews)}
                <span>{periodComparison ? formatPercentage(Math.abs(periodComparison.growthPct.productViews)) : '0,00%'}</span>
              </div>
              <div className={s['evolution-transition']}>
                <span className={s['evolution-previous']}>{formatNumber(periodComparison?.previous.productViews ?? 0)}</span>
                <span className={s['evolution-arrow']}>→</span>
                <span className={s['evolution-current']}>{formatNumber(periodComparison?.current.productViews ?? 0)}</span>
              </div>
            </div>
          </div>
          {/* Card 9: Itens no Carrinho */}
          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <FiShoppingCart className={s['stat-icon-react']} />
            </div>
            <div className={s['stat-content']}>
              <h3>Itens no Carrinho</h3>
              <div className={s['evolution-value']}>{formatNumber(stats?.cartAdds ?? 0)}</div>
              <div className={`${s['evolution-trend']} ${periodComparison ? (periodComparison.growthPct.cartAdds >= 0 ? s['positive'] : s['negative']) : s['neutral']}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.cartAdds)}
                <span>{periodComparison ? formatPercentage(Math.abs(periodComparison.growthPct.cartAdds)) : '0,00%'}</span>
              </div>
              <div className={s['evolution-transition']}>
                <span className={s['evolution-previous']}>{formatNumber(periodComparison?.previous.cartAdds ?? 0)}</span>
                <span className={s['evolution-arrow']}>→</span>
                <span className={s['evolution-current']}>{formatNumber(periodComparison?.current.cartAdds ?? 0)}</span>
              </div>
            </div>
          </div>
          {/* Card 10: Produtos Ativos */}
          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <RiShirtLine className={s['stat-icon-react']} />
            </div>
            <div className={s['stat-content']}>
              <h3>Produtos Ativos</h3>
              <p className={s['stat-value']}>{formatNumber(stats?.activeProducts ?? 0)}</p>
            </div>
          </div>
          {/* Card 11: Estoque Total */}
          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <FiBox className={s['stat-icon-react']} />
            </div>
            <div className={s['stat-content']}>
              <h3>Estoque Total</h3>
              <p className={s['stat-value']}>{formatNumber(stats?.totalStock ?? 0)}</p>
            </div>
          </div>
          {/* Card 12: Aguardando Envio */}
          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <FiClock className={s['stat-icon-react']} />
            </div>
            <div className={s['stat-content']}>
              <h3>Aguardando Envio</h3>
              <p className={s['stat-value']}>{formatNumber(stats?.pendingOrders ?? 0)}</p>
            </div>
          </div>
        </div>
        </div>
      </div>

      {/* Atalho: Pedidos para enviar */}
      {stats?.pendingOrders != null && stats.pendingOrders > 0 && (
        <div className={s['dashboard-actions']}>
          <button
            type="button"
            className={s['btn-actions-link']}
            onClick={() => navigate('/seller/orders?status=READY_TO_SHIP')}
          >
            {stats.pendingOrders} pedido(s) aguardando envio →
          </button>
        </div>
      )}

      {/* Content Grid */}
      <div className={s['dashboard-content']}>
        {/* Recent Orders */}
        <div className={s['content-card']}>
          <div className={s['card-header']}>
            <h3>Pedidos Recentes</h3>
            <button
              type="button"
              className="btn-link"
              onClick={() => navigate('/seller/orders')}
            >
              Ver todos
            </button>
          </div>
          <div className={s['card-content']}>
            {recentOrders && recentOrders.length > 0 ? (
              <div className={s['orders-list']}>
                {recentOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order as SellerOrder}
                    onViewDetails={(o) => navigate(`/seller/orders?orderId=${o.id}`)}
                    statusLabels={statusLabels}
                  />
                ))}
              </div>
            ) : (
              <div className={s['empty-state-block']}>
                <FiPackage className={s['empty-state-icon']} size={40} />
                <p className={s['empty-state-title']}>Ainda não há pedidos</p>
                <p className={s['empty-state-text']}>Os pedidos aparecerão aqui quando os clientes comprarem.</p>
                <button
                  type="button"
                  className={s['btn-empty-state']}
                  onClick={() => navigate('/seller/orders')}
                >
                  Ver pedidos
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Top 5 Produtos com insights (layout ProductCard) */}
        <div className={`${s['content-card']} ${s['dashboard-top5']}`}>
          <div className={s['card-header']}>
            <h3>Top 5 Produtos</h3>
            <button
              type="button"
              className="btn-link"
              onClick={() => navigate('/seller/products')}
            >
              Gerenciar
            </button>
          </div>
          <div className={s['card-content']}>
            {top5Products && top5Products.length > 0 ? (
              <div className={`${s['products-list']} ${s['dashboard-top5-list']}`}>
                {top5Products.map((product: any) => {
                  const images = product.images ?? [];
                  const mainImage = images.find((img: any) => img.is_primary) || images[0];
                  const hasDiscount = product.sale_price != null && product.sale_price > 0 && product.sale_price < (product.price ?? 0);
                  const displayPrice = hasDiscount ? product.sale_price : (product.price ?? 0);
                  const handleCardClick = () => navigate('/seller/products');
                  const handleKeyDown = (e: React.KeyboardEvent) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleCardClick();
                    }
                  };
                  const stockAlertClass = product.stockStatus === 'out_of_stock' ? s['product-card--out-of-stock'] : product.stockStatus === 'low_stock' ? s['product-card--low-stock'] : '';
                  return (
                    <div
                      key={product.id}
                      className={`${s['product-card']}${stockAlertClass ? ` ${stockAlertClass}` : ''}`}
                      role="button"
                      tabIndex={0}
                      onClick={handleCardClick}
                      onKeyDown={handleKeyDown}
                    >
                      <div className={s['product-image-wrapper']}>
                        <div className={s['product-image']}>
                          {mainImage?.image ? (
                            <img
                              src={mainImage.image}
                              alt={mainImage.alt_text || stripHtml(product.name)}
                            />
                          ) : (
                            <div className={s['no-image']}>
                              <FiBox size={32} style={{ opacity: 0.3 }} />
                            </div>
                          )}
                        </div>
                      </div>
                      <div className={s['product-info']}>
                        <h4 className={s['product-name']}>{stripHtml(product.name)}</h4>
                        <div className={s['product-stats']}>
                          <span className={s['views-count']}>
                            <FiEye size={14} />
                            {formatNumber(product._views ?? product.viewsThisMonth ?? 0)}
                          </span>
                          <span className={s['sales-count']}>
                            <FiShoppingBag size={14} />
                            {formatNumber(product._sales ?? product.salesThisMonth ?? 0)} vendas
                          </span>
                          <span className={s['product-price-inline']}>
                            {formatCurrency(displayPrice)}
                          </span>
                          <span className={s['favorites-count']}>
                            <FiHeart size={14} />
                            {product.totalFavorites ?? 0}
                          </span>
                          <span className={s['cart-additions-count']}>
                            <FiShoppingCart size={14} />
                            {product.cartAdditionsThisMonth ?? 0}
                          </span>
                          <span className={`${s['stock-status']} ${s[product.stockStatus || 'in_stock'] || ''}`}>
                            {product.stockStatus === 'out_of_stock' ? 'Sem estoque' :
                             product.stockStatus === 'low_stock' ? 'Estoque baixo' :
                             'Em estoque'}
                          </span>
                        </div>
                      </div>
                      <div className={s['product-price-badge-column']}>
                        <span className={s['revenue-count']}>
                          {formatCurrency(product._revenue ?? 0)} vendido
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className={s['empty-state-block']}>
                <FiShoppingBag className={s['empty-state-icon']} size={40} />
                <p className={s['empty-state-title']}>Nenhum produto cadastrado</p>
                <p className={s['empty-state-text']}>Cadastre produtos para ver o Top 5 com desempenho no período.</p>
                <button
                  type="button"
                  className={s['btn-empty-state']}
                  onClick={() => navigate('/seller/products/new')}
                >
                  Cadastrar primeiro produto
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
