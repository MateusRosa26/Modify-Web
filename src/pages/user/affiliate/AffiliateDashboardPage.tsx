import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAffiliateProfile } from '@hooks/referral/use-affiliate-profile';
import { useAffiliateDashboardStats } from '@hooks/referral/use-affiliate-dashboard-stats';
import { useAffiliateCommissions } from '@hooks/referral/use-affiliate-commissions';
import { BASE_URL } from '@config/seo';

const formatBRL = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('pt-BR');

type CommissionStatus = 'pending' | 'available' | 'paid' | 'cancelled';

const statusLabel: Record<CommissionStatus, string> = {
  pending: 'Pendente',
  available: 'Disponivel',
  paid: 'Pago',
  cancelled: 'Cancelado',
};

const statusBadgeClass: Record<CommissionStatus, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  available: 'bg-green-100 text-green-800',
  paid: 'bg-blue-100 text-blue-800',
  cancelled: 'bg-red-100 text-red-800',
};

export const AffiliateDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { profile, isLoading: profileLoading, isApproved } = useAffiliateProfile();
  const { stats, isLoading: statsLoading } = useAffiliateDashboardStats();
  const { commissions, isLoading: commissionsLoading } = useAffiliateCommissions({ limit: 10 });

  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!profileLoading && !isApproved) {
      navigate('/user/affiliate/signup', { replace: true });
    }
  }, [profileLoading, isApproved, navigate]);

  if (profileLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <p className="text-gray-500">Carregando...</p>
      </div>
    );
  }

  if (!isApproved) {
    return null;
  }

  const referralCode = profile?.referral_code ?? '';
  const referralLink = `${BASE_URL}?ref=${referralCode}`;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(referralCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback: do nothing silently
    }
  };

  const handleShare = async () => {
    const shareData = {
      title: 'Modify — Moda independente brasileira',
      text: `Use meu codigo ${referralCode} e descubra a Modify!`,
      url: referralLink,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        // user cancelled or browser denied — fall back to clipboard
        await navigator.clipboard.writeText(referralLink).catch(() => undefined);
      }
    } else {
      await navigator.clipboard.writeText(referralLink).catch(() => undefined);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-semibold text-gray-900">Painel do Afiliado</h1>
        <Link
          to="/user/affiliate/settings"
          className="text-sm font-medium text-gray-600 hover:text-gray-900 underline underline-offset-2 transition-colors"
        >
          Configuracoes
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {/* Saldo disponivel */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
            Saldo disponivel
          </p>
          {statsLoading ? (
            <div className="h-7 w-24 bg-gray-100 rounded animate-pulse" />
          ) : (
            <p className="text-xl font-bold text-green-600">
              {formatBRL(stats?.balance ?? 0)}
            </p>
          )}
        </div>

        {/* Saldo pendente */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
            Saldo pendente
          </p>
          {statsLoading ? (
            <div className="h-7 w-24 bg-gray-100 rounded animate-pulse" />
          ) : (
            <p className="text-xl font-bold" style={{ color: '#e6a57e' }}>
              {formatBRL(stats?.pendingBalance ?? 0)}
            </p>
          )}
        </div>

        {/* Vendas este mes */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
            Vendas este mes
          </p>
          {statsLoading ? (
            <div className="h-7 w-16 bg-gray-100 rounded animate-pulse" />
          ) : (
            <p className="text-xl font-bold text-gray-900">
              {stats?.monthlySales ?? 0}
            </p>
          )}
        </div>

        {/* Tier */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
            Nivel
          </p>
          {statsLoading ? (
            <div className="h-7 w-20 bg-gray-100 rounded animate-pulse" />
          ) : (
            <>
              <p className="text-xl font-bold text-gray-900">
                {stats?.tierName ?? '—'}
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                {stats?.commissionPercent ?? 0}% de comissao
              </p>
              {stats?.nextTierName && (
                <p className="text-xs text-gray-400 mt-0.5">
                  Proximo: {stats.nextTierName} ({stats.nextTierMinSales} vendas)
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {/* Share Card */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm mb-8">
        <h2 className="text-base font-semibold text-gray-900 mb-4">Seu link de afiliado</h2>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-4 py-2.5 overflow-hidden">
            <p className="font-mono text-sm text-gray-700 truncate">{referralLink}</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={handleCopyCode}
              className="px-4 py-2.5 rounded-lg border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 active:bg-gray-100 transition-colors whitespace-nowrap"
            >
              {copied ? 'Copiado!' : 'Copiar codigo'}
            </button>
            <button
              onClick={handleShare}
              className="px-4 py-2.5 rounded-lg text-sm font-medium text-white transition-colors whitespace-nowrap"
              style={{ backgroundColor: '#e6a57e' }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#d9956e')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#e6a57e')}
            >
              Compartilhar
            </button>
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-500">
          Compartilhe seu link. Quando alguem se cadastrar e fizer a primeira compra, voce ganha comissao!
        </p>
        <p className="mt-1 text-xs text-gray-400">
          Codigo: <span className="font-mono font-medium text-gray-600">{referralCode}</span>
        </p>
      </div>

      {/* Recent Commissions */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-base font-semibold text-gray-900">Comissoes recentes</h2>
        </div>

        {commissionsLoading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />
            ))}
          </div>
        ) : commissions && commissions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-medium text-gray-500 uppercase tracking-wide bg-gray-50">
                  <th className="px-6 py-3">Pedido</th>
                  <th className="px-6 py-3">Data</th>
                  <th className="px-6 py-3">Valor base</th>
                  <th className="px-6 py-3">Comissao</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {commissions.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-3 font-medium text-gray-900">
                      {c.order_number ?? c.order_id.slice(0, 8).toUpperCase()}
                    </td>
                    <td className="px-6 py-3 text-gray-600">
                      {formatDate(c.created_at)}
                    </td>
                    <td className="px-6 py-3 text-gray-600">
                      {formatBRL(c.order_amount)}
                    </td>
                    <td className="px-6 py-3 font-medium text-gray-900">
                      {formatBRL(c.commission_amount)}
                      <span className="ml-1 text-xs text-gray-400">
                        ({c.commission_percent}%)
                      </span>
                    </td>
                    <td className="px-6 py-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusBadgeClass[c.status as CommissionStatus] ?? 'bg-gray-100 text-gray-700'}`}
                      >
                        {statusLabel[c.status as CommissionStatus] ?? c.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-6 py-12 text-center">
            <p className="text-gray-400 text-sm">Nenhuma comissao encontrada ainda.</p>
            <p className="text-gray-400 text-xs mt-1">
              Compartilhe seu link e comece a ganhar comissoes!
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
