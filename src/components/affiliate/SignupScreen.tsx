import React from 'react';
import { FiDollarSign, FiUsers, FiTrendingUp } from 'react-icons/fi';
import { AffiliateTimeline } from './AffiliateTimeline';
import s from './SignupScreen.module.css';

interface SignupScreenProps {
  tiers: Array<{ id: string; name: string; commission_percent: number; min_sales_count: number }>;
  onSignup: () => void;
  isSigningUp: boolean;
  error: string;
}

export const SignupScreen: React.FC<SignupScreenProps> = ({ tiers, onSignup, isSigningUp, error }) => (
  <div className={s.screen}>
    <AffiliateTimeline currentStep={1} />

    <div className={s.iconWrapper}>
      <FiDollarSign />
    </div>
    <h2 className={s.title}>Programa de Afiliados</h2>
    <p className={s.description}>
      Ganhe comissões indicando produtos da Modify para seus seguidores e amigos.
    </p>

    <div className={s.card}>
      <div className={s.features}>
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
          <p className={s.tiersTitle}>Níveis de comissão</p>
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

      <button onClick={onSignup} disabled={isSigningUp} className={s.btnSignup}>
        {isSigningUp ? 'Enviando...' : 'Quero ser afiliado'}
      </button>
      {error && <p className={s.error}>{error}</p>}
      <p className={s.hint}>
        Sua chave PIX será solicitada após a aprovação do cadastro.
      </p>
    </div>
  </div>
);
