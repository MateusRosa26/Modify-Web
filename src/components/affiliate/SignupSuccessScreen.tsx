import React from 'react';
import { Link } from 'react-router-dom';
import { FiClock } from 'react-icons/fi';
import { AffiliateTimeline } from './AffiliateTimeline';
import s from './SignupSuccessScreen.module.css';

export const SignupSuccessScreen: React.FC = () => (
  <div className={s.screen}>
    <AffiliateTimeline currentStep={2} />

    <div className={s.iconWrapper}>
      <FiClock />
    </div>
    <h2 className={s.title}>Cadastro enviado!</h2>
    <p className={s.description}>
      Seu cadastro como afiliado foi enviado para análise. Você receberá um e-mail quando for aprovado.
    </p>
    <Link to="/user/personal-data" className={s.btnBack}>
      Voltar para minha conta
    </Link>
  </div>
);
