import React from 'react';
import { Link } from 'react-router-dom';
import { FiAlertTriangle } from 'react-icons/fi';
import { AffiliateTimeline } from './AffiliateTimeline';
import s from './SuspendedScreen.module.css';

export const SuspendedScreen: React.FC = () => (
  <div className={s.screen}>
    <AffiliateTimeline currentStep={4} status="error" />

    <div className={s.iconWrapper}>
      <FiAlertTriangle />
    </div>
    <h2 className={s.title}>Conta suspensa</h2>
    <p className={s.description}>
      Sua conta de afiliado foi suspensa. Entre em contato com nosso suporte para mais informações.
    </p>
    <div className={s.card}>
      <span className={s.badge}>
        <FiAlertTriangle size={14} /> Suspensa
      </span>
      <div className={s.detailRow}>
        <span className={s.detailLabel}>Status</span>
        <span className={s.detailValue}>Suspensa</span>
      </div>
    </div>
    <Link to="/user/support/new" className={s.btnAction}>
      Falar com suporte
    </Link>
  </div>
);
