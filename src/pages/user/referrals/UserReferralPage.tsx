import React, { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { useUserReferral } from '@hooks/referral/use-user-referral';
import { BASE_URL } from '@config/seo';

export const UserReferralPage: React.FC = () => {
  const { data, isLoading, error } = useUserReferral();
  const [copied, setCopied] = useState(false);

  if (isLoading) {
    return <div className="flex justify-center py-16"><span className="text-gray-400">Carregando...</span></div>;
  }

  if (error) {
    return <div className="mx-auto max-w-2xl px-4 py-8"><p className="text-red-600">Erro ao carregar dados de indicacao.</p></div>;
  }

  // Exclusive: if user is an approved affiliate, show redirect
  if (data?.isAffiliate) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Helmet><title>Indicacoes | Modify</title></Helmet>
        <h1 className="text-xl font-semibold text-gray-900 mb-4">Voce participa do Programa de Afiliados</h1>
        <p className="text-gray-600 mb-6">Como afiliado aprovado, suas comissoes sao gerenciadas no dashboard de afiliado.</p>
        <Link to="/user/affiliate" className="inline-block rounded-lg bg-[#e6a57e] px-6 py-3 text-sm font-medium text-white hover:bg-[#d4946d] transition-colors">
          Ir para Dashboard de Afiliado
        </Link>
      </div>
    );
  }

  const referralLink = data?.referralCode ? `${BASE_URL}?ref=${data.referralCode}` : '';

  const handleCopy = async () => {
    if (!referralLink) return;
    try {
      await navigator.clipboard.writeText(referralLink);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = referralLink;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <Helmet><title>Indicacoes | Modify</title></Helmet>

      <h1 className="text-2xl font-bold text-gray-900 mb-2">Indique e Ganhe</h1>
      <p className="text-gray-600 mb-8">Compartilhe seu link com amigos. Quando eles fizerem a primeira compra, voce ganha cupons de desconto!</p>

      {/* Share card */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 mb-6 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-700 mb-3">Seu link de indicacao</h2>
        <div className="flex items-center gap-3">
          <div className="flex-1 rounded-lg bg-gray-50 border border-gray-200 px-4 py-3 text-sm text-gray-700 font-mono truncate">
            {referralLink || 'Gerando...'}
          </div>
          <button
            onClick={handleCopy}
            className="shrink-0 rounded-lg bg-[#e6a57e] px-4 py-3 text-sm font-medium text-white hover:bg-[#d4946d] transition-colors"
          >
            {copied ? 'Copiado!' : 'Copiar'}
          </button>
        </div>
        {data?.referralCode && (
          <p className="mt-2 text-xs text-gray-400">Codigo: <span className="font-mono font-medium text-gray-600">{data.referralCode}</span></p>
        )}
      </div>

      {/* Stats */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 mb-6 shadow-sm">
        <p className="text-sm text-gray-500">Amigos que ja compraram</p>
        <p className="text-3xl font-bold text-gray-900">{data?.referralCount ?? 0}</p>
      </div>

      {/* Milestones */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-900">Metas de Indicacao</h2>
        {data?.milestones.map((m) => (
          <div key={m.id} className={`rounded-xl border p-5 shadow-sm transition-colors ${m.reached ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-white'}`}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <span className="text-sm font-medium text-gray-900">
                  {m.required_referrals} {m.required_referrals === 1 ? 'indicacao' : 'indicacoes'}
                </span>
                <span className="ml-2 text-sm text-gray-500">&rarr; cupom de {m.reward_discount_percent}%</span>
              </div>
              {m.reached && (
                <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
                  Conquistado!
                </span>
              )}
            </div>

            {/* Progress bar */}
            <div className="h-2 rounded-full bg-gray-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#e6a57e] transition-all"
                style={{ width: `${Math.min(100, ((data?.referralCount ?? 0) / m.required_referrals) * 100)}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-gray-400">{Math.min(data?.referralCount ?? 0, m.required_referrals)} de {m.required_referrals}</p>

            {/* Coupon info if earned */}
            {m.coupon_code && (
              <div className="mt-3 rounded-lg bg-white border border-green-200 px-4 py-2 flex items-center justify-between">
                <div>
                  <span className="text-xs text-gray-500">Cupom: </span>
                  <span className="font-mono font-medium text-gray-900">{m.coupon_code}</span>
                  {m.coupon_used && <span className="ml-2 text-xs text-gray-400">(usado)</span>}
                </div>
                {m.coupon_valid_until && !m.coupon_used && (
                  <span className="text-xs text-gray-400">
                    Valido ate {new Date(m.coupon_valid_until).toLocaleDateString('pt-BR')}
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
