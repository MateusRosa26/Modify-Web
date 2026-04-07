import React, { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { useUserReferral } from '@hooks/referral/use-user-referral';
import { BASE_URL } from '@config/seo';
import s from './UserReferralPage.module.css';

export const UserReferralPage: React.FC = () => {
  const { data, isLoading, error } = useUserReferral();
  const [copied, setCopied] = useState(false);

  if (isLoading) {
    return <div className={s.loading}><span>Carregando...</span></div>;
  }

  if (error) {
    return <div className={s.error}><p>Erro ao carregar dados de indicacao.</p></div>;
  }

  // Exclusive: if user is an approved affiliate, show redirect
  if (data?.isAffiliate) {
    return (
      <div className={`${s.page} ${s.affiliateScreen}`}>
        <Helmet><title>Indicacoes | Modify</title></Helmet>
        <h1>Voce participa do Programa de Afiliados</h1>
        <p>Como afiliado aprovado, suas comissoes sao gerenciadas no dashboard de afiliado.</p>
        <Link to="/user/affiliate" className={s.ctaButton}>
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
    <div className={s.page}>
      <Helmet><title>Indicacoes | Modify</title></Helmet>

      <div className={s.container}>
        <div className={s.header}>
          <h1>Indique e Ganhe</h1>
        </div>
        <p className={s.subtitle}>Compartilhe seu link com amigos. Quando eles fizerem a primeira compra, voce ganha cupons de desconto!</p>

        {/* Share card */}
        <div className={s.card}>
          <h2 className={s.cardTitle}>Seu link de indicacao</h2>
          <div className={s.shareRow}>
            <div className={s.linkDisplay}>
              {referralLink || 'Gerando...'}
            </div>
            <button onClick={handleCopy} className={s.copyButton}>
              {copied ? 'Copiado!' : 'Copiar'}
            </button>
          </div>
          {data?.referralCode && (
            <p className={s.codeHint}>Codigo: <span>{data.referralCode}</span></p>
          )}
        </div>

        {/* Stats */}
        <div className={s.card}>
          <p className={s.statsLabel}>Amigos que ja compraram</p>
          <p className={s.statsValue}>{data?.referralCount ?? 0}</p>
        </div>

        {/* Milestones */}
        <div className={s.milestonesSection}>
          <h2 className={s.milestonesHeading}>Metas de Indicacao</h2>
          {data?.milestones.map((m) => (
            <div key={m.id} className={`${s.milestoneCard} ${m.reached ? s.milestoneCardReached : ''}`}>
              <div className={s.milestoneHeader}>
                <div>
                  <span className={s.milestoneLabel}>
                    {m.required_referrals} {m.required_referrals === 1 ? 'indicacao' : 'indicacoes'}
                  </span>
                  <span className={s.milestoneReward}>&rarr; cupom de {m.reward_discount_percent}%</span>
                </div>
                {m.reached && (
                  <span className={s.milestoneBadge}>Conquistado!</span>
                )}
              </div>

              {/* Progress bar */}
              <div className={s.progressTrack}>
                <div
                  className={s.progressFill}
                  style={{ width: `${Math.min(100, ((data?.referralCount ?? 0) / m.required_referrals) * 100)}%` }}
                />
              </div>
              <p className={s.progressText}>{Math.min(data?.referralCount ?? 0, m.required_referrals)} de {m.required_referrals}</p>

              {/* Coupon info if earned */}
              {m.coupon_code && (
                <div className={s.couponBox}>
                  <div>
                    <span className={s.couponLabel}>Cupom: </span>
                    <span className={s.couponCode}>{m.coupon_code}</span>
                    {m.coupon_used && <span className={s.couponUsed}>(usado)</span>}
                  </div>
                  {m.coupon_valid_until && !m.coupon_used && (
                    <span className={s.couponValidity}>
                      Valido ate {new Date(m.coupon_valid_until).toLocaleDateString('pt-BR')}
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
