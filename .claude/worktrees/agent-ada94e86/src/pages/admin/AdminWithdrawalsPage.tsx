import React, { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ROUTES } from '@constants/routes';
import { FiChevronRight, FiCheck, FiX, FiAlertCircle } from 'react-icons/fi';
import { useAdminWithdrawals } from '@hooks/admin/use-admin-withdrawals';
import type { AdminWithdrawal } from '@hooks/admin/use-admin-withdrawals';

type StatusFilter = 'all' | 'requested' | 'paid' | 'rejected';

const FILTERS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'Todos' },
  { key: 'requested', label: 'Pendentes' },
  { key: 'paid', label: 'Pagos' },
  { key: 'rejected', label: 'Rejeitados' },
];

const STATUS_CONFIG: Record<
  AdminWithdrawal['status'],
  { label: string; classes: string }
> = {
  requested: {
    label: 'Pendente',
    classes: 'bg-yellow-100 text-yellow-800',
  },
  approved: {
    label: 'Aprovado',
    classes: 'bg-blue-100 text-blue-800',
  },
  paid: {
    label: 'Pago',
    classes: 'bg-green-100 text-green-800',
  },
  rejected: {
    label: 'Rejeitado',
    classes: 'bg-red-100 text-red-800',
  },
};

const currencyFmt = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('pt-BR');
}

export const AdminWithdrawalsPage: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const {
    withdrawals,
    isLoading,
    error,
    approveWithdrawal,
    isApproving,
    rejectWithdrawal,
    isRejecting,
  } = useAdminWithdrawals(statusFilter);

  const [confirmPayId, setConfirmPayId] = useState<string | null>(null);
  const [rejectModalId, setRejectModalId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const handleApprove = async () => {
    if (!confirmPayId) return;
    setActionError(null);
    try {
      await approveWithdrawal({ withdrawalId: confirmPayId });
      setConfirmPayId(null);
    } catch {
      setActionError('Erro ao aprovar saque. Tente novamente.');
    }
  };

  const handleReject = async () => {
    if (!rejectModalId || !rejectReason.trim()) return;
    setActionError(null);
    try {
      await rejectWithdrawal({
        withdrawalId: rejectModalId,
        reason: rejectReason.trim(),
      });
      setRejectModalId(null);
      setRejectReason('');
    } catch {
      setActionError('Erro ao rejeitar saque. Tente novamente.');
    }
  };

  const closeModals = () => {
    setConfirmPayId(null);
    setRejectModalId(null);
    setRejectReason('');
    setActionError(null);
  };

  return (
    <>
      <Helmet>
        <title>Saques de Afiliados | Admin — Modify</title>
      </Helmet>

      <div className="mx-auto max-w-6xl px-4 py-8">
        {/* Breadcrumb */}
        <nav className="mb-6 flex items-center gap-1 text-sm text-gray-500">
          <Link to={ROUTES.ADMIN_DASHBOARD} className="hover:text-[#e6a57e]">
            Admin
          </Link>
          <FiChevronRight className="h-3 w-3" />
          <span>Afiliados</span>
          <FiChevronRight className="h-3 w-3" />
          <span className="font-medium text-gray-900">Saques</span>
        </nav>

        <h1 className="mb-6 text-2xl font-bold text-gray-900">
          Saques de Afiliados
        </h1>

        {/* Status filter buttons */}
        <div className="mb-6 flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setStatusFilter(f.key)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                statusFilter === f.key
                  ? 'bg-[#e6a57e] text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Error state */}
        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <FiAlertCircle className="h-4 w-4 flex-shrink-0" />
            Erro ao carregar saques. Tente novamente.
          </div>
        )}

        {/* Loading state */}
        {isLoading && (
          <div className="flex items-center justify-center py-16">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-[#e6a57e]" />
          </div>
        )}

        {/* Empty state */}
        {!isLoading && !error && withdrawals.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-gray-300 py-16 text-center">
            <p className="text-lg font-medium text-gray-500">
              Nenhum saque encontrado
            </p>
            <p className="mt-1 text-sm text-gray-400">
              {statusFilter === 'all'
                ? 'Ainda nao ha solicitacoes de saque.'
                : 'Nenhum saque com esse status.'}
            </p>
          </div>
        )}

        {/* Table */}
        {!isLoading && withdrawals.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Afiliado
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Email
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Valor
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Chave PIX
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Data
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Status
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Acoes
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {withdrawals.map((w) => {
                  const status = STATUS_CONFIG[w.status];
                  return (
                    <tr key={w.id} className="hover:bg-gray-50">
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-900">
                        <div>{w.user_name || '—'}</div>
                        {w.referral_code && (
                          <div className="text-xs text-gray-400">
                            {w.referral_code}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">
                        {w.user_email || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-medium text-gray-900">
                        {currencyFmt.format(w.amount)}
                      </td>
                      <td className="max-w-[200px] truncate px-4 py-3 text-sm text-gray-600">
                        {w.pix_key}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">
                        {formatDate(w.requested_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${status.classes}`}
                        >
                          {status.label}
                        </span>
                        {w.status === 'rejected' && w.rejection_reason && (
                          <p className="mt-1 text-xs text-red-500">
                            {w.rejection_reason}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        {w.status === 'requested' && (
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => setConfirmPayId(w.id)}
                              className="inline-flex items-center gap-1 rounded-md bg-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-green-700 transition-colors disabled:opacity-50"
                              disabled={isApproving}
                            >
                              <FiCheck className="h-3 w-3" />
                              Pagar
                            </button>
                            <button
                              onClick={() => {
                                setRejectModalId(w.id);
                                setRejectReason('');
                                setActionError(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-md bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700 transition-colors disabled:opacity-50"
                              disabled={isRejecting}
                            >
                              <FiX className="h-3 w-3" />
                              Rejeitar
                            </button>
                          </div>
                        )}
                        {w.status !== 'requested' && (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirm payment dialog */}
      {confirmPayId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="mx-4 w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-gray-900">
              Confirmar pagamento
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              Tem certeza que deseja marcar este saque como pago? Esta acao nao
              pode ser desfeita.
            </p>
            {actionError && (
              <p className="mt-2 text-sm text-red-600">{actionError}</p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={closeModals}
                className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                disabled={isApproving}
              >
                Cancelar
              </button>
              <button
                onClick={handleApprove}
                className="rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 transition-colors disabled:opacity-50"
                disabled={isApproving}
              >
                {isApproving ? 'Processando...' : 'Confirmar pagamento'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rejection modal */}
      {rejectModalId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="mx-4 w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-gray-900">
              Rejeitar saque
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              Informe o motivo da rejeicao. O saldo sera devolvido ao afiliado.
            </p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Motivo da rejeicao..."
              rows={3}
              className="mt-3 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-[#e6a57e] focus:outline-none focus:ring-1 focus:ring-[#e6a57e]"
            />
            {actionError && (
              <p className="mt-2 text-sm text-red-600">{actionError}</p>
            )}
            <div className="mt-4 flex justify-end gap-3">
              <button
                onClick={closeModals}
                className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                disabled={isRejecting}
              >
                Cancelar
              </button>
              <button
                onClick={handleReject}
                className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors disabled:opacity-50"
                disabled={isRejecting || !rejectReason.trim()}
              >
                {isRejecting ? 'Processando...' : 'Confirmar rejeicao'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
