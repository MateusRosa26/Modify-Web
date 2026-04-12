import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiClock, FiXCircle, FiAlertTriangle, FiDollarSign, FiUsers, FiTrendingUp } from 'react-icons/fi';
import { useAffiliateProfile } from '@hooks/referral/use-affiliate-profile';
import { useAffiliateDashboardStats } from '@hooks/referral/use-affiliate-dashboard-stats';
import { useAffiliateCommissions } from '@hooks/referral/use-affiliate-commissions';
import { BASE_URL } from '@config/seo';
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

/* ─── Pending Review Screen ─── */
const PendingScreen: React.FC<{ createdAt?: string }> = ({ createdAt }) => (
  <div className={s.statusScreen}>
    <div className={s.statusIconPending}>
      <FiClock />
    </div>
    <h2 className={s.statusTitle}>Cadastro em análise</h2>
    <p className={s.statusDescription}>
      Seu cadastro como afiliado está sendo analisado pela equipe Modify.
      Você receberá um e-mail assim que for aprovado.
    </p>
    <div className={s.statusCard}>
      <span className={s.statusBadgePending}>
        <FiClock size={14} /> Em análise
      </span>
      <div className={s.statusDetailRow}>
        <span className={s.statusDetailLabel}>Status</span>
        <span className={s.statusDetailValue}>Aguardando aprovação</span>
      </div>
      {createdAt && (
        <div className={s.statusDetailRow}>
          <span className={s.statusDetailLabel}>Data do cadastro</span>
          <span className={s.statusDetailValue}>{formatDate(createdAt)}</span>
        </div>
      )}
      <div className={s.statusDetailRow}>
        <span className={s.statusDetailLabel}>Prazo estimado</span>
        <span className={s.statusDetailValue}>Até 48h úteis</span>
      </div>
    </div>
    <p className={s.statusHint}>
      Enquanto isso, você pode explorar o marketplace e conhecer os produtos que poderá divulgar.
    </p>
  </div>
);

/* ─── Rejected Screen ─── */
const RejectedScreen: React.FC = () => (
  <div className={s.statusScreen}>
    <div className={s.statusIconRejected}>
      <FiXCircle />
    </div>
    <h2 className={s.statusTitle}>Cadastro não aprovado</h2>
    <p className={s.statusDescription}>
      Infelizmente seu cadastro não foi aprovado neste momento.
      Caso tenha dúvidas, entre em contato com nosso suporte.
    </p>
    <div className={s.statusCard}>
      <span className={s.statusBadgeRejected}>
        <FiXCircle size={14} /> Não aprovado
      </span>
      <div className={s.statusDetailRow}>
        <span className={s.statusDetailLabel}>Status</span>
        <span className={s.statusDetailValue}>Recusado</span>
      </div>
    </div>
    <Link to="/user/support/new" className={s.btnBack}>
      Falar com suporte
    </Link>
  </div>
);

/* ─── Suspended Screen ─── */
const SuspendedScreen: React.FC = () => (
  <div className={s.statusScreen}>
    <div className={s.statusIconSuspended}>
      <FiAlertTriangle />
    </div>
    <h2 className={s.statusTitle}>Conta suspensa</h2>
    <p className={s.statusDescription}>
      Sua conta de afiliado foi suspensa. Entre em contato com nosso suporte para mais informações.
    </p>
    <div className={s.statusCard}>
      <span className={s.statusBadgeSuspended}>
        <FiAlertTriangle size={14} /> Suspensa
      </span>
      <div className={s.statusDetailRow}>
        <span className={s.statusDetailLabel}>Status</span>
        <span className={s.statusDetailValue}>Suspensa</span>
      </div>
    </div>
    <Link to="/user/support/new" className={s.btnBack}>
      Falar com suporte
    </Link>
  </div>
);

/* ─── Signup Screen (no profile yet) ─── */
const SignupScreen: React.FC<{
  tiers: Array<{ id: string; name: string; commission_percent: number; min_sales_count: number }>;
  onSignup: () => void;
  isSigningUp: boolean;
  error: string;
}> = ({ tiers, onSignup, isSigningUp, error }) => (
  <div className={s.statusScreen}>
    <div className={s.statusIconSignup}>
      <FiDollarSign />
    </div>
    <h2 className={s.statusTitle}>Programa de Afiliados</h2>
    <p className={s.statusDescription}>
      Ganhe comissões indicando produtos da Modify para seus seguidores e amigos.
    </p>

    <div className={s.signupCard}>
      <div className={s.signupFeatures}>
        <div className={s.featureItem}>
          <div className={s.featureIcon}><FiDollarSign /></div>
          <p className={s.featureLabel}>Comissão por cada venda gerada</p>
        </div>
        <div className={s.featureItem}>
          <div className={s.featureIcon}><FiUsers /></div>
          <p className={s.featureLabel}>Link exclusivo para compartilhar</p>
        </div>
        <div className={s.featureItem}>
          <div className={s.featureIcon}><FiTrendingUp /></div>
          <p className={s.featureLabel}>Suba de nível e ganhe mais</p>
        </div>
      </div>

      {tiers.length > 0 && (
        <div className={s.tiersPreview}>
          <p className={s.tiersPreviewTitle}>Níveis de comissão</p>
          {tiers.map((tier) => (
            <div key={tier.id} className={s.tierRow}>
              <span className={s.tierName}>{tier.name}</span>
              <span className={s.tierDetail}>
                {tier.commission_percent}% — a partir de {tier.min_sales_count} vendas
              </span>
            </div>
          ))}
        </div>
      )}

      <button
        onClick={onSignup}
        disabled={isSigningUp}
        className={s.btnSignup}
      >
        {isSigningUp ? 'Enviando...' : 'Quero ser afiliado'}
      </button>
      {error && <p className={s.signupError}>{error}</p>}
      <p className={s.signupHint}>
        Sua chave PIX será solicitada após a aprovação do cadastro.
      </p>
    </div>
  </div>
);

/* ─── Success Screen (just signed up) ─── */
const SignupSuccessScreen: React.FC = () => (
  <div className={s.statusScreen}>
    <div className={s.statusIconPending}>
      <FiClock />
    </div>
    <h2 className={s.statusTitle}>Cadastro enviado!</h2>
    <p className={s.statusDescription}>
      Seu cadastro como afiliado foi enviado para análise. Você receberá um e-mail quando for aprovado.
    </p>
    <Link to="/user/personal-data" className={s.btnBack}>
      Voltar para minha conta
    </Link>
  </div>
);

/* ─── Main Component ─── */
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

  /* ─── Non-approved states ─── */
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

  /* ─── Approved: full dashboard ─── */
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

        {/* Stats Cards */}
        <div className={s.statsGrid}>
          <div className={s.statCard}>
            <p className={s.statLabel}>Saldo disponível</p>
            {statsLoading ? (
              <div className={s.skeletonValue} />
            ) : (
              <p className={s.statValueGreen}>
                {formatBRL(stats?.balance ?? 0)}
              </p>
            )}
          </div>

          <div className={s.statCard}>
            <p className={s.statLabel}>Saldo pendente</p>
            {statsLoading ? (
              <div className={s.skeletonValue} />
            ) : (
              <p className={s.statValuePeach}>
                {formatBRL(stats?.pendingBalance ?? 0)}
              </p>
            )}
          </div>

          <div className={s.statCard}>
            <p className={s.statLabel}>Vendas este mês</p>
            {statsLoading ? (
              <div className={s.skeletonValue} />
            ) : (
              <p className={s.statValue}>
                {stats?.monthlySales ?? 0}
              </p>
            )}
          </div>

          <div className={s.statCard}>
            <p className={s.statLabel}>Nível</p>
            {statsLoading ? (
              <div className={s.skeletonValue} />
            ) : (
              <>
                <p className={s.statValue}>
                  {stats?.tierName ?? '—'}
                </p>
                <p className={s.statSub}>
                  {stats?.commissionPercent ?? 0}% de comissão
                </p>
                {stats?.nextTierName && (
                  <p className={s.statSub}>
                    Próximo: {stats.nextTierName} ({stats.nextTierMinSales} vendas)
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        {/* Share Card */}
        <div className={s.shareCard}>
          <h2 className={s.shareTitle}>Seu link de afiliado</h2>
          <div className={s.shareRow}>
            <div className={s.linkDisplay}>{referralLink}</div>
            <div className={s.shareButtons}>
              <button onClick={handleCopyCode} className={s.btnCopy}>
                {copied ? 'Copiado!' : 'Copiar código'}
              </button>
              <button onClick={handleShare} className={s.btnShare}>
                Compartilhar
              </button>
            </div>
          </div>
          <p className={s.shareHint}>
            Compartilhe seu link. Quando alguém se cadastrar e fizer a primeira compra, você ganha comissão!
          </p>
          <p className={s.shareCode}>
            Código: <span>{referralCode}</span>
          </p>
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
