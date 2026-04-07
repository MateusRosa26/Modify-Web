import React, { useState } from 'react';
import { useReferralProgress } from '@hooks/referral/use-referral-progress';
import type { MilestoneProgress } from '@hooks/referral/use-referral-progress';
import { BASE_URL } from '@config/seo';

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('pt-BR');

export const ReferralProgressPage: React.FC = () => {
  const { progress, isLoading, isReferrer } = useReferralProgress();

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCoupon, setCopiedCoupon] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <p className="text-gray-500">Carregando...</p>
      </div>
    );
  }

  if (!isReferrer || !progress) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-xl border border-gray-200 p-10 shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-gray-100">
            <svg className="h-7 w-7 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Programa de Indicacoes</h2>
          <p className="text-sm text-gray-500 max-w-md mx-auto">
            Faca sua primeira compra para participar do programa de indicacoes!
          </p>
        </div>
      </div>
    );
  }

  const { referralCode, totalReferrals, milestones } = progress;
  const referralLink = `${BASE_URL}?ref=${referralCode}`;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(referralCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // silently fail
    }
  };

  const handleShare = async () => {
    const shareData = {
      title: 'Modify — Moda independente brasileira',
      text: `Use meu codigo ${referralCode} e ganhe desconto na Modify!`,
      url: referralLink,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        await navigator.clipboard.writeText(referralLink).catch(() => undefined);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      }
    } else {
      await navigator.clipboard.writeText(referralLink).catch(() => undefined);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleCopyCoupon = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCoupon(code);
      setTimeout(() => setCopiedCoupon(null), 2000);
    } catch {
      // silently fail
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      {/* Header */}
      <h1 className="text-2xl font-semibold text-gray-900 mb-8">Minhas Indicacoes</h1>

      {/* Share Card */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm mb-6">
        <h2 className="text-base font-semibold text-gray-900 mb-4">Seu link de indicacao</h2>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-4 py-2.5 overflow-hidden">
            <p className="font-mono text-sm text-gray-700 truncate">{referralLink}</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={handleCopyCode}
              className="px-4 py-2.5 rounded-lg border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 active:bg-gray-100 transition-colors whitespace-nowrap"
            >
              {copiedCode ? 'Copiado!' : 'Copiar codigo'}
            </button>
            <button
              onClick={handleShare}
              className="px-4 py-2.5 rounded-lg text-sm font-medium text-white transition-colors whitespace-nowrap"
              style={{ backgroundColor: '#e6a57e' }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#d9956e')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#e6a57e')}
            >
              {copiedLink ? 'Link copiado!' : 'Compartilhar'}
            </button>
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-400">
          Codigo: <span className="font-mono font-medium text-gray-600">{referralCode}</span>
        </p>
      </div>

      {/* Stats Card */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm mb-6">
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
          Indicacoes convertidas
        </p>
        <p className="text-2xl font-bold text-gray-900">
          {totalReferrals}
          <span className="text-sm font-normal text-gray-500 ml-2">
            {totalReferrals === 1 ? 'indicacao' : 'indicacoes'}
          </span>
        </p>
      </div>

      {/* Milestone Progress */}
      <div className="space-y-4">
        <h2 className="text-base font-semibold text-gray-900">Metas e recompensas</h2>

        {milestones.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm text-center">
            <p className="text-sm text-gray-400">Nenhuma meta disponivel no momento.</p>
          </div>
        ) : (
          milestones.map((milestone) => (
            <MilestoneCard
              key={milestone.id}
              milestone={milestone}
              totalReferrals={totalReferrals}
              copiedCoupon={copiedCoupon}
              onCopyCoupon={handleCopyCoupon}
            />
          ))
        )}
      </div>
    </div>
  );
};

/* ─── Milestone Card ─── */

interface MilestoneCardProps {
  milestone: MilestoneProgress;
  totalReferrals: number;
  copiedCoupon: string | null;
  onCopyCoupon: (code: string) => void;
}

const MilestoneCard: React.FC<MilestoneCardProps> = ({
  milestone,
  totalReferrals,
  copiedCoupon,
  onCopyCoupon,
}) => {
  const { required_referrals, reward_discount_percent, reached, coupon_code, coupon_valid_until } =
    milestone;

  const progressPercent = Math.min((totalReferrals / required_referrals) * 100, 100);

  return (
    <div
      className={`bg-white rounded-xl border shadow-sm p-5 transition-opacity ${
        reached ? 'border-gray-200' : 'border-gray-100 opacity-75'
      }`}
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <p className="text-sm font-semibold text-gray-900">
            {required_referrals} {required_referrals === 1 ? 'indicacao' : 'indicacoes'}
          </p>
          <p className="text-xs text-gray-500 mt-0.5">
            Recompensa: <span className="font-medium" style={{ color: '#e6a57e' }}>{reward_discount_percent}% de desconto</span>
          </p>
        </div>

        {reached && (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
            Conquistado
          </span>
        )}
      </div>

      {reached ? (
        coupon_code ? (
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-gray-500 mb-1">Seu cupom de desconto</p>
                <p className="font-mono text-lg font-bold text-gray-900 truncate">{coupon_code}</p>
                {coupon_valid_until && (
                  <p className="text-xs text-gray-400 mt-1">
                    Valido ate {formatDate(coupon_valid_until)}
                  </p>
                )}
              </div>
              <button
                onClick={() => onCopyCoupon(coupon_code)}
                className="shrink-0 px-3 py-2 rounded-lg border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 active:bg-gray-100 transition-colors"
              >
                {copiedCoupon === coupon_code ? 'Copiado!' : 'Copiar'}
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-gray-50 rounded-lg p-4 flex items-center gap-2">
            <svg className="h-4 w-4 text-gray-400 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <p className="text-sm text-gray-500">Cupom sendo gerado...</p>
          </div>
        )
      ) : (
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-xs text-gray-500">
              {totalReferrals}/{required_referrals} indicacoes
            </p>
            <p className="text-xs text-gray-400">{Math.round(progressPercent)}%</p>
          </div>
          <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${progressPercent}%`,
                backgroundColor: '#e6a57e',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
