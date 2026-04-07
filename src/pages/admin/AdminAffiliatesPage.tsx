import React, { useState, useCallback } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ROUTES } from '@constants/routes';
import { useAdminAffiliates } from '@hooks/admin/use-admin-affiliates';
import type { AdminAffiliate } from '@hooks/admin/use-admin-affiliates';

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
  { label: string; classes: string }
> = {
  pending: {
    label: 'Pendente',
    classes: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  },
  approved: {
    label: 'Aprovado',
    classes: 'bg-green-100 text-green-800 border-green-300',
  },
  rejected: {
    label: 'Rejeitado',
    classes: 'bg-red-100 text-red-800 border-red-300',
  },
  suspended: {
    label: 'Suspenso',
    classes: 'bg-gray-100 text-gray-600 border-gray-300',
  },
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
        <h2 className="mb-1 text-lg font-semibold text-gray-900">
          Aprovar afiliado
        </h2>
        <p className="mb-4 text-sm text-gray-500">
          {affiliate.user_name ?? affiliate.user_email ?? affiliate.id}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="approve-code"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Codigo personalizado{' '}
              <span className="font-normal text-gray-400">(opcional)</span>
            </label>
            <input
              id="approve-code"
              type="text"
              value={customCode}
              onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
              placeholder={affiliate.referral_code}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-[#e6a57e] focus:outline-none focus:ring-1 focus:ring-[#e6a57e]"
            />
          </div>

          <div>
            <label
              htmlFor="approve-commission"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Comissao %{' '}
              <span className="font-normal text-gray-400">(opcional)</span>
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
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-[#e6a57e] focus:outline-none focus:ring-1 focus:ring-[#e6a57e]"
            />
          </div>

          <div>
            <label
              htmlFor="approve-discount"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Desconto comprador %{' '}
              <span className="font-normal text-gray-400">(opcional)</span>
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
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-[#e6a57e] focus:outline-none focus:ring-1 focus:ring-[#e6a57e]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isApproving}
              className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isApproving}
              className="rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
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
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Helmet>
        <title>Afiliados — Admin | Modify</title>
      </Helmet>

      {/* Breadcrumb */}
      <nav className="mb-4 text-sm text-gray-500" aria-label="Navegacao">
        <Link
          to={ROUTES.ADMIN_DASHBOARD}
          className="hover:text-[#e6a57e] transition-colors"
        >
          Admin
        </Link>
        <span className="mx-1">/</span>
        <span className="text-gray-900 font-medium">Afiliados</span>
      </nav>

      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">
          Gestao de afiliados
        </h1>
        <div className="flex gap-3">
          <Link
            to={ROUTES.ADMIN_AFFILIATES_WITHDRAWALS}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Saques
          </Link>
          <Link
            to={ROUTES.ADMIN_AFFILIATES_TIERS}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Tiers e Metas
          </Link>
        </div>
      </div>

      {/* Status filter buttons */}
      <div className="mb-6 flex flex-wrap gap-2">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setStatusFilter(f.value)}
            className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
              statusFilter === f.value
                ? 'border-[#e6a57e] bg-[#e6a57e] text-white'
                : 'border-gray-300 bg-white text-gray-600 hover:border-[#e6a57e] hover:text-[#e6a57e]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Loading */}
      {isLoading && (
        <p className="py-12 text-center text-gray-500">
          Carregando afiliados...
        </p>
      )}

      {/* Error */}
      {error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Erro ao carregar afiliados: {String(error)}
        </div>
      )}

      {/* Table */}
      {!isLoading && !error && (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
          {affiliates.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <p className="text-lg font-medium">Nenhum afiliado encontrado</p>
              <p className="mt-1 text-sm">
                {statusFilter !== 'all'
                  ? 'Tente outro filtro de status.'
                  : 'Ainda nao ha cadastros de afiliados.'}
              </p>
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold text-gray-700">
                    Nome
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold text-gray-700">
                    Email
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold text-gray-700">
                    Tipo
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold text-gray-700">
                    Codigo
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold text-gray-700 text-right">
                    Vendas
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold text-gray-700 text-right">
                    Saldo
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold text-gray-700 text-center">
                    Status
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold text-gray-700 text-center">
                    Acoes
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {affiliates.map((a) => {
                  const badge = STATUS_BADGE[a.status];
                  return (
                    <tr key={a.id} className="hover:bg-gray-50 transition-colors">
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-900">
                        {a.user_name ?? '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                        {a.user_email ?? '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-600 capitalize">
                        {a.type === 'affiliate' ? 'Afiliado' : 'Indicador'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <code className="rounded bg-gray-100 px-2 py-0.5 text-xs font-mono text-gray-700">
                          {a.referral_code}
                        </code>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-gray-600">
                        <span title={currencyFmt.format(a.total_sales_amount)}>
                          {a.total_sales_count}
                        </span>
                        <span className="ml-1 text-xs text-gray-400">
                          ({currencyFmt.format(a.total_sales_amount)})
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-gray-600">
                        {currencyFmt.format(a.balance)}
                        {a.pending_balance > 0 && (
                          <span className="ml-1 text-xs text-yellow-600">
                            +{currencyFmt.format(a.pending_balance)} pendente
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        <span
                          className={`inline-block rounded-full border px-3 py-0.5 text-xs font-medium ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-2">
                          {a.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() => setApproveTarget(a)}
                                disabled={isMutating}
                                className="rounded bg-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
                              >
                                Aprovar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReject(a.id)}
                                disabled={isMutating}
                                className="rounded bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50 transition-colors"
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
                              className="rounded border border-gray-300 px-3 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50 transition-colors"
                            >
                              Suspender
                            </button>
                          )}
                          {a.status === 'suspended' && (
                            <button
                              type="button"
                              onClick={() => setApproveTarget(a)}
                              disabled={isMutating}
                              className="rounded bg-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
                            >
                              Reativar
                            </button>
                          )}
                          {a.status === 'rejected' && (
                            <button
                              type="button"
                              onClick={() => setApproveTarget(a)}
                              disabled={isMutating}
                              className="rounded bg-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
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
