import React, { useState, useCallback } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ROUTES } from '@constants/routes';
import { useAdminSellers } from '@hooks/admin/use-admin-sellers';
import type { AdminSeller, AdminSellerApprovalTab } from '@hooks/admin/use-admin-sellers';
import { AlertModal } from '@components/common/AlertModal';
import { RejectSellerModal } from './components/RejectSellerModal';
import s from './AdminSellersPage.module.css';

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
  const [tab, setTab] = useState<AdminSellerApprovalTab>('pending');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [searchApplied, setSearchApplied] = useState('');
  const [sellerToToggle, setSellerToToggle] = useState<AdminSeller | null>(null);
  const [sellerToReject, setSellerToReject] = useState<AdminSeller | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const filters = {
    approvalStatus: tab,
    status: tab === 'approved' && statusFilter ? statusFilter : undefined,
    search: searchApplied || undefined,
  };

  const {
    sellers,
    totalCount,
    totalPages,
    pendingCount,
    isLoading,
    error,
    refetch,
    toggleActive,
    isTogglingActive,
    updateFee,
    isUpdatingFee,
    approveSeller,
    isApproving,
    rejectSeller,
    isRejecting,
    reopenSeller,
    isReopening,
  } = useAdminSellers(filters, { page, pageSize });

  const handleSelectTab = useCallback((next: AdminSellerApprovalTab) => {
    setTab(next);
    setPage(1);
    setStatusFilter('');
  }, []);

  const handleApprove = useCallback(
    async (seller: AdminSeller) => {
      try {
        await approveSeller(seller.id);
      } catch (e) {
        console.error('Erro ao aprovar vendedor:', e);
      }
    },
    [approveSeller]
  );

  const handleRejectConfirm = useCallback(
    async (sellerId: string, reason: string) => {
      try {
        await rejectSeller({ sellerId, reason });
      } catch (e) {
        console.error('Erro ao rejeitar vendedor:', e);
      }
    },
    [rejectSeller]
  );

  const handleReopen = useCallback(
    async (seller: AdminSeller) => {
      try {
        await reopenSeller(seller.id);
      } catch (e) {
        console.error('Erro ao reabrir cadastro:', e);
      }
    },
    [reopenSeller]
  );

  const [feeEditingId, setFeeEditingId] = useState<string | null>(null);
  const [feeDraft, setFeeDraft] = useState<string>('');
  const [feeError, setFeeError] = useState<string | null>(null);

  const startEditFee = (seller: AdminSeller) => {
    setFeeEditingId(seller.id);
    setFeeDraft(seller.platform_fee_percent.toFixed(2));
    setFeeError(null);
  };
  const cancelEditFee = () => {
    setFeeEditingId(null);
    setFeeDraft('');
    setFeeError(null);
  };
  const saveFee = async (sellerId: string) => {
    const parsed = Number(feeDraft.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      setFeeError('Informe um valor entre 0 e 100');
      return;
    }
    try {
      await updateFee({ sellerId, feePercent: parsed });
      setFeeEditingId(null);
      setFeeDraft('');
      setFeeError(null);
    } catch (e) {
      setFeeError(e instanceof Error ? e.message : 'Erro ao salvar');
    }
  };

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
    <div className={s['admin-sellers']}>
      <Helmet>
        <title>Vendedores — Admin | Modify</title>
      </Helmet>
      <nav className="admin-breadcrumb" aria-label="Navegação">
        <Link to={ROUTES.ADMIN}>Admin</Link>
        <span className="admin-breadcrumb-sep">/</span>
        <span>Vendedores</span>
      </nav>
      <div className={s['admin-sellers-header']}>
        <h1>Gestão de vendedores</h1>
        <button type="button" className={s['admin-sellers-refresh']} onClick={() => refetch()}>
          Atualizar
        </button>
      </div>

      <div className={s['admin-sellers-tabs']} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'pending'}
          data-active={tab === 'pending' ? 'true' : 'false'}
          className={s['admin-sellers-tab']}
          onClick={() => handleSelectTab('pending')}
        >
          Pendentes
          {pendingCount > 0 && (
            <span className={s['admin-sellers-tab-badge']}>{pendingCount}</span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'approved'}
          data-active={tab === 'approved' ? 'true' : 'false'}
          className={s['admin-sellers-tab']}
          onClick={() => handleSelectTab('approved')}
        >
          Aprovadas
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'rejected'}
          data-active={tab === 'rejected' ? 'true' : 'false'}
          className={s['admin-sellers-tab']}
          onClick={() => handleSelectTab('rejected')}
        >
          Rejeitadas
        </button>
      </div>

      <div className={s['admin-sellers-filters']}>
        {tab === 'approved' && (
          <div className={s['admin-sellers-filter-group']}>
            <label htmlFor="admin-sellers-status">Status</label>
            <select
              id="admin-sellers-status"
              value={statusFilter}
              onChange={(e) => handleStatusFilterChange(e.target.value)}
              className={s['admin-sellers-select']}
            >
              <option value="">Todos</option>
              <option value="active">Ativo</option>
              <option value="inactive">Inativo</option>
            </select>
          </div>
        )}
        <div className={s['admin-sellers-filter-group']}>
          <label htmlFor="admin-sellers-search">Buscar por loja</label>
          <div className={s['admin-sellers-search-row']}>
            <input
              id="admin-sellers-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleApplySearch()}
              placeholder="Nome da loja"
              className={s['admin-sellers-input']}
            />
            <button type="button" className={s['admin-sellers-btn']} onClick={handleApplySearch}>
              Buscar
            </button>
          </div>
        </div>
      </div>

      <div className={s['admin-sellers-stats']}>
        <div className={s['admin-sellers-stat']}>
          <span className={s['admin-sellers-stat-value']}>{totalCount}</span>
          <span className={s['admin-sellers-stat-label']}>Vendedores</span>
        </div>
      </div>

      {isLoading && <p className={s['admin-sellers-loading']}>Carregando vendedores...</p>}

      {error && (
        <p className={s['admin-sellers-error']}>
          Erro ao carregar: {String(error)}
          <button type="button" className={s['admin-sellers-refresh']} onClick={() => refetch()} style={{ marginLeft: 8 }}>
            Tentar novamente
          </button>
        </p>
      )}

      {!isLoading && !error && (
        <>
          <div className={s['admin-sellers-table-wrap']}>
            <table className={s['admin-sellers-table']}>
              <thead>
                <tr>
                  <th>Loja</th>
                  <th>Rating</th>
                  <th>Avaliações</th>
                  <th>Pedidos</th>
                  <th>Produtos Ativos</th>
                  <th>Taxa (%)</th>
                  <th>Cadastro</th>
                  <th>{tab === 'rejected' ? 'Motivo' : 'Status'}</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {sellers.length === 0 ? (
                  <tr>
                    <td colSpan={9} className={s['admin-sellers-empty']}>
                      Nenhum vendedor encontrado.
                    </td>
                  </tr>
                ) : (
                  sellers.map((seller) => (
                    <tr key={seller.id}>
                      <td>
                        <div className={s['admin-sellers-store-cell']}>
                          {seller.profile_image ? (
                            <img
                              src={seller.profile_image}
                              alt={seller.brand_name ?? 'Loja'}
                              className={s['admin-sellers-avatar']}
                            />
                          ) : (
                            <span className={s['admin-sellers-avatar-placeholder']}>
                              {(seller.brand_name ?? '?').charAt(0).toUpperCase()}
                            </span>
                          )}
                          <span className={s['admin-sellers-brand-name']}>
                            {seller.brand_name ?? '—'}
                          </span>
                        </div>
                      </td>
                      <td>{seller.average_rating != null ? seller.average_rating.toFixed(1) : '—'}</td>
                      <td>{seller.total_reviews}</td>
                      <td>{seller.total_orders}</td>
                      <td>{seller.active_products_count}</td>
                      <td>
                        {feeEditingId === seller.id ? (
                          <div className={s['admin-sellers-fee-edit']}>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              max="100"
                              value={feeDraft}
                              onChange={(e) => setFeeDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void saveFee(seller.id);
                                if (e.key === 'Escape') cancelEditFee();
                              }}
                              className={s['admin-sellers-fee-input']}
                              autoFocus
                              disabled={isUpdatingFee}
                            />
                            <button
                              type="button"
                              className={`${s['admin-sellers-btn']} ${s['admin-sellers-btn--small']} ${s['admin-sellers-btn--success']}`}
                              onClick={() => void saveFee(seller.id)}
                              disabled={isUpdatingFee}
                            >
                              Salvar
                            </button>
                            <button
                              type="button"
                              className={`${s['admin-sellers-btn']} ${s['admin-sellers-btn--small']}`}
                              onClick={cancelEditFee}
                              disabled={isUpdatingFee}
                            >
                              Cancelar
                            </button>
                            {feeError && <span className={s['admin-sellers-fee-error']}>{feeError}</span>}
                          </div>
                        ) : (
                          <button
                            type="button"
                            className={s['admin-sellers-fee-display']}
                            onClick={() => startEditFee(seller)}
                            title="Clique para editar a taxa da plataforma"
                          >
                            {Number(seller.platform_fee_percent).toFixed(2)}%
                          </button>
                        )}
                      </td>
                      <td>{formatDate(seller.created_at)}</td>
                      <td>
                        {tab === 'rejected' ? (
                          <span className={s['admin-sellers-rejection-reason']} title={seller.rejection_reason ?? undefined}>
                            {seller.rejection_reason ?? '—'}
                          </span>
                        ) : (
                          <span
                            className={`${s['admin-sellers-badge']} ${s[seller.is_active ? 'admin-sellers-badge--active' : 'admin-sellers-badge--inactive']}`}
                          >
                            {seller.is_active ? 'Ativo' : 'Inativo'}
                          </span>
                        )}
                      </td>
                      <td>
                        <div className={s['admin-sellers-actions']}>
                          {tab === 'pending' && (
                            <>
                              <button
                                type="button"
                                className={`${s['admin-sellers-btn']} ${s['admin-sellers-btn--success']} ${s['admin-sellers-btn--small']}`}
                                onClick={() => handleApprove(seller)}
                                disabled={isApproving}
                                title="Aprovar loja"
                              >
                                {isApproving ? 'Aprovando…' : 'Aprovar'}
                              </button>
                              <button
                                type="button"
                                className={`${s['admin-sellers-btn']} ${s['admin-sellers-btn--danger']} ${s['admin-sellers-btn--small']}`}
                                onClick={() => setSellerToReject(seller)}
                                disabled={isRejecting}
                                title="Rejeitar loja"
                              >
                                Rejeitar
                              </button>
                            </>
                          )}
                          {tab === 'approved' && (
                            <button
                              type="button"
                              className={`${s['admin-sellers-btn']} ${s[seller.is_active ? 'admin-sellers-btn--danger' : 'admin-sellers-btn--success']} ${s['admin-sellers-btn--small']}`}
                              onClick={() => setSellerToToggle(seller)}
                              disabled={isTogglingActive}
                              title={seller.is_active ? 'Desativar vendedor' : 'Ativar vendedor'}
                            >
                              {seller.is_active ? 'Desativar' : 'Ativar'}
                            </button>
                          )}
                          {tab === 'rejected' && (
                            <button
                              type="button"
                              className={`${s['admin-sellers-btn']} ${s['admin-sellers-btn--small']}`}
                              onClick={() => handleReopen(seller)}
                              disabled={isReopening}
                              title="Reabrir cadastro (volta para pendente)"
                            >
                              {isReopening ? 'Reabrindo…' : 'Reabrir'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Paginação */}
          <div className={s['admin-pagination']}>
            <div className={s['admin-pagination-info']}>
              Página {page} de {totalPages} ({totalCount} vendedores)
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
              <label htmlFor="sellers-page-size">Por página:</label>
              <select
                id="sellers-page-size"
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

      <RejectSellerModal
        isOpen={!!sellerToReject}
        sellerId={sellerToReject?.id ?? ''}
        sellerName={sellerToReject?.brand_name ?? 'vendedor'}
        isSubmitting={isRejecting}
        onClose={() => setSellerToReject(null)}
        onConfirm={handleRejectConfirm}
      />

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
