import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAffiliateProfile } from '@hooks/referral/use-affiliate-profile';
import { useAffiliateDashboardStats } from '@hooks/referral/use-affiliate-dashboard-stats';
import { useAffiliateWithdrawals } from '@hooks/referral/use-affiliate-withdrawals';

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('pt-BR');

const MIN_WITHDRAWAL = 50;

const statusConfig = {
  requested: { label: 'Solicitado', classes: 'bg-yellow-100 text-yellow-800' },
  approved: { label: 'Aprovado', classes: 'bg-blue-100 text-blue-800' },
  paid: { label: 'Pago', classes: 'bg-green-100 text-green-800' },
  rejected: { label: 'Rejeitado', classes: 'bg-red-100 text-red-800' },
} as const;

export const AffiliateSettingsPage = () => {
  const navigate = useNavigate();
  const { profile, isLoading, isApproved, updatePixKey, isUpdatingPixKey } = useAffiliateProfile();
  const { stats } = useAffiliateDashboardStats();
  const { withdrawals, isLoading: isLoadingWithdrawals, requestWithdrawal, isRequesting, requestError } =
    useAffiliateWithdrawals();

  // PIX key state
  const [pixKeyInput, setPixKeyInput] = useState(profile?.pix_key ?? '');
  const [pixKeySaved, setPixKeySaved] = useState(false);

  // Withdrawal modal state
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  // Redirect non-approved affiliates
  useEffect(() => {
    if (!isLoading && !isApproved) {
      navigate('/user/affiliate/signup', { replace: true });
    }
  }, [isLoading, isApproved, navigate]);

  if (!isLoading && !isApproved) {
    return null;
  }

  const balance = profile?.balance ?? 0;
  const pixKey = profile?.pix_key ?? '';

  // --- PIX key handlers ---
  const handleSavePixKey = async () => {
    await updatePixKey({ pixKey: pixKeyInput });
    setPixKeySaved(true);
    setTimeout(() => setPixKeySaved(false), 3000);
  };

  // --- Withdrawal handlers ---
  const openWithdrawModal = () => {
    setWithdrawAmount(balance.toFixed(2).replace('.', ','));
    setWithdrawError(null);
    setShowWithdrawModal(true);
  };

  const closeWithdrawModal = () => {
    setShowWithdrawModal(false);
    setWithdrawError(null);
  };

  const parseAmount = (raw: string): number => {
    // Accept both comma and dot as decimal separator
    return parseFloat(raw.replace(',', '.'));
  };

  const handleConfirmWithdrawal = async () => {
    setWithdrawError(null);
    const amount = parseAmount(withdrawAmount);

    if (isNaN(amount)) {
      setWithdrawError('Valor inválido.');
      return;
    }
    if (amount < MIN_WITHDRAWAL) {
      setWithdrawError(`Valor mínimo para saque: ${formatCurrency(MIN_WITHDRAWAL)}`);
      return;
    }
    if (amount > balance) {
      setWithdrawError('Valor superior ao saldo disponível.');
      return;
    }
    if (!pixKey) {
      setWithdrawError('Cadastre uma chave PIX antes de solicitar o saque.');
      return;
    }

    try {
      await requestWithdrawal({ amount, pixKey });
      closeWithdrawModal();
    } catch {
      // requestError is exposed by the hook; we show it below
    }
  };

  // --- Tier progress ---
  const tierName = stats?.tierName ?? null;
  const commissionPercent = stats?.commissionPercent ?? null;
  const nextTierName = stats?.nextTierName ?? null;
  const nextTierMinSales = stats?.nextTierMinSales ?? null;
  const totalSalesCount = stats?.totalSalesCount ?? 0;

  const progressPercent =
    nextTierMinSales && nextTierMinSales > 0
      ? Math.min(100, Math.round((totalSalesCount / nextTierMinSales) * 100))
      : 100;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-8">

        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Configurações</h1>

          <Link
            to="/user/affiliate"
            className="text-sm font-medium text-[#e6a57e] hover:text-[#d4926a] transition-colors"
          >
            ← Voltar ao painel
          </Link>
        </div>

        {/* PIX Key Section */}
        <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-800">Chave PIX</h2>
          <p className="text-sm text-gray-500">
            Sua chave PIX é utilizada para receber saques de comissão.
          </p>
          {!pixKey && (
            <div style={{ margin: '0 0 1.5rem', padding: '1rem', background: '#fef3c7', border: '2px solid #f59e0b', borderRadius: 8 }}>
              <p style={{ fontWeight: 600, color: '#92400e', marginBottom: '0.25rem' }}>Chave PIX não configurada</p>
              <p style={{ fontSize: '0.875rem', color: '#92400e' }}>
                Configure sua chave PIX abaixo para poder solicitar saques de suas comissões.
              </p>
            </div>
          )}
          <div className="flex gap-3 items-start">
            <input
              type="text"
              value={pixKeyInput}
              onChange={(e) => setPixKeyInput(e.target.value)}
              placeholder="CPF, e-mail, telefone ou chave aleatória"
              className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#e6a57e] focus:border-transparent"
            />
            <button
              onClick={handleSavePixKey}
              disabled={isUpdatingPixKey || pixKeyInput.trim() === ''}
              className="px-5 py-2 rounded-lg bg-[#e6a57e] text-white text-sm font-medium hover:bg-[#d4926a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {isUpdatingPixKey ? 'Salvando...' : pixKeySaved ? 'Salvo!' : 'Salvar'}
            </button>
          </div>
        </section>

        {/* Withdrawals Section */}
        <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-6">
          <h2 className="text-lg font-semibold text-gray-800">Saques</h2>

          {/* Balance + request button */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 bg-gray-50 rounded-xl">
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wide">Saldo disponível</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(balance)}</p>
            </div>
            <div className="space-y-1">
              <button
                onClick={openWithdrawModal}
                disabled={balance < MIN_WITHDRAWAL}
                className="w-full sm:w-auto px-6 py-2 rounded-lg bg-[#e6a57e] text-white text-sm font-medium hover:bg-[#d4926a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Solicitar saque
              </button>
              {balance < MIN_WITHDRAWAL && (
                <p className="text-xs text-gray-400 text-center sm:text-right">
                  Mínimo para saque: {formatCurrency(MIN_WITHDRAWAL)}
                </p>
              )}
            </div>
          </div>

          {/* Withdrawals history */}
          {isLoadingWithdrawals ? (
            <p className="text-sm text-gray-400">Carregando histórico...</p>
          ) : withdrawals.length === 0 ? (
            <p className="text-sm text-gray-400">Nenhum saque solicitado ainda.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left py-2 pr-4 font-medium text-gray-500">Data</th>
                    <th className="text-left py-2 pr-4 font-medium text-gray-500">Valor</th>
                    <th className="text-left py-2 pr-4 font-medium text-gray-500">PIX</th>
                    <th className="text-left py-2 font-medium text-gray-500">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {withdrawals.map((w) => {
                    const cfg = statusConfig[w.status];
                    return (
                      <tr key={w.id}>
                        <td className="py-3 pr-4 text-gray-600 whitespace-nowrap">
                          {formatDate(w.requested_at)}
                        </td>
                        <td className="py-3 pr-4 text-gray-800 font-medium whitespace-nowrap">
                          {formatCurrency(w.amount)}
                        </td>
                        <td className="py-3 pr-4 text-gray-500 truncate max-w-[140px]" title={w.pix_key}>
                          {w.pix_key}
                        </td>
                        <td className="py-3">
                          <div>
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${cfg.classes}`}
                            >
                              {cfg.label}
                            </span>
                            {w.status === 'rejected' && w.rejection_reason && (
                              <p className="mt-1 text-xs text-red-500">{w.rejection_reason}</p>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Tier Progress Section */}
        {stats && (
          <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
            <h2 className="text-lg font-semibold text-gray-800">Nível de afiliado</h2>


            {/* Current tier badge */}
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#e6a57e] text-white text-sm font-semibold">
                {tierName ?? 'Bronze'}
                {commissionPercent !== null && (
                  <span className="opacity-80">· {commissionPercent}% comissão</span>
                )}
              </span>
            </div>

            {nextTierName && nextTierMinSales ? (
              <div className="space-y-2">
                <div className="flex justify-between text-sm text-gray-500">
                  <span>
                    {totalSalesCount} / {nextTierMinSales} vendas para <strong>{nextTierName}</strong>
                  </span>
                  <span>{progressPercent}%</span>
                </div>
                <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#e6a57e] rounded-full transition-all duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="text-sm text-[#e6a57e] font-medium">
                Você está no tier máximo!
              </p>
            )}
          </section>
        )}
      </div>

      {/* Withdrawal Modal */}
      {showWithdrawModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Overlay */}
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={closeWithdrawModal}
          />

          {/* Modal card */}
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-xl p-6 space-y-5">
            <h3 className="text-lg font-semibold text-gray-900">Solicitar saque</h3>

            <div className="space-y-4">
              {/* Amount input */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Valor (R$)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#e6a57e] focus:border-transparent"
                />
                <p className="mt-1 text-xs text-gray-400">
                  Saldo disponível: {formatCurrency(balance)}
                </p>
              </div>

              {/* PIX key (readonly) */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Chave PIX
                </label>
                <input
                  type="text"
                  value={pixKey}
                  readOnly
                  className="w-full rounded-lg border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-500 cursor-not-allowed"
                />
                {!pixKey && (
                  <p className="mt-1 text-xs text-red-500">
                    Cadastre uma chave PIX na seção acima antes de sacar.
                  </p>
                )}
              </div>

              {/* Validation error */}
              {(withdrawError || requestError) && (
                <p className="text-sm text-red-500">
                  {withdrawError ?? (requestError as Error)?.message ?? 'Erro ao solicitar saque.'}
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-3 justify-end pt-2">
              <button
                onClick={closeWithdrawModal}
                disabled={isRequesting}
                className="px-5 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmWithdrawal}
                disabled={isRequesting || !pixKey}
                className="px-5 py-2 rounded-lg bg-[#e6a57e] text-white text-sm font-medium hover:bg-[#d4926a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isRequesting ? 'Processando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
