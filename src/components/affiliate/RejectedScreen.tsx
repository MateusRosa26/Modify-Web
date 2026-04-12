import React from 'react';
import { Link } from 'react-router-dom';
import { FiXCircle } from 'react-icons/fi';
import { AffiliateTimeline } from './AffiliateTimeline';
import s from './RejectedScreen.module.css';

export const RejectedScreen: React.FC = () => (
  <div className={s.screen}>
    <AffiliateTimeline currentStep={2} status="error" />

    <div className={s.iconWrapper}>
      <FiXCircle />
    </div>
    <h2 className={s.title}>Cadastro não aprovado</h2>
    <p className={s.description}>
      Infelizmente seu cadastro não foi aprovado neste momento.
      Caso tenha dúvidas, entre em contato com nosso suporte.
    </p>
    <div className={s.card}>
      <span className={s.badge}>
        <FiXCircle size={14} /> Não aprovado
      </span>
      <div className={s.detailRow}>
        <span className={s.detailLabel}>Status</span>
        <span className={s.detailValue}>Recusado</span>
      </div>
    </div>
    <Link to="/user/support/new" className={s.btnAction}>
      Falar com suporte
    </Link>
  </div>
);
