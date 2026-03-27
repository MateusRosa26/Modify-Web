import React, { useState, useCallback } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ROUTES } from '@constants/routes';
import { supabase } from '@lib/supabase';
import { useAdminUsers } from '@hooks/admin/use-admin-users';
import s from './AdminUsersPage.module.css';

const USER_TYPE_LABELS: Record<string, string> = {
  BUYER: 'Comprador',
  SELLER: 'Vendedor',
  ADMIN: 'Admin',
};

const PAGE_SIZE_OPTIONS = [20, 50, 100];

function formatDate(iso: string | null) {
  if (!iso) return '---';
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

interface UserOrder {
  id: string;
  order_number: string | null;
  total_amount: number;
  status: string;
  created_at: string;
}

const STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: 'Pago pendente',
  PAYMENT_CONFIRMED: 'Pagamento confirmado',
  IN_PRODUCTION: 'Em producao',
  READY_TO_SHIP: 'Pronto para envio',
  SHIPPED: 'Enviado',
  DELIVERED: 'Entregue',
  COMPLETED: 'Concluido',
  CANCELLED: 'Cancelado',
  REFUNDED: 'Reembolsado',
  DISPUTED: 'Em disputa',
};

export const AdminUsersPage: React.FC = () => {
  const [userTypeFilter, setUserTypeFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [searchApplied, setSearchApplied] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Estado para linhas expandidas
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [expandedOrders, setExpandedOrders] = useState<UserOrder[]>([]);
  const [expandedLoading, setExpandedLoading] = useState(false);

  const filters = {
    user_type: userTypeFilter || undefined,
    search: searchApplied || undefined,
  };

  const {
    users,
    totalCount,
    totalPages,
    isLoading,
    error,
    refetch,
  } = useAdminUsers(filters, { page, pageSize });

  const handleApplySearch = useCallback(() => {
    setSearchApplied(search.trim() || '');
    setPage(1);
  }, [search]);

  const handleUserTypeFilterChange = useCallback((value: string) => {
    setUserTypeFilter(value);
    setPage(1);
  }, []);

  const handlePageSizeChange = useCallback((newSize: number) => {
    setPageSize(newSize);
    setPage(1);
  }, []);

  const handleToggleExpand = useCallback(async (userId: string) => {
    if (expandedUserId === userId) {
      setExpandedUserId(null);
      setExpandedOrders([]);
      return;
    }

    setExpandedUserId(userId);
    setExpandedLoading(true);
    setExpandedOrders([]);

    try {
      const { data, error: fetchError } = await supabase
        .from('orders')
        .select('id, order_number, total_amount, status, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(5);

      if (fetchError) throw fetchError;
      setExpandedOrders((data ?? []) as UserOrder[]);
    } catch (e) {
      console.error('Erro ao buscar pedidos do usuario:', e);
      setExpandedOrders([]);
    } finally {
      setExpandedLoading(false);
    }
  }, [expandedUserId]);

  return (
    <div className={s['admin-users']}>
      <Helmet>
        <title>Usuarios --- Admin | Modify</title>
      </Helmet>
      <nav className="admin-breadcrumb" aria-label="Navegacao">
        <Link to={ROUTES.ADMIN_DASHBOARD}>Admin</Link>
        <span className="admin-breadcrumb-sep">/</span>
        <span>Usuarios</span>
      </nav>
      <div className={s['admin-users-header']}>
        <h1>Gestao de usuarios</h1>
        <button type="button" className={s['admin-users-refresh']} onClick={() => refetch()}>
          Atualizar
        </button>
      </div>

      <div className={s['admin-users-filters']}>
        <div className={s['admin-users-filter-group']}>
          <label htmlFor="admin-users-type">Tipo</label>
          <select
            id="admin-users-type"
            value={userTypeFilter}
            onChange={(e) => handleUserTypeFilterChange(e.target.value)}
            className={s['admin-users-select']}
          >
            <option value="">Todos</option>
            <option value="BUYER">Comprador</option>
            <option value="SELLER">Vendedor</option>
            <option value="ADMIN">Admin</option>
          </select>
        </div>
        <div className={s['admin-users-filter-group']}>
          <label htmlFor="admin-users-search">Buscar por nome ou email</label>
          <div className={s['admin-users-search-row']}>
            <input
              id="admin-users-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleApplySearch()}
              placeholder="Nome ou email"
              className={s['admin-users-input']}
            />
            <button type="button" className={s['admin-users-btn']} onClick={handleApplySearch}>
              Buscar
            </button>
          </div>
        </div>
      </div>

      <div className={s['admin-users-stats']}>
        <div className={s['admin-users-stat']}>
          <span className={s['admin-users-stat-value']}>{totalCount}</span>
          <span className={s['admin-users-stat-label']}>Usuarios</span>
        </div>
      </div>

      {isLoading && <p className={s['admin-users-loading']}>Carregando usuarios...</p>}

      {error && (
        <p className={s['admin-users-error']}>
          Erro ao carregar: {String(error)}
          <button type="button" className={s['admin-users-refresh']} onClick={() => refetch()} style={{ marginLeft: 8 }}>
            Tentar novamente
          </button>
        </p>
      )}

      {!isLoading && !error && (
        <>
          <div className={s['admin-users-table-wrap']}>
            <table className={s['admin-users-table']}>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Email</th>
                  <th>Tipo</th>
                  <th>Pedidos</th>
                  <th>Total Gasto</th>
                  <th>Cadastro</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className={s['admin-users-empty']}>
                      Nenhum usuario encontrado.
                    </td>
                  </tr>
                ) : (
                  users.map((user) => {
                    const isExpanded = expandedUserId === user.id;
                    const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ') || '---';

                    return (
                      <React.Fragment key={user.id}>
                        <tr>
                          <td className={s['admin-users-cell-name']}>{fullName}</td>
                          <td>{user.email}</td>
                          <td>
                            <span
                              className={`${s['admin-users-badge']} ${s[`admin-users-badge--${user.user_type?.toLowerCase() ?? 'buyer'}`]}`}
                            >
                              {USER_TYPE_LABELS[user.user_type] ?? user.user_type}
                            </span>
                          </td>
                          <td>
                            {user.order_count > 0 ? (
                              <button
                                type="button"
                                className={s['admin-users-toggle']}
                                onClick={() => handleToggleExpand(user.id)}
                                aria-expanded={isExpanded}
                              >
                                {isExpanded ? 'Ocultar' : `${user.order_count} pedido${user.order_count > 1 ? 's' : ''}`}
                              </button>
                            ) : (
                              <span className={s['admin-users-no-orders']}>0</span>
                            )}
                          </td>
                          <td className={s['admin-users-cell-money']}>
                            {user.total_spent > 0 ? formatMoney(user.total_spent) : '---'}
                          </td>
                          <td>{formatDate(user.created_at)}</td>
                        </tr>
                        {isExpanded && (
                          <tr className={s['admin-users-detail-row']}>
                            <td colSpan={6}>
                              <div className={s['admin-users-detail']}>
                                <h4>Ultimos pedidos</h4>
                                {expandedLoading ? (
                                  <p className={s['admin-users-detail-loading']}>Carregando pedidos...</p>
                                ) : expandedOrders.length === 0 ? (
                                  <p className={s['admin-users-detail-empty']}>Nenhum pedido encontrado.</p>
                                ) : (
                                  <table className={s['admin-users-orders-table']}>
                                    <thead>
                                      <tr>
                                        <th>N. Pedido</th>
                                        <th>Data</th>
                                        <th>Total</th>
                                        <th>Status</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {expandedOrders.map((order) => (
                                        <tr key={order.id}>
                                          <td className={s['admin-users-cell-mono']}>
                                            {order.order_number ?? '---'}
                                          </td>
                                          <td>{formatDate(order.created_at)}</td>
                                          <td className={s['admin-users-cell-money']}>
                                            {formatMoney(Number(order.total_amount))}
                                          </td>
                                          <td>
                                            <span className={`${s['admin-users-badge']} ${s['admin-users-badge--status']}`}>
                                              {STATUS_LABELS[order.status] ?? order.status}
                                            </span>
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                )}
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

          {/* Paginacao */}
          <div className={s['admin-pagination']}>
            <div className={s['admin-pagination-info']}>
              Pagina {page} de {totalPages} ({totalCount} usuarios)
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
                Proxima →
              </button>
            </div>
            <div className={s['admin-pagination-size']}>
              <label htmlFor="users-page-size">Por pagina:</label>
              <select
                id="users-page-size"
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
    </div>
  );
};
