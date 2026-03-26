import React from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { FiMail, FiPhone, FiInstagram, FiClock, FiShoppingBag, FiCheckCircle, FiTrendingUp, FiUsers, FiArrowRight } from 'react-icons/fi';
import { ROUTES } from '@constants/routes';
import s from './ContactPage.module.css';

const PAGE_TITLE = 'Fale Conosco';
const PAGE_DESCRIPTION = 'Entre em contato com a Modify. Atendimento por WhatsApp, e-mail e Instagram. Estamos aqui para ajudar compradores e vendedores.';

export const ContactPage: React.FC = () => {
  return (
    <>
      <Helmet>
        <title>{PAGE_TITLE} | Modify</title>
        <meta name="description" content={PAGE_DESCRIPTION} />
        <meta property="og:title" content={`${PAGE_TITLE} | Modify`} />
        <meta property="og:description" content={PAGE_DESCRIPTION} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://www.modifybr.com.br/contato" />
        <meta property="og:locale" content="pt_BR" />
        <link rel="canonical" href="https://www.modifybr.com.br/contato" />
      </Helmet>

      <div className={s['contact-page']}>
        <div className={s['contact-page-container']}>
          <h1>{PAGE_TITLE}</h1>
          <p className={s['contact-subtitle']}>
            Tem alguma dúvida, sugestão ou precisa de ajuda? Nossa equipe está pronta para te atender.
          </p>

          {/* Contact Cards */}
          <div className={s['contact-cards']}>
            {/* WhatsApp */}
            <div className={s['contact-card']}>
              <div className={s['contact-card-icon']}>
                <FiPhone size={24} />
              </div>
              <h2 className={s['contact-card-title']}>WhatsApp</h2>
              <p className={s['contact-card-description']}>
                Atendimento rápido e direto. Envie sua mensagem e responderemos o mais breve possível.
              </p>
              <a
                href="https://wa.me/5521936182394"
                target="_blank"
                rel="noopener noreferrer"
                className={s['contact-card-link']}
                aria-label="Enviar mensagem pelo WhatsApp"
              >
                (21) 93618-2394 <FiArrowRight size={16} />
              </a>
            </div>

            {/* Email */}
            <div className={s['contact-card']}>
              <div className={s['contact-card-icon']}>
                <FiMail size={24} />
              </div>
              <h2 className={s['contact-card-title']}>E-mail</h2>
              <p className={s['contact-card-description']}>
                Para assuntos mais detalhados, envie um e-mail. Respondemos em até 24 horas úteis.
              </p>
              <a
                href="mailto:contato@modifybr.com.br"
                className={s['contact-card-link']}
                aria-label="Enviar e-mail para contato@modifybr.com.br"
              >
                contato@modifybr.com.br <FiArrowRight size={16} />
              </a>
            </div>

            {/* Instagram */}
            <div className={s['contact-card']}>
              <div className={s['contact-card-icon']}>
                <FiInstagram size={24} />
              </div>
              <h2 className={s['contact-card-title']}>Instagram</h2>
              <p className={s['contact-card-description']}>
                Acompanhe as novidades, tendências e entre em contato pela DM.
              </p>
              <a
                href="https://www.instagram.com/modifybr"
                target="_blank"
                rel="noopener noreferrer"
                className={s['contact-card-link']}
                aria-label="Seguir @modifybr no Instagram"
              >
                @modifybr <FiArrowRight size={16} />
              </a>
            </div>
          </div>

          {/* Business Hours */}
          <div className={s['contact-section']}>
            <div className={s['contact-section-header']}>
              <div className={s['contact-section-icon']}>
                <FiClock size={20} />
              </div>
              <h2 className={s['contact-section-title']}>Horário de Atendimento</h2>
            </div>
            <div className={s['hours-grid']}>
              <div className={s['hours-item']}>
                <span className={s['hours-day']}>Segunda a Sexta</span>
                <span className={s['hours-time']}>9h às 18h</span>
              </div>
              <div className={s['hours-item']}>
                <span className={s['hours-day']}>Sábado</span>
                <span className={s['hours-time']}>9h às 13h</span>
              </div>
              <div className={s['hours-item']}>
                <span className={s['hours-day']}>Domingo e Feriados</span>
                <span className={s['hours-time']}>Fechado</span>
              </div>
            </div>
          </div>

          {/* Para Vendedores */}
          <div className={s['contact-section']}>
            <div className={s['contact-section-header']}>
              <div className={s['contact-section-icon']}>
                <FiShoppingBag size={20} />
              </div>
              <h2 className={s['contact-section-title']}>Para Vendedores</h2>
            </div>
            <div className={s['seller-section-content']}>
              <p className={s['seller-section-text']}>
                A Modify é o marketplace da moda independente brasileira. Se você é designer, artesão ou marca autoral,
                venha fazer parte da nossa comunidade e alcance novos clientes em todo o Brasil.
              </p>
              <div className={s['seller-benefits']}>
                <div className={s['seller-benefit']}>
                  <FiCheckCircle size={18} className={s['seller-benefit-icon']} />
                  <span className={s['seller-benefit-text']}>Cadastro gratuito</span>
                </div>
                <div className={s['seller-benefit']}>
                  <FiTrendingUp size={18} className={s['seller-benefit-icon']} />
                  <span className={s['seller-benefit-text']}>Painel de analytics</span>
                </div>
                <div className={s['seller-benefit']}>
                  <FiUsers size={18} className={s['seller-benefit-icon']} />
                  <span className={s['seller-benefit-text']}>Comunidade engajada</span>
                </div>
                <div className={s['seller-benefit']}>
                  <FiShoppingBag size={18} className={s['seller-benefit-icon']} />
                  <span className={s['seller-benefit-text']}>Gestão completa de loja</span>
                </div>
              </div>
              <p className={s['seller-section-text']}>
                Quer saber mais? Entre em contato pelo WhatsApp ou e-mail, ou crie sua conta de vendedor agora mesmo.
              </p>
              <Link to={ROUTES.SELLER_SIGNUP} className={s['seller-cta']}>
                Criar conta de vendedor <FiArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
