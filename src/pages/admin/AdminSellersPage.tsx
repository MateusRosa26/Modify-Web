import React, { useState, useCallback } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ROUTES } from '@constants/routes';
import { useAdminSellers } from '@hooks/admin/use-admin-sellers';
import type { AdminSeller } from '@hooks/admin/use-admin-sellers';
import { AlertModal } from '@components/common/AlertModal';
import './AdminSellersPage.css';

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

export const AdminSellersPage: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [searchApplied, setSearchApplied] = useState('');
  const [sellerToToggle, setSellerToToggle] = useState<AdminSeller | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const filters = {
    status: statusFilter || undefined,
    search: searchApplied || undefined,
  };

  const {
    sellers,
    totalCount,
    totalPages,
    isLoading,
    error,
    refetch,
    toggleActive,
    isTogglingActive,
  } = useAdminSellers(filters, { page, pageSize });

  const handleApplySearch = useCallback(() => {
    setSearchApplied(search.trim() || '');
    setPage(1);
  }, [search]);

  const handleStatusFilterChange = useCallback((value: string) => {
    setStatusFilter(value);
    setPage(1);
  }, []);

  const handlePageSizeChange = useCallback((newSize: number) => {
    setPageSize(newSize);
    setPage(1);
  }, []);

  const handleToggleActive = useCallback(
    async (seller: AdminSeller) => {
      if (!seller) return;
      setSellerToToggle(null);
      const newIsActive = !seller.is_active;
      try {
        await toggleActive({ sellerId: seller.id, isActive: newIsActive });
      } catch (e) {
        console.error('Erro ao alterar status do vendedor:', e);
      }
    },
    [toggleActive]
  );

  return (
    <div className="admin-sellers">
      <Helmet>
        <title>Vendedores — Admin | Modify</title>
      </Helmet>
      <nav className="admin-breadcrumb" aria-label="Navegação">
        <Link to={ROUTES.ADMIN_DASHBOARD}>Admin</Link>
        <span className="admin-breadcrumb-sep">/</span>
        <span>Vendedores</span>
      </nav>
      <div className="admin-sellers-header">
        <h1>Gestão de vendedores</h1>
        <button type="button" className="admin-sellers-refresh" onClick={() => refetch()}>
          Atualizar
        </button>
      </div>

      <div className="admin-sellers-filters">
        <div className="admin-sellers-filter-group">
          <label htmlFor="admin-sellers-status">Status</label>
          <select
            id="admin-sellers-status"
            value={statusFilter}
            onChange={(e) => handleStatusFilterChange(e.target.value)}
            className="admin-sellers-select"
          >
            <option value="">Todos</option>
            <option value="active">Ativo</option>
            <option value="inactive">Inativo</option>
          </select>
        </div>
        <div className="admin-sellers-filter-group">
          <label htmlFor="admin-sellers-search">Buscar por loja</label>
          <div className="admin-sellers-search-row">
            <input
              id="admin-sellers-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleApplySearch()}
              placeholder="Nome da loja"
              className="admin-sellers-input"
            />
            <button type="button" className="admin-sellers-btn" onClick={handleApplySearch}>
              Buscar
            </button>
          </div>
        </div>
      </div>

      <div className="admin-sellers-stats">
        <div className="admin-sellers-stat">
          <span className="admin-sellers-stat-value">{totalCount}</span>
          <span className="admin-sellers-stat-label">Vendedores</span>
        </div>
      </div>

      {isLoading && <p className="admin-sellers-loading">Carregando vendedores...</p>}

      {error && (
        <p className="admin-sellers-error">
          Erro ao carregar: {String(error)}
          <button type="button" className="admin-sellers-refresh" onClick={() => refetch()} style={{ marginLeft: 8 }}>
            Tentar novamente
          </button>
        </p>
      )}

      {!isLoading && !error && (
        <>
          <div className="admin-sellers-table-wrap">
            <table className="admin-sellers-table">
              <thead>
                <tr>
                  <th>Loja</th>
                  <th>Rating</th>
                  <th>Avaliações</th>
                  <th>Pedidos</th>
                  <th>Produtos Ativos</th>
                  <th>Cadastro</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {sellers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="admin-sellers-empty">
                      Nenhum vendedor encontrado.
                    </td>
                  </tr>
                ) : (
                  sellers.map((seller) => (
                    <tr key={seller.id}>
                      <td>
                        <div className="admin-sellers-store-cell">
                          {seller.profile_image ? (
                            <img
                              src={seller.profile_image}
                              alt={seller.brand_name ?? 'Loja'}
                              className="admin-sellers-avatar"
                            />
                          ) : (
                            <span className="admin-sellers-avatar-placeholder">
                              {(seller.brand_name ?? '?').charAt(0).toUpperCase()}
                            </span>
                          )}
                          <span className="admin-sellers-brand-name">
                            {seller.brand_name ?? '—'}
                          </span>
                        </div>
                      </td>
                      <td>{seller.average_rating != null ? seller.average_rating.toFixed(1) : '—'}</td>
                      <td>{seller.total_reviews}</td>
                      <td>{seller.total_orders}</td>
                      <td>{seller.active_products_count}</td>
                      <td>{formatDate(seller.created_at)}</td>
                      <td>
                        <span
                          className={`admin-sellers-badge ${
                            seller.is_active
                              ? 'admin-sellers-badge--active'
                              : 'admin-sellers-badge--inactive'
                          }`}
                        >
                          {seller.is_active ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td>
                        <div className="admin-sellers-actions">
                          <button
                            type="button"
                            className={
                              seller.is_active
                                ? 'admin-sellers-btn admin-sellers-btn--danger admin-sellers-btn--small'
                                : 'admin-sellers-btn admin-sellers-btn--success admin-sellers-btn--small'
                            }
                            onClick={() => setSellerToToggle(seller)}
                            disabled={isTogglingActive}
                            title={
                              seller.is_active
                                ? 'Desativar vendedor'
                                : 'Ativar vendedor'
                            }
                          >
                            {seller.is_active ? 'Desativar' : 'Ativar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Paginação */}
          <div className="admin-pagination">
            <div className="admin-pagination-info">
              Página {page} de {totalPages} ({totalCount} vendedores)
            </div>
            <div className="admin-pagination-controls">
              <button
                type="button"
                className="admin-pagination-btn"
                disabled={page <= 1}
                onClick={() => setPage(p => p - 1)}
              >
                ← Anterior
              </button>
              <button
                type="button"
                className="admin-pagination-btn"
                disabled={page >= totalPages}
                onClick={() => setPage(p => p + 1)}
              >
                Próxima →
              </button>
            </div>
            <div className="admin-pagination-size">
              <label htmlFor="sellers-page-size">Por página:</label>
              <select
                id="sellers-page-size"
                value={pageSize}
                onChange={e => handlePageSizeChange(Number(e.target.value))}
                className="admin-pagination-select"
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
        isOpen={!!sellerToToggle}
        type="warning"
        title={sellerToToggle?.is_active ? 'Desativar vendedor' : 'Ativar vendedor'}
        message={
          sellerToToggle
            ? sellerToToggle.is_active
              ? `Desativar "${sellerToToggle.brand_name ?? 'vendedor'}"? A loja ficará inativa e não aparecerá na plataforma.`
              : `Ativar "${sellerToToggle.brand_name ?? 'vendedor'}"? A loja voltará a aparecer na plataforma.`
            : ''
        }
        onClose={() => setSellerToToggle(null)}
        buttonText={sellerToToggle?.is_active ? 'Desativar' : 'Ativar'}
        onAction={() => sellerToToggle && handleToggleActive(sellerToToggle)}
        secondaryButtonText="Cancelar"
        onSecondaryAction={() => setSellerToToggle(null)}
      />
    </div>
  );
};
