import React, { useState, useCallback } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ROUTES } from '@constants/routes';
import { useAdminAllSales } from '@hooks/admin/use-admin-all-sales';
import type { AdminOrder, AdminSalesFilters } from '@hooks/admin/use-admin-all-sales';
import { supabase } from '@lib/supabase';
import { AlertModal } from '@components/common/AlertModal';
import s from './AdminSalesPage.module.css';

const STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: 'Pago pendente',
  PAYMENT_CONFIRMED: 'Pagamento confirmado',
  IN_PRODUCTION: 'Em produção',
  READY_TO_SHIP: 'Pronto para envio',
  SHIPPED: 'Enviado',
  DELIVERED: 'Entregue',
  COMPLETED: 'Concluído',
  CANCELLED: 'Cancelado',
  REFUNDED: 'Reembolsado',
  DISPUTED: 'Em disputa',
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendente',
  PAID: 'Pago',
  FAILED: 'Falhou',
  REFUNDED: 'Reembolsado',
  PARTIALLY_REFUNDED: 'Reembolso parcial',
};

const PAGE_SIZE_OPTIONS = [20, 50, 100];

function formatDate(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatMoney(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value));
}

function isAlreadyRefunded(order: AdminOrder): boolean {
  return order.status === 'REFUNDED' || order.payment_status === 'REFUNDED';
}

function canShowRefundButton(order: AdminOrder): boolean {
  if (isAlreadyRefunded(order)) return false;
  return order.payment_status === 'PAID' || order.payment_status === 'PARTIALLY_REFUNDED';
}

export const AdminSalesPage: React.FC = () => {
  // Filtros
  const [filters, setFilters] = useState<AdminSalesFilters>({});
  const [searchInput, setSearchInput] = useState('');

  // Paginação
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const { orders, totalCount, totalPages, isLoading, error, refetch, sellers, updateOrderStatus, isUpdatingStatus } =
    useAdminAllSales(filters, { page, pageSize });

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [refundingId, setRefundingId] = useState<string | null>(null);
  const [refundError, setRefundError] = useState<string | null>(null);
  const [refundConfirmOrder, setRefundConfirmOrder] = useState<AdminOrder | null>(null);
  const [statusChangeConfirm, setStatusChangeConfirm] = useState<{ order: AdminOrder; newStatus: string } | null>(null);

  const handleFilterChange = useCallback((key: keyof AdminSalesFilters, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value || undefined }));
    setPage(1);
  }, []);

  const handleSearchApply = useCallback(() => {
    setFilters(prev => ({ ...prev, search: searchInput.trim() || undefined }));
    setPage(1);
  }, [searchInput]);

  const handleClearFilters = useCallback(() => {
    setFilters({});
    setSearchInput('');
    setPage(1);
  }, []);

  const handlePageSizeChange = useCallback((newSize: number) => {
    setPageSize(newSize);
    setPage(1);
  }, []);

  const handleRefund = useCallback(
    async (order: AdminOrder) => {
      if (!canShowRefundButton(order)) return;
      setRefundConfirmOrder(null);
      setRefundError(null);
      setRefundingId(order.id);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) {
          setRefundError('Sessão expirada. Faça login novamente.');
          return;
        }
        const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/mp-refund-payment`;
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ order_id: order.id }),
        });
        const body = await res.json().catch(() => ({})) as { error?: string };
        if (!res.ok) {
          setRefundError(body?.error ?? res.statusText ?? `Erro ${res.status}`);
          return;
        }
        await refetch();
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        setRefundError(message);
      } finally {
        setRefundingId(null);
      }
    },
    [refetch]
  );

  const openRefundConfirm = useCallback((order: AdminOrder) => {
    if (!canShowRefundButton(order)) return;
    setRefundError(null);
    setRefundConfirmOrder(order);
  }, []);

  const confirmRefund = useCallback(() => {
    if (refundConfirmOrder) {
      handleRefund(refundConfirmOrder);
      setRefundConfirmOrder(null);
    }
  }, [refundConfirmOrder, handleRefund]);

  const handleStatusChange = useCallback(async () => {
    if (!statusChangeConfirm) return;
    const { order, newStatus } = statusChangeConfirm;
    setStatusChangeConfirm(null);
    try {
      await updateOrderStatus({ orderId: order.id, status: newStatus });
    } catch (e) {
      console.error('Erro ao alterar status:', e);
      setRefundError(`Erro ao alterar status: ${e instanceof Error ? e.message : String(e)}`);
    }
  }, [statusChangeConfirm, updateOrderStatus]);

  const hasActiveFilters = !!(filters.status || filters.paymentStatus || filters.sellerId || filters.search || filters.dateFrom || filters.dateTo);

  return (
    <div className={s['admin-sales']}>
      <Helmet>
        <title>Vendas — Admin | Modify</title>
      </Helmet>
      <nav className="admin-breadcrumb" aria-label="Navegação">
        <Link to={ROUTES.ADMIN_DASHBOARD}>Admin</Link>
        <span className="admin-breadcrumb-sep">/</span>
        <span>Vendas</span>
      </nav>
      <div className={s['admin-sales-header']}>
        <h1>Todas as vendas</h1>
        <button type="button" className={s['admin-sales-refresh']} onClick={() => refetch()}>
          Atualizar
        </button>
      </div>

      {/* Filtros */}
      <div className={s['admin-sales-filters']}>
        <div className={s['admin-sales-filter-row']}>
          <div className={s['admin-sales-filter-group']}>
            <label htmlFor="sales-date-from">De</label>
            <input
              id="sales-date-from"
              type="date"
              value={filters.dateFrom ?? ''}
              onChange={e => handleFilterChange('dateFrom', e.target.value)}
              className={s['admin-sales-input']}
            />
          </div>
          <div className={s['admin-sales-filter-group']}>
            <label htmlFor="sales-date-to">Até</label>
            <input
              id="sales-date-to"
              type="date"
              value={filters.dateTo ?? ''}
              onChange={e => handleFilterChange('dateTo', e.target.value)}
              className={s['admin-sales-input']}
            />
          </div>
          <div className={s['admin-sales-filter-group']}>
            <label htmlFor="sales-status">Status</label>
            <select
              id="sales-status"
              value={filters.status ?? ''}
              onChange={e => handleFilterChange('status', e.target.value)}
              className={s['admin-sales-select']}
            >
              <option value="">Todos</option>
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <div className={s['admin-sales-filter-group']}>
            <label htmlFor="sales-payment">Pagamento</label>
            <select
              id="sales-payment"
              value={filters.paymentStatus ?? ''}
              onChange={e => handleFilterChange('paymentStatus', e.target.value)}
              className={s['admin-sales-select']}
            >
              <option value="">Todos</option>
              {Object.entries(PAYMENT_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <div className={s['admin-sales-filter-group']}>
            <label htmlFor="sales-seller">Vendedor</label>
            <select
              id="sales-seller"
              value={filters.sellerId ?? ''}
              onChange={e => handleFilterChange('sellerId', e.target.value)}
              className={s['admin-sales-select']}
            >
              <option value="">Todos</option>
              {sellers.map(s => (
                <option key={s.id} value={s.id}>{s.brand_name}</option>
              ))}
            </select>
          </div>
          <div className={s['admin-sales-filter-group']}>
            <label htmlFor="sales-search">Cliente</label>
            <div className={s['admin-sales-search-row']}>
              <input
                id="sales-search"
                type="text"
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSearchApply()}
                placeholder="Nome ou email"
                className={s['admin-sales-input']}
              />
              <button type="button" className={s['admin-sales-btn']} onClick={handleSearchApply}>
                Buscar
              </button>
            </div>
          </div>
        </div>
        {hasActiveFilters && (
          <button type="button" className={s['admin-sales-clear-filters']} onClick={handleClearFilters}>
            Limpar filtros
          </button>
        )}
      </div>

      <div className={s['admin-sales-stats']}>
        <div className={s['admin-sales-stat']}>
          <span className={s['admin-sales-stat-value']}>{totalCount}</span>
          <span className={s['admin-sales-stat-label']}>Pedidos</span>
        </div>
      </div>

      {isLoading && <p className={s['admin-sales-loading']}>Carregando vendas...</p>}

      {error && (
        <p className={s['admin-sales-error']}>
          Erro ao carregar: {String(error)}
          <button type="button" className={s['admin-sales-refresh']} onClick={() => refetch()} style={{ marginLeft: 8 }}>
            Tentar novamente
          </button>
        </p>
      )}

      {refundError && (
        <div className={s['admin-sales-refund-error']} role="alert">
          {refundError}
          <button type="button" className={s['admin-sales-refund-error-dismiss']} onClick={() => setRefundError(null)}>
            Fechar
          </button>
        </div>
      )}

      {!isLoading && !error && (
        <>
          <div className={s['admin-sales-table-wrap']}>
            <table className={s['admin-sales-table']}>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Nº Pedido</th>
                  <th>Comprador</th>
                  <th>Loja / Vendedor</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Pagamento</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className={s['admin-sales-empty']}>
                      Nenhuma venda encontrada.
                    </td>
                  </tr>
                ) : (
                  orders.map((order: AdminOrder) => {
                    const isExpanded = expandedId === order.id;
                    const buyerName =
                      order.buyer?.first_name || order.buyer?.last_name
                        ? [order.buyer.first_name, order.buyer.last_name].filter(Boolean).join(' ')
                        : order.buyer?.email ?? '—';
                    const sellerName = order.seller_store?.brand_name ?? order.seller_id;

                    return (
                      <React.Fragment key={order.id}>
                        <tr>
                          <td>{formatDate(order.created_at)}</td>
                          <td className={s['admin-sales-cell-mono']}>{order.order_number ?? '—'}</td>
                          <td>
                            <span title={order.buyer?.email ?? undefined}>{buyerName}</span>
                          </td>
                          <td title={order.seller_id}>{sellerName}</td>
                          <td className={s['admin-sales-cell-money']}>{formatMoney(Number(order.total_amount))}</td>
                          <td>
                            <select
                              className={s['admin-sales-status-select']}
                              value={order.status}
                              onChange={e => setStatusChangeConfirm({ order, newStatus: e.target.value })}
                              disabled={isUpdatingStatus}
                            >
                              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                                <option key={value} value={value}>{label}</option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <span className={`${s['admin-sales-badge']} ${s['admin-sales-badge--payment']}`}>
                              {PAYMENT_STATUS_LABELS[order.payment_status] ?? order.payment_status}
                            </span>
                          </td>
                          <td>
                            <div className={s['admin-sales-actions']}>
                              <button
                                type="button"
                                className={s['admin-sales-toggle']}
                                onClick={() => setExpandedId(isExpanded ? null : order.id)}
                                aria-expanded={isExpanded}
                              >
                                {isExpanded ? 'Ocultar' : 'Itens'}
                              </button>
                              {canShowRefundButton(order) && (
                                <button
                                  type="button"
                                  className={s['admin-sales-refund']}
                                  onClick={() => openRefundConfirm(order)}
                                  disabled={refundingId === order.id}
                                  title="Estornar pagamento via Mercado Pago"
                                >
                                  {refundingId === order.id ? 'Estornando…' : 'Estornar'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                        {isExpanded && order.items && order.items.length > 0 && (
                          <tr className={s['admin-sales-detail-row']}>
                            <td colSpan={8}>
                              <div className={s['admin-sales-detail']}>
                                <h4>Itens do pedido</h4>
                                <table className={s['admin-sales-items-table']}>
                                  <thead>
                                    <tr>
                                      <th>Produto</th>
                                      <th>Qtd</th>
                                      <th>Preço un.</th>
                                      <th>Total</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {order.items.map((item) => (
                                      <tr key={item.id}>
                                        <td>{item.product?.name ?? item.product_id}</td>
                                        <td>{item.quantity}</td>
                                        <td>{formatMoney(Number(item.unit_price))}</td>
                                        <td>{formatMoney(Number(item.total_price))}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Paginação */}
          <div className={s['admin-pagination']}>
            <div className={s['admin-pagination-info']}>
              Página {page} de {totalPages} ({totalCount} pedidos)
            </div>
            <div className={s['admin-pagination-controls']}>
              <button
                type="button"
                className={s['admin-pagination-btn']}
                disabled={page <= 1}
                onClick={() => setPage(p => p - 1)}
              >
                ← Anterior
              </button>
              <button
                type="button"
                className={s['admin-pagination-btn']}
                disabled={page >= totalPages}
                onClick={() => setPage(p => p + 1)}
              >
                Próxima →
              </button>
            </div>
            <div className={s['admin-pagination-size']}>
              <label htmlFor="sales-page-size">Por página:</label>
              <select
                id="sales-page-size"
                value={pageSize}
                onChange={e => handlePageSizeChange(Number(e.target.value))}
                className={s['admin-pagination-select']}
              >
                {PAGE_SIZE_OPTIONS.map(size => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </div>
          </div>
        </>
      )}

      <AlertModal
        isOpen={!!refundConfirmOrder}
        type="warning"
        title="Confirmar estorno"
        message={
          refundConfirmOrder
            ? `Deseja estornar o pedido ${refundConfirmOrder.order_number ?? refundConfirmOrder.id}? O valor de ${formatMoney(Number(refundConfirmOrder.total_amount))} será reembolsado ao comprador via Mercado Pago. Esta ação não pode ser desfeita.`
            : ''
        }
        onClose={() => setRefundConfirmOrder(null)}
        buttonText="Continuar com estorno"
        onAction={confirmRefund}
        secondaryButtonText="Cancelar"
        onSecondaryAction={() => {}}
      />

      <AlertModal
        isOpen={!!statusChangeConfirm}
        type="warning"
        title="Alterar status do pedido"
        message={
          statusChangeConfirm
            ? `Alterar o pedido ${statusChangeConfirm.order.order_number ?? statusChangeConfirm.order.id} de "${STATUS_LABELS[statusChangeConfirm.order.status] ?? statusChangeConfirm.order.status}" para "${STATUS_LABELS[statusChangeConfirm.newStatus] ?? statusChangeConfirm.newStatus}"?`
            : ''
        }
        onClose={() => setStatusChangeConfirm(null)}
        buttonText="Confirmar"
        onAction={handleStatusChange}
        secondaryButtonText="Cancelar"
        onSecondaryAction={() => setStatusChangeConfirm(null)}
      />
    </div>
  );
};
