import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAffiliateProfile } from '@hooks/referral/use-affiliate-profile';
import { useAffiliateDashboardStats } from '@hooks/referral/use-affiliate-dashboard-stats';
import { useAffiliateWithdrawals } from '@hooks/referral/use-affiliate-withdrawals';
import s from './AffiliateSettingsPage.module.css';

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('pt-BR');

const MIN_WITHDRAWAL = 50;

const statusConfig = {
  requested: { label: 'Solicitado', className: s.badgeRequested },
  approved: { label: 'Aprovado', className: s.badgeApproved },
  paid: { label: 'Pago', className: s.badgePaid },
  rejected: { label: 'Rejeitado', className: s.badgeRejected },
} as const;

export const AffiliateSettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { profile, isLoading, isApproved, updatePixKey, isUpdatingPixKey } = useAffiliateProfile();
  const { stats } = useAffiliateDashboardStats();
  const { withdrawals, isLoading: isLoadingWithdrawals, requestWithdrawal, isRequesting, requestError } =
    useAffiliateWithdrawals();

  const [pixKeyInput, setPixKeyInput] = useState(profile?.pix_key ?? '');
  const [pixKeySaved, setPixKeySaved] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.pix_key && !pixKeyInput) {
      setPixKeyInput(profile.pix_key);
    }
  }, [profile?.pix_key]);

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

  const handleSavePixKey = async () => {
    await updatePixKey({ pixKey: pixKeyInput });
    setPixKeySaved(true);
    setTimeout(() => setPixKeySaved(false), 3000);
  };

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
      // requestError is exposed by the hook
    }
  };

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
    <div className={s.page}>
      <div className={s.container}>

        {/* Header */}
        <div className={s.header}>
          <h1 className={s.title}>Configurações</h1>
          <Link to="/user/affiliate" className={s.backLink}>
            ← Voltar ao painel
          </Link>
        </div>

        {/* PIX Key Section */}
        <section className={s.section}>
          <h2 className={s.sectionTitle}>Chave PIX</h2>
          <p className={s.sectionHint}>
            Sua chave PIX é utilizada para receber saques de comissão.
          </p>
          {!pixKey && (
            <div className={s.pixWarning}>
              <p className={s.pixWarningTitle}>Chave PIX não configurada</p>
              <p className={s.pixWarningText}>
                Configure sua chave PIX abaixo para poder solicitar saques de suas comissões.
              </p>
            </div>
          )}
          <div className={s.pixRow}>
            <input
              type="text"
              value={pixKeyInput}
              onChange={(e) => setPixKeyInput(e.target.value)}
              placeholder="CPF, e-mail, telefone ou chave aleatória"
              className={s.pixInput}
            />
            <button
              onClick={handleSavePixKey}
              disabled={isUpdatingPixKey || pixKeyInput.trim() === ''}
              className={s.btnPrimary}
            >
              {isUpdatingPixKey ? 'Salvando...' : pixKeySaved ? 'Salvo!' : 'Salvar'}
            </button>
          </div>
        </section>

        {/* Withdrawals Section */}
        <section className={s.section}>
          <h2 className={s.sectionTitle}>Saques</h2>

          <div className={s.balanceCard}>
            <div>
              <p className={s.balanceLabel}>Saldo disponível</p>
              <p className={s.balanceValue}>{formatCurrency(balance)}</p>
            </div>
            <div>
              <button
                onClick={openWithdrawModal}
                disabled={balance < MIN_WITHDRAWAL}
                className={s.btnPrimary}
              >
                Solicitar saque
              </button>
              {balance < MIN_WITHDRAWAL && (
                <p className={s.balanceHint}>
                  Mínimo para saque: {formatCurrency(MIN_WITHDRAWAL)}
                </p>
              )}
            </div>
          </div>

          {isLoadingWithdrawals ? (
            <p className={s.loadingText}>Carregando histórico...</p>
          ) : withdrawals.length === 0 ? (
            <p className={s.emptyText}>Nenhum saque solicitado ainda.</p>
          ) : (
            <div className={s.tableWrapper}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Valor</th>
                    <th>PIX</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {withdrawals.map((w) => {
                    const cfg = statusConfig[w.status];
                    return (
                      <tr key={w.id}>
                        <td className={s.cellMedium}>{formatDate(w.requested_at)}</td>
                        <td className={s.cellMedium}>{formatCurrency(w.amount)}</td>
                        <td className={s.cellTruncate} title={w.pix_key}>{w.pix_key}</td>
                        <td>
                          <div>
                            <span className={cfg.className}>{cfg.label}</span>
                            {w.status === 'rejected' && w.rejection_reason && (
                              <p className={s.rejectionReason}>{w.rejection_reason}</p>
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
          <section className={s.section}>
            <h2 className={s.sectionTitle}>Nível de afiliado</h2>

            <div>
              <span className={s.tierBadge}>
                {tierName ?? 'Bronze'}
                {commissionPercent !== null && (
                  <span className={s.tierBadgePercent}>· {commissionPercent}% comissão</span>
                )}
              </span>
            </div>

            {nextTierName && nextTierMinSales ? (
              <div className={s.tierProgressWrapper}>
                <div className={s.tierProgressText}>
                  <span>
                    {totalSalesCount} / {nextTierMinSales} vendas para <strong>{nextTierName}</strong>
                  </span>
                  <span>{progressPercent}%</span>
                </div>
                <div className={s.tierProgressBar}>
                  <div
                    className={s.tierProgressFill}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className={s.tierMax}>
                Você está no tier máximo!
              </p>
            )}
          </section>
        )}
      </div>

      {/* Withdrawal Modal */}
      {showWithdrawModal && (
        <div className={s.overlay}>
          <div className={s.overlayBackdrop} onClick={closeWithdrawModal} />

          <div className={s.modal}>
            <h3 className={s.modalTitle}>Solicitar saque</h3>

            <div className={s.modalFields}>
              <div>
                <label className={s.fieldLabel}>Valor (R$)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className={s.fieldInput}
                />
                <p className={s.fieldHint}>
                  Saldo disponível: {formatCurrency(balance)}
                </p>
              </div>

              <div>
                <label className={s.fieldLabel}>Chave PIX</label>
                <input
                  type="text"
                  value={pixKey}
                  readOnly
                  className={s.fieldInputReadonly}
                />
                {!pixKey && (
                  <p className={s.fieldError}>
                    Cadastre uma chave PIX na seção acima antes de sacar.
                  </p>
                )}
              </div>

              {(withdrawError || requestError) && (
                <p className={s.errorText}>
                  {withdrawError ?? (requestError as Error)?.message ?? 'Erro ao solicitar saque.'}
                </p>
              )}
            </div>

            <div className={s.modalActions}>
              <button
                onClick={closeWithdrawModal}
                disabled={isRequesting}
                className={s.btnCancel}
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmWithdrawal}
                disabled={isRequesting || !pixKey}
                className={s.btnPrimary}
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
