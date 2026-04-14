import React from 'react';
import { Link } from 'react-router-dom';
import { FiClock } from 'react-icons/fi';
import { AffiliateTimeline } from './AffiliateTimeline';
import s from './PendingScreen.module.css';

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('pt-BR');

interface PendingScreenProps {
  createdAt?: string;
}

export const PendingScreen: React.FC<PendingScreenProps> = ({ createdAt }) => (
  <div className={s.screen}>
    <AffiliateTimeline currentStep={2} />

    <div className={s.iconWrapper}>
      <FiClock />
    </div>
    <h2 className={s.title}>Cadastro em análise</h2>
    <p className={s.description}>
      Seu cadastro como afiliado está sendo analisado pela equipe Modify.
      Você receberá um e-mail assim que for aprovado.
    </p>
    <div className={s.card}>
      <span className={s.badge}>
        <FiClock size={14} /> Em análise
      </span>
      <div className={s.detailRow}>
        <span className={s.detailLabel}>Status</span>
        <span className={s.detailValue}>Aguardando aprovação</span>
      </div>
      {createdAt && (
        <div className={s.detailRow}>
          <span className={s.detailLabel}>Data do cadastro</span>
          <span className={s.detailValue}>{formatDate(createdAt)}</span>
        </div>
      )}
      <div className={s.detailRow}>
        <span className={s.detailLabel}>Prazo estimado</span>
        <span className={s.detailValue}>Até 48h úteis</span>
      </div>
    </div>
    <Link to="/" className={s.btnAction}>
      Explorar marketplace
    </Link>
    <p className={s.hint}>
      Enquanto isso, conheça os produtos que poderá divulgar.
    </p>
  </div>
);
