import React from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { FiMail, FiPhone, FiInstagram, FiClock, FiShoppingBag, FiCheckCircle, FiTrendingUp, FiUsers, FiArrowRight } from 'react-icons/fi';
import { ROUTES } from '@constants/routes';
import './ContactPage.css';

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

      <div className="contact-page">
        <div className="contact-page-container">
          <h1>{PAGE_TITLE}</h1>
          <p className="contact-subtitle">
            Tem alguma dúvida, sugestão ou precisa de ajuda? Nossa equipe está pronta para te atender.
          </p>

          {/* Contact Cards */}
          <div className="contact-cards">
            {/* WhatsApp */}
            <div className="contact-card">
              <div className="contact-card-icon">
                <FiPhone size={24} />
              </div>
              <h2 className="contact-card-title">WhatsApp</h2>
              <p className="contact-card-description">
                Atendimento rápido e direto. Envie sua mensagem e responderemos o mais breve possível.
              </p>
              <a
                href="https://wa.me/5521936182394"
                target="_blank"
                rel="noopener noreferrer"
                className="contact-card-link"
                aria-label="Enviar mensagem pelo WhatsApp"
              >
                (21) 93618-2394 <FiArrowRight size={16} />
              </a>
            </div>

            {/* Email */}
            <div className="contact-card">
              <div className="contact-card-icon">
                <FiMail size={24} />
              </div>
              <h2 className="contact-card-title">E-mail</h2>
              <p className="contact-card-description">
                Para assuntos mais detalhados, envie um e-mail. Respondemos em até 24 horas úteis.
              </p>
              <a
                href="mailto:contato@modifybr.com.br"
                className="contact-card-link"
                aria-label="Enviar e-mail para contato@modifybr.com.br"
              >
                contato@modifybr.com.br <FiArrowRight size={16} />
              </a>
            </div>

            {/* Instagram */}
            <div className="contact-card">
              <div className="contact-card-icon">
                <FiInstagram size={24} />
              </div>
              <h2 className="contact-card-title">Instagram</h2>
              <p className="contact-card-description">
                Acompanhe as novidades, tendências e entre em contato pela DM.
              </p>
              <a
                href="https://www.instagram.com/modifybr"
                target="_blank"
                rel="noopener noreferrer"
                className="contact-card-link"
                aria-label="Seguir @modifybr no Instagram"
              >
                @modifybr <FiArrowRight size={16} />
              </a>
            </div>
          </div>

          {/* Business Hours */}
          <div className="contact-section">
            <div className="contact-section-header">
              <div className="contact-section-icon">
                <FiClock size={20} />
              </div>
              <h2 className="contact-section-title">Horário de Atendimento</h2>
            </div>
            <div className="hours-grid">
              <div className="hours-item">
                <span className="hours-day">Segunda a Sexta</span>
                <span className="hours-time">9h às 18h</span>
              </div>
              <div className="hours-item">
                <span className="hours-day">Sábado</span>
                <span className="hours-time">9h às 13h</span>
              </div>
              <div className="hours-item">
                <span className="hours-day">Domingo e Feriados</span>
                <span className="hours-time">Fechado</span>
              </div>
            </div>
          </div>

          {/* Para Vendedores */}
          <div className="contact-section">
            <div className="contact-section-header">
              <div className="contact-section-icon">
                <FiShoppingBag size={20} />
              </div>
              <h2 className="contact-section-title">Para Vendedores</h2>
            </div>
            <div className="seller-section-content">
              <p className="seller-section-text">
                A Modify é o marketplace da moda independente brasileira. Se você é designer, artesão ou marca autoral,
                venha fazer parte da nossa comunidade e alcance novos clientes em todo o Brasil.
              </p>
              <div className="seller-benefits">
                <div className="seller-benefit">
                  <FiCheckCircle size={18} className="seller-benefit-icon" />
                  <span className="seller-benefit-text">Cadastro gratuito</span>
                </div>
                <div className="seller-benefit">
                  <FiTrendingUp size={18} className="seller-benefit-icon" />
                  <span className="seller-benefit-text">Painel de analytics</span>
                </div>
                <div className="seller-benefit">
                  <FiUsers size={18} className="seller-benefit-icon" />
                  <span className="seller-benefit-text">Comunidade engajada</span>
                </div>
                <div className="seller-benefit">
                  <FiShoppingBag size={18} className="seller-benefit-icon" />
                  <span className="seller-benefit-text">Gestão completa de loja</span>
                </div>
              </div>
              <p className="seller-section-text">
                Quer saber mais? Entre em contato pelo WhatsApp ou e-mail, ou crie sua conta de vendedor agora mesmo.
              </p>
              <Link to={ROUTES.SELLER_SIGNUP} className="seller-cta">
                Criar conta de vendedor <FiArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
