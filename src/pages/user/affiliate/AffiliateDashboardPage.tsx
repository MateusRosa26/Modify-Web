import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAffiliateProfile } from '@hooks/referral/use-affiliate-profile';
import { useAffiliateDashboardStats } from '@hooks/referral/use-affiliate-dashboard-stats';
import { useAffiliateCommissions } from '@hooks/referral/use-affiliate-commissions';
import { BASE_URL } from '@config/seo';
import { SignupScreen } from '@components/affiliate/SignupScreen';
import { SignupSuccessScreen } from '@components/affiliate/SignupSuccessScreen';
import { PendingScreen } from '@components/affiliate/PendingScreen';
import { RejectedScreen } from '@components/affiliate/RejectedScreen';
import { SuspendedScreen } from '@components/affiliate/SuspendedScreen';
import s from './AffiliateDashboardPage.module.css';

const formatBRL = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('pt-BR');

type CommissionStatus = 'pending' | 'available' | 'paid' | 'cancelled';

const statusLabel: Record<CommissionStatus, string> = {
  pending: 'Pendente',
  available: 'Disponível',
  paid: 'Pago',
  cancelled: 'Cancelado',
};

const statusBadgeClass: Record<CommissionStatus, string> = {
  pending: s.badgePending,
  available: s.badgeAvailable,
  paid: s.badgePaid,
  cancelled: s.badgeCancelled,
};

export const AffiliateDashboardPage: React.FC = () => {
  const { profile, isLoading: profileLoading, isApproved, tiers, signup, isSigningUp } = useAffiliateProfile();
  const { stats, isLoading: statsLoading } = useAffiliateDashboardStats();
  const { commissions, isLoading: commissionsLoading } = useAffiliateCommissions({ limit: 10 });

  const [copied, setCopied] = useState(false);
  const [justSignedUp, setJustSignedUp] = useState(false);
  const [signupError, setSignupError] = useState('');

  if (profileLoading) {
    return (
      <div className={s.page}>
        <div className={s.container}>
          <div className={s.loading}><p>Carregando...</p></div>
        </div>
      </div>
    );
  }

  const handleSignup = async () => {
    setSignupError('');
    try {
      await signup({});
      setJustSignedUp(true);
    } catch (err) {
      setSignupError(err instanceof Error ? err.message : 'Erro ao cadastrar');
    }
  };

  /* Non-approved states */
  if (!isApproved) {
    let content: React.ReactNode;

    if (justSignedUp) {
      content = <SignupSuccessScreen />;
    } else if (!profile) {
      content = (
        <SignupScreen
          tiers={tiers}
          onSignup={handleSignup}
          isSigningUp={isSigningUp}
          error={signupError}
        />
      );
    } else if (profile.status === 'pending') {
      content = <PendingScreen createdAt={profile.created_at} />;
    } else if (profile.status === 'rejected') {
      content = <RejectedScreen />;
    } else if (profile.status === 'suspended') {
      content = <SuspendedScreen />;
    } else {
      content = <PendingScreen createdAt={profile.created_at} />;
    }

    return (
      <div className={s.page}>
        <div className={s.container}>
          <div className={s.header}>
            <h1 className={s.title}>Painel do Afiliado</h1>
          </div>
          {content}
        </div>
      </div>
    );
  }

  /* Approved: full dashboard */
  const referralCode = profile?.referral_code ?? '';
  const referralLink = `${BASE_URL}?ref=${referralCode}`;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(referralCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  };

  const handleShare = async () => {
    const shareData = {
      title: 'Modify — Moda independente brasileira',
      text: `Use meu código ${referralCode} e descubra a Modify!`,
      url: referralLink,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        await navigator.clipboard.writeText(referralLink).catch(() => undefined);
      }
    } else {
      await navigator.clipboard.writeText(referralLink).catch(() => undefined);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const progressPercent =
    stats?.nextTierMinSales && stats.nextTierMinSales > 0
      ? Math.min(100, Math.round(((stats.totalSalesCount ?? 0) / stats.nextTierMinSales) * 100))
      : 100;

  return (
    <div className={s.page}>
      <div className={s.container}>
        {/* Header */}
        <div className={s.header}>
          <h1 className={s.title}>Painel do Afiliado</h1>
          <Link to="/user/affiliate/settings" className={s.settingsLink}>
            Configurações
          </Link>
        </div>

        {/* Share Card */}
        <div className={s.shareCard}>
          <p className={s.shareLabel}>Seu link de afiliado</p>
          <div className={s.shareRow}>
            <div className={s.linkDisplay}>{referralLink}</div>
            <button onClick={handleCopyCode} className={s.btnCopy}>
              {copied ? 'Copiado!' : 'Copiar código'}
            </button>
            <button onClick={handleShare} className={s.btnShare}>
              Compartilhar
            </button>
          </div>
          <p className={s.shareHint}>
            Compartilhe e ganhe comissão a cada compra!
          </p>
          <p className={s.shareCode}>
            Código: <span>{referralCode}</span>
          </p>
        </div>

        {/* Stats Grid */}
        <div className={s.statsGrid}>
          <div className={s.statCard}>
            <p className={s.statLabel}>Saldo disponível</p>
            {statsLoading ? (
              <div className={s.skeletonValue} />
            ) : (
              <p className={s.statValueGreen}>{formatBRL(stats?.balance ?? 0)}</p>
            )}
          </div>

          <div className={s.statCard}>
            <p className={s.statLabel}>Saldo pendente</p>
            {statsLoading ? (
              <div className={s.skeletonValue} />
            ) : (
              <p className={s.statValuePeach}>{formatBRL(stats?.pendingBalance ?? 0)}</p>
            )}
          </div>

          <div className={s.statCard}>
            <p className={s.statLabel}>Vendas este mês</p>
            {statsLoading ? (
              <div className={s.skeletonValue} />
            ) : (
              <p className={s.statValue}>{stats?.monthlySales ?? 0}</p>
            )}
          </div>

          <div className={s.statCard}>
            <div className={s.tierHeader}>
              <p className={s.statLabel}>Nível</p>
              <span className={s.tierPercent}>{stats?.commissionPercent ?? 0}% comissão</span>
            </div>
            {statsLoading ? (
              <div className={s.skeletonValue} />
            ) : (
              <>
                <p className={s.statValue}>{stats?.tierName ?? '—'}</p>
                {stats?.nextTierName && stats.nextTierMinSales ? (
                  <div className={s.tierProgress}>
                    <div className={s.tierProgressText}>
                      <span>{stats.totalSalesCount ?? 0} / {stats.nextTierMinSales} vendas para {stats.nextTierName}</span>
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
                  <p className={s.tierMax}>Você está no tier máximo!</p>
                )}
              </>
            )}
          </div>
        </div>

        {/* Recent Commissions */}
        <div className={s.commissionsCard}>
          <div className={s.commissionsHeader}>
            <h2 className={s.commissionsTitle}>Comissões recentes</h2>
          </div>

          {commissionsLoading ? (
            <div className={s.commissionsLoading}>
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className={s.skeletonSmall} />
              ))}
            </div>
          ) : commissions && commissions.length > 0 ? (
            <div className={s.tableWrapper}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th>Pedido</th>
                    <th>Data</th>
                    <th>Valor base</th>
                    <th>Comissão</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {commissions.map((c) => (
                    <tr key={c.id}>
                      <td data-label="Pedido" className={s.cellBold}>
                        {c.order_number ?? c.order_id.slice(0, 8).toUpperCase()}
                      </td>
                      <td data-label="Data">
                        {formatDate(c.created_at)}
                      </td>
                      <td data-label="Valor base">
                        {formatBRL(c.order_amount)}
                      </td>
                      <td data-label="Comissão" className={s.cellBold}>
                        {formatBRL(c.commission_amount)}
                        <span className={s.cellPercent}>
                          ({c.commission_percent}%)
                        </span>
                      </td>
                      <td data-label="Status">
                        <span className={statusBadgeClass[c.status as CommissionStatus] ?? s.badge}>
                          {statusLabel[c.status as CommissionStatus] ?? c.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={s.emptyState}>
              <p className={s.emptyText}>Nenhuma comissão encontrada ainda.</p>
              <p className={s.emptySubtext}>
                Compartilhe seu link e comece a ganhar comissões!
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
