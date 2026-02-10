import React, { useState } from 'react';
import { useAdminAllSales } from '@hooks/admin/use-admin-all-sales';
import type { AdminOrder } from '@hooks/admin/use-admin-all-sales';
import './AdminSalesPage.css';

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

export const AdminSalesPage: React.FC = () => {
  const { orders, isLoading, error, refetch } = useAdminAllSales();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="admin-sales">
        <div className="admin-sales-header">
          <h1>Todas as vendas</h1>
        </div>
        <p className="admin-sales-loading">Carregando vendas...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-sales">
        <div className="admin-sales-header">
          <h1>Todas as vendas</h1>
        </div>
        <p className="admin-sales-error">Erro ao carregar: {String(error)}</p>
        <button type="button" className="admin-sales-refresh" onClick={() => refetch()}>
          Tentar novamente
        </button>
      </div>
    );
  }

  const totalRevenue = orders.reduce((acc, o) => acc + Number(o.total_amount), 0);

  return (
    <div className="admin-sales">
      <div className="admin-sales-header">
        <h1>Todas as vendas</h1>
        <button type="button" className="admin-sales-refresh" onClick={() => refetch()}>
          Atualizar
        </button>
      </div>

      <div className="admin-sales-stats">
        <div className="admin-sales-stat">
          <span className="admin-sales-stat-value">{orders.length}</span>
          <span className="admin-sales-stat-label">Pedidos</span>
        </div>
        <div className="admin-sales-stat">
          <span className="admin-sales-stat-value">{formatMoney(totalRevenue)}</span>
          <span className="admin-sales-stat-label">Total vendido</span>
        </div>
      </div>

      <div className="admin-sales-table-wrap">
        <table className="admin-sales-table">
          <thead>
            <tr>
              <th>Data</th>
              <th>Nº Pedido</th>
              <th>Comprador</th>
              <th>Loja / Vendedor</th>
              <th>Total</th>
              <th>Status</th>
              <th>Pagamento</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr>
                <td colSpan={8} className="admin-sales-empty">
                  Nenhuma venda registrada.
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
                      <td className="admin-sales-cell-mono">{order.order_number ?? '—'}</td>
                      <td>
                        <span title={order.buyer?.email ?? undefined}>{buyerName}</span>
                      </td>
                      <td title={order.seller_id}>{sellerName}</td>
                      <td className="admin-sales-cell-money">{formatMoney(Number(order.total_amount))}</td>
                      <td>
                        <span className="admin-sales-badge admin-sales-badge--status">
                          {STATUS_LABELS[order.status] ?? order.status}
                        </span>
                      </td>
                      <td>
                        <span className="admin-sales-badge admin-sales-badge--payment">
                          {PAYMENT_STATUS_LABELS[order.payment_status] ?? order.payment_status}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="admin-sales-toggle"
                          onClick={() => setExpandedId(isExpanded ? null : order.id)}
                          aria-expanded={isExpanded}
                        >
                          {isExpanded ? 'Ocultar' : 'Itens'}
                        </button>
                      </td>
                    </tr>
                    {isExpanded && order.items && order.items.length > 0 && (
                      <tr className="admin-sales-detail-row">
                        <td colSpan={8}>
                          <div className="admin-sales-detail">
                            <h4>Itens do pedido</h4>
                            <table className="admin-sales-items-table">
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
    </div>
  );
};
