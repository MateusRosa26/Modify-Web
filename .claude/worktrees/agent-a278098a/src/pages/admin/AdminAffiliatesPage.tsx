import React, { useState, useCallback } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ROUTES } from '@constants/routes';
import { useAdminAffiliates } from '@hooks/admin/use-admin-affiliates';
import type { AdminAffiliate } from '@hooks/admin/use-admin-affiliates';
import s from './AdminAffiliatesPage.module.css';

const currencyFmt = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

type StatusFilter = 'all' | 'pending' | 'approved' | 'rejected' | 'suspended';

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'pending', label: 'Pendentes' },
  { value: 'approved', label: 'Aprovados' },
  { value: 'rejected', label: 'Rejeitados' },
  { value: 'suspended', label: 'Suspensos' },
];

const STATUS_BADGE: Record<
  AdminAffiliate['status'],
  { label: string; className: string }
> = {
  pending: { label: 'Pendente', className: s.badgePending },
  approved: { label: 'Aprovado', className: s.badgeApproved },
  rejected: { label: 'Rejeitado', className: s.badgeRejected },
  suspended: { label: 'Suspenso', className: s.badgeSuspended },
};

/* ---------- Approval Modal ---------- */

interface ApprovalModalProps {
  affiliate: AdminAffiliate;
  isApproving: boolean;
  onConfirm: (data: {
    affiliateId: string;
    customCode?: string;
    customCommissionRate?: number | null;
    customDiscountRate?: number | null;
  }) => void;
  onClose: () => void;
}

const ApprovalModal: React.FC<ApprovalModalProps> = ({
  affiliate,
  isApproving,
  onConfirm,
  onClose,
}) => {
  const [customCode, setCustomCode] = useState('');
  const [commissionRate, setCommissionRate] = useState('');
  const [discountRate, setDiscountRate] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm({
      affiliateId: affiliate.id,
      customCode: customCode.trim() || undefined,
      customCommissionRate: commissionRate ? Number(commissionRate) : undefined,
      customDiscountRate: discountRate ? Number(discountRate) : undefined,
    });
  };

  return (
    <div className={s.overlay}>
      <div className={s.modal}>
        <h2 className={s.modalTitle}>Aprovar afiliado</h2>
        <p className={s.modalSubtitle}>
          {affiliate.user_name ?? affiliate.user_email ?? affiliate.id}
        </p>

        <form onSubmit={handleSubmit} className={s.modalForm}>
          <div className={s.fieldGroup}>
            <label htmlFor="approve-code" className={s.fieldLabel}>
              Codigo personalizado{' '}
              <span className={s.fieldHint}>(opcional)</span>
            </label>
            <input
              id="approve-code"
              type="text"
              value={customCode}
              onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
              placeholder={affiliate.referral_code}
              className={s.fieldInput}
            />
          </div>

          <div className={s.fieldGroup}>
            <label htmlFor="approve-commission" className={s.fieldLabel}>
              Comissao %{' '}
              <span className={s.fieldHint}>(opcional)</span>
            </label>
            <input
              id="approve-commission"
              type="number"
              min={0}
              max={100}
              step={0.1}
              value={commissionRate}
              onChange={(e) => setCommissionRate(e.target.value)}
              placeholder="Usar padrao do tier"
              className={s.fieldInput}
            />
          </div>

          <div className={s.fieldGroup}>
            <label htmlFor="approve-discount" className={s.fieldLabel}>
              Desconto comprador %{' '}
              <span className={s.fieldHint}>(opcional)</span>
            </label>
            <input
              id="approve-discount"
              type="number"
              min={0}
              max={100}
              step={0.1}
              value={discountRate}
              onChange={(e) => setDiscountRate(e.target.value)}
              placeholder="Usar padrao do tier"
              className={s.fieldInput}
            />
          </div>

          <div className={s.modalActions}>
            <button
              type="button"
              onClick={onClose}
              disabled={isApproving}
              className={s.btnCancel}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isApproving}
              className={s.btnConfirm}
            >
              {isApproving ? 'Aprovando...' : 'Aprovar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ---------- Main Page ---------- */

export const AdminAffiliatesPage: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [approveTarget, setApproveTarget] = useState<AdminAffiliate | null>(
    null,
  );

  const {
    affiliates,
    isLoading,
    error,
    approve,
    isApproving,
    reject,
    isRejecting,
    suspend,
    isSuspending,
  } = useAdminAffiliates(statusFilter);

  const isMutating = isApproving || isRejecting || isSuspending;

  const handleApprove = useCallback(
    async (data: {
      affiliateId: string;
      customCode?: string;
      customCommissionRate?: number | null;
      customDiscountRate?: number | null;
    }) => {
      try {
        await approve(data);
        setApproveTarget(null);
      } catch (e) {
        console.error('Erro ao aprovar afiliado:', e);
      }
    },
    [approve],
  );

  const handleReject = useCallback(
    async (affiliateId: string) => {
      if (!window.confirm('Tem certeza que deseja rejeitar este afiliado?'))
        return;
      try {
        await reject({ affiliateId });
      } catch (e) {
        console.error('Erro ao rejeitar afiliado:', e);
      }
    },
    [reject],
  );

  const handleSuspend = useCallback(
    async (affiliateId: string) => {
      if (!window.confirm('Tem certeza que deseja suspender este afiliado?'))
        return;
      try {
        await suspend({ affiliateId });
      } catch (e) {
        console.error('Erro ao suspender afiliado:', e);
      }
    },
    [suspend],
  );

  return (
    <div className={s.container}>
      <Helmet>
        <title>Afiliados — Admin | Modify</title>
      </Helmet>

      {/* Breadcrumb */}
      <nav className={s.breadcrumb} aria-label="Navegacao">
        <Link to={ROUTES.ADMIN_DASHBOARD} className={s.breadcrumbLink}>
          Admin
        </Link>
        <span className={s.breadcrumbSep}>/</span>
        <span className={s.breadcrumbCurrent}>Afiliados</span>
      </nav>

      <div className={s.header}>
        <h1>Gestao de afiliados</h1>
        <div className={s.headerLinks}>
          <Link to={ROUTES.ADMIN_AFFILIATES_WITHDRAWALS} className={s.headerLink}>
            Saques
          </Link>
          <Link to={ROUTES.ADMIN_AFFILIATES_TIERS} className={s.headerLink}>
            Tiers e Metas
          </Link>
        </div>
      </div>

      {/* Status filter buttons */}
      <div className={s.filters}>
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setStatusFilter(f.value)}
            className={`${s.filterBtn} ${statusFilter === f.value ? s.filterBtnActive : ''}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Loading */}
      {isLoading && <p className={s.loading}>Carregando afiliados...</p>}

      {/* Error */}
      {error && (
        <div className={s.error}>
          Erro ao carregar afiliados: {String(error)}
        </div>
      )}

      {/* Table */}
      {!isLoading && !error && (
        <div className={s.tableWrap}>
          {affiliates.length === 0 ? (
            <div className={s.empty}>
              <p className={s.emptyTitle}>Nenhum afiliado encontrado</p>
              <p className={s.emptySub}>
                {statusFilter !== 'all'
                  ? 'Tente outro filtro de status.'
                  : 'Ainda nao ha cadastros de afiliados.'}
              </p>
            </div>
          ) : (
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Email</th>
                  <th>Tipo</th>
                  <th>Codigo</th>
                  <th className={s.thRight}>Vendas</th>
                  <th className={s.thRight}>Saldo</th>
                  <th className={s.thCenter}>Status</th>
                  <th className={s.thCenter}>Acoes</th>
                </tr>
              </thead>
              <tbody>
                {affiliates.map((a) => {
                  const badge = STATUS_BADGE[a.status];
                  return (
                    <tr key={a.id}>
                      <td className={s.tdName}>{a.user_name ?? '—'}</td>
                      <td className={s.tdEmail}>{a.user_email ?? '—'}</td>
                      <td className={s.tdType}>
                        {a.type === 'affiliate' ? 'Afiliado' : 'Indicador'}
                      </td>
                      <td>
                        <code className={s.codeTag}>{a.referral_code}</code>
                      </td>
                      <td className={s.tdRight}>
                        <span title={currencyFmt.format(a.total_sales_amount)}>
                          {a.total_sales_count}
                        </span>
                        <span className={s.salesSub}>
                          ({currencyFmt.format(a.total_sales_amount)})
                        </span>
                      </td>
                      <td className={s.tdRight}>
                        {currencyFmt.format(a.balance)}
                        {a.pending_balance > 0 && (
                          <span className={s.pendingBalance}>
                            +{currencyFmt.format(a.pending_balance)} pendente
                          </span>
                        )}
                      </td>
                      <td className={s.tdCenter}>
                        <span className={`${s.badge} ${badge.className}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className={s.tdCenter}>
                        <div className={s.actions}>
                          {a.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() => setApproveTarget(a)}
                                disabled={isMutating}
                                className={s.btnApprove}
                              >
                                Aprovar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReject(a.id)}
                                disabled={isMutating}
                                className={s.btnReject}
                              >
                                Rejeitar
                              </button>
                            </>
                          )}
                          {a.status === 'approved' && (
                            <button
                              type="button"
                              onClick={() => handleSuspend(a.id)}
                              disabled={isMutating}
                              className={s.btnSuspend}
                            >
                              Suspender
                            </button>
                          )}
                          {a.status === 'suspended' && (
                            <button
                              type="button"
                              onClick={() => setApproveTarget(a)}
                              disabled={isMutating}
                              className={s.btnApprove}
                            >
                              Reativar
                            </button>
                          )}
                          {a.status === 'rejected' && (
                            <button
                              type="button"
                              onClick={() => setApproveTarget(a)}
                              disabled={isMutating}
                              className={s.btnApprove}
                            >
                              Aprovar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Approval Modal */}
      {approveTarget && (
        <ApprovalModal
          affiliate={approveTarget}
          isApproving={isApproving}
          onConfirm={handleApprove}
          onClose={() => setApproveTarget(null)}
        />
      )}
    </div>
  );
};
