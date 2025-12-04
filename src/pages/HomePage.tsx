import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TestAuth } from './TestAuth';
import bannerImage from '../assets/Loja de Roupas HD - MODIFY.png';
import clothingInMovementImage from '../assets/Clothing in movement 2.png';

export const HomePage = () => {
  const navigate = useNavigate();
  const [showLogin, setShowLogin] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <div className="app">
      {/* Header */}
      <header className="header" role="banner">
        <div className="container">
          <div className="nav-brand">
            <h1>MODIFY</h1>
          </div>
          
          {/* Desktop Navigation */}
          <nav className="nav-links desktop-nav" role="navigation" aria-label="Navegação principal">
            <a href="#sobre" aria-label="Ir para seção Sobre">SOBRE</a>
            <a href="#porque" aria-label="Ir para seção Solução">SOLUÇÃO</a>
            <a href="#differentials" aria-label="Ir para seção Nossa Proposta">PROPOSTA</a>
            <a href="#pillars" aria-label="Ir para seção Nossos Pilares">PILARES</a>
            <a href="#cta" className="download-btn" aria-label="Baixar o aplicativo">BAIXE O APP</a>
            <button 
              className="login-btn"
              onClick={() => {
                setShowLogin(!showLogin);
                setIsMobileMenuOpen(false);
              }}
              aria-label="Abrir modal de login"
            >
              LOGIN
            </button>
          </nav>

          {/* Mobile Menu Button */}
          <button
            className="mobile-menu-toggle"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Abrir menu de navegação"
            aria-expanded={isMobileMenuOpen}
          >
            <span className={`hamburger-line ${isMobileMenuOpen ? 'active' : ''}`}></span>
            <span className={`hamburger-line ${isMobileMenuOpen ? 'active' : ''}`}></span>
            <span className={`hamburger-line ${isMobileMenuOpen ? 'active' : ''}`}></span>
          </button>
        </div>

        {/* Mobile Navigation */}
        <nav 
          className={`mobile-nav ${isMobileMenuOpen ? 'open' : ''}`}
          role="navigation"
          aria-label="Navegação mobile"
        >
          <div className="mobile-nav-content">
            <a 
              href="#sobre" 
              onClick={() => setIsMobileMenuOpen(false)}
              aria-label="Ir para seção Sobre"
            >
              SOBRE
            </a>
            <a 
              href="#porque" 
              onClick={() => setIsMobileMenuOpen(false)}
              aria-label="Ir para seção Solução"
            >
              SOLUÇÃO
            </a>
            <a 
              href="#differentials" 
              onClick={() => setIsMobileMenuOpen(false)}
              aria-label="Ir para seção Nossa Proposta"
            >
              PROPOSTA
            </a>
            <a 
              href="#pillars" 
              onClick={() => setIsMobileMenuOpen(false)}
              aria-label="Ir para seção Nossos Pilares"
            >
              PILARES
            </a>
            <a 
              href="#cta" 
              className="mobile-download-btn"
              onClick={() => setIsMobileMenuOpen(false)}
              aria-label="Baixar o aplicativo"
            >
              BAIXE O APP
            </a>
            <button 
              className="mobile-login-btn"
              onClick={() => {
                setShowLogin(!showLogin);
                setIsMobileMenuOpen(false);
              }}
              aria-label="Abrir modal de login"
            >
              LOGIN
            </button>
          </div>
        </nav>
      </header>

      {/* Login Modal */}
      {showLogin && (
        <div className="login-modal" role="dialog" aria-modal="true" aria-labelledby="login-title">
          <div className="login-modal-content">
            <button 
              className="close-btn"
              onClick={() => setShowLogin(false)}
              aria-label="Fechar modal de login"
            >
              ×
            </button>
            <TestAuth />
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-background" aria-hidden="true">
          <div className="tech-grid"></div>
        </div>
        <div className="container">
          <div className="hero-content">
            <div className="hero-text">
              <h1 id="hero-title">MODIFY</h1>
              <p className="hero-subtitle">MARKETPLACE DE MODA INDEPENDENTE</p>
              <p className="hero-description">
                Descubra peças autênticas de marcas brasileiras.
                <span className="hero-description-break"> </span>
                Transparência total, do caimento a qualidade. Compre com confiança.
              </p>
              
              <div className="hero-buttons">
                <a href="#cta-section" className="cta-primary" aria-label="Baixar o aplicativo Modify">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M7 18c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12L8.1 13h7.45c.75 0 1.41-.41 1.75-1.03L21.7 4H5.21l-.94-2H1zm16 16c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" fill="currentColor"/>
                  </svg>
                  <span>Baixar o App</span>
                </a>
                <a href="#sobre" className="cta-secondary" aria-label="Saiba mais sobre a Modify">
                  <span>Saiba Mais</span>
                </a>
              </div>

              <div className="hero-features">
                <div className="feature-item">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" fill="currentColor"/>
                  </svg>
                  <span>Marcas Curadas</span>
                </div>
                <div className="feature-item">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" fill="currentColor"/>
                  </svg>
                  <span>Guias de Medidas</span>
                </div>
                <div className="feature-item">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" fill="currentColor"/>
                  </svg>
                  <span>Transparência de Materiais</span>
                </div>
                <div className="feature-item">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" fill="currentColor"/>
                  </svg>
                  <span>100% Seguro</span>
                </div>
              </div>
            </div>
            <div className="hero-visual">
              <div className="hero-image">
                <img 
                  src={bannerImage} 
                  alt="Araras de roupas de marcas brasileiras independentes disponíveis na Modify - marketplace de moda autoral" 
                  className="hero-image-real"
                  loading="eager"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Moda Com Propósito Section */}
      <section id="sobre" className="section purpose-section" aria-labelledby="purpose-title">
        <div className="container">
          <div className="purpose-content">
            <div className="purpose-text">
              <h4 className="purpose-subheader">O QUE É A MODIFY</h4>
              <h3 id="purpose-title" className="purpose-title">Moda com propósito e escolha com confiança</h3>
              <p className="purpose-description">
                A Modify é mais que um marketplace. Somos uma <strong>comunidade</strong> que valoriza criatividade, qualidade e processos responsáveis.
              </p>
              <p className="purpose-description">
                Conectamos você com pequenas marcas brasileiras que criam peças únicas, autênticas e feitas com propósito. Aqui, cada produto vem com contexto: do tecido ao caimento, você sabe exatamente o que está levando, como foi feito e por quem. Comprar fica mais simples, consciente e certeiro.
              </p>
              
              <div className="purpose-promises">
                <div className="promise-item">
                  <span className="promise-number">100%</span>
                  <span className="promise-text">Marcas Autênticas</span>
                </div>
                <div className="promise-item">
                  <span className="promise-number">Zero</span>
                  <span className="promise-text">Incerteza na Compra</span>
                </div>
                <div className="promise-item">
                  <span className="promise-number">Estilo único</span>
                  <span className="promise-text">Descoberta personalizada</span>
                </div>
              </div>
            </div>
            
            <div className="purpose-cards">
              <div className="purpose-card">
                <div className="card-icon">
                  <svg width="56" height="56" viewBox="0 0 1200 1200" fill="none" aria-hidden="true">
                    <path d="m480 854.4c-7.1992 0-13.199-4.8008-14.398-12-32.398-174-54-195.6-228-228-7.1992-1.1992-12-7.1992-12-14.398s4.8008-13.199 12-14.398c174-32.398 195.6-54 228-228 1.1992-7.1992 7.1992-12 14.398-12s13.199 4.8008 14.398 12c32.398 174 54 195.6 228 228 7.1992 1.1992 12 7.1992 12 14.398s-4.8008 13.199-12 14.398c-174 32.398-195.6 54-228 228-1.1992 7.2031-7.1992 12-14.398 12zm-168-254.4c105.6 26.398 141.6 62.398 168 168 26.398-105.6 62.398-141.6 168-168-105.6-26.398-141.6-62.398-168-168-26.398 105.6-62.398 141.6-168 168z" fill="currentColor" stroke="currentColor" strokeWidth="40"/>
                    <path d="m780 930c-7.1992 0-13.199-4.8008-14.398-10.801-24-85.199-39.602-100.8-123.6-123.6-6-1.1992-10.801-7.1992-10.801-14.398s4.8008-13.199 10.801-14.398c85.199-24 100.8-39.602 123.6-123.6 1.1992-6 7.1992-10.801 14.398-10.801s13.199 4.8008 14.398 10.801c24 84 39.602 100.8 123.6 123.6 6 2.3984 10.801 7.1992 10.801 14.398s-4.8008 13.199-10.801 14.398c-85.199 24-100.8 39.602-123.6 123.6-1.1992 6-7.1992 9.6016-14.398 10.801zm-85.199-150c45.602 18 67.199 39.602 85.199 85.199 18-45.602 39.602-67.199 86.398-85.199-45.602-18-68.398-40.801-86.398-85.199-16.801 44.398-39.602 67.199-85.199 85.199z" fill="currentColor" stroke="currentColor" strokeWidth="40"/>
                    <path d="m750 494.4c-7.1992 0-13.199-4.8008-14.398-10.801-15.602-55.199-24-63.602-79.199-79.199-6-2.3984-10.801-7.1992-10.801-14.398s4.8008-13.199 10.801-14.398c55.199-15.602 63.602-24 79.199-79.199 2.3984-6 7.1992-10.801 14.398-10.801s13.199 4.8008 14.398 10.801c15.602 55.199 24 63.602 79.199 79.199 6 2.3984 10.801 7.1992 10.801 14.398s-4.8008 13.199-10.801 14.398c-55.199 15.602-63.602 24-79.199 79.199-1.1992 7.2031-7.1992 10.801-14.398 10.801zm-44.398-104.4c21.602 10.801 34.801 22.801 44.398 44.398 10.801-21.602 22.801-34.801 44.398-44.398-21.602-10.801-34.801-22.801-44.398-44.398-10.801 21.598-22.801 33.598-44.398 44.398z" fill="currentColor" stroke="currentColor" strokeWidth="40"/>
                  </svg>
                </div>
                <h4 className="card-title">Exclusividade</h4>
                <p className="card-description">Peças que você não encontra em grandes redes</p>
              </div>
              
              <div className="purpose-card">
                <div className="card-icon">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" stroke="currentColor" strokeWidth="2" fill="none"/>
                  </svg>
                </div>
                <h4 className="card-title">Autenticidade</h4>
                <p className="card-description">Conheça marcas que você se identifique</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Rest of sections - keeping it short for now, will add full content */}
      {/* TODO: Add remaining sections from App.tsx */}
      
      {/* Footer */}
      <footer className="footer" role="contentinfo">
        <div className="footer-top-line" aria-hidden="true"></div>
        <div className="container">
          <div className="footer-content">
            <div className="footer-brand">
              <h4>Modify</h4>
              <p>Moda única com transparência</p>
              <div className="footer-social-links" role="navigation" aria-label="Links de redes sociais">
                <a href="https://www.instagram.com/modifybr/?hl=en" target="_blank" rel="noopener noreferrer" aria-label="Siga-nos no Instagram">
                  Instagram
                </a>
                <a href="https://www.tiktok.com/@modifybr" target="_blank" rel="noopener noreferrer" aria-label="Siga-nos no TikTok">
                  TikTok
                </a>
                <a href="https://www.youtube.com/@modifybr" target="_blank" rel="noopener noreferrer" aria-label="Siga-nos no YouTube">
                  YouTube
                </a>
              </div>
            </div>
            
            <nav className="footer-links-group" role="navigation" aria-label="Links do rodapé">
              <div className="footer-column">
                <h5>Empresa</h5>
                <a href="#sobre" aria-label="Sobre a Modify">Sobre Nós</a>
                <a href="#" aria-label="Trabalhe conosco na Modify">Trabalhe Conosco</a>
              </div>
              
              <div className="footer-column">
                <h5>Suporte</h5>
                <a href="#differentials" aria-label="Perguntas frequentes">FAQ</a>
                <a href="#" aria-label="Entre em contato conosco">Contato</a>
              </div>
              
              <div className="footer-column">
                <h5>Legal</h5>
                <a href="#" aria-label="Termo de uso para usuários">Termo de Uso - Usuário</a>
                <a href="#" aria-label="Termo de uso para vendedores">Termo de Uso - Vendedor</a>
                <a href="#" aria-label="Política de trocas e devoluções">Política de Trocas</a>
              </div>
              
              <div className="footer-column">
                <h5>Fale Conosco</h5>
                <div style={{ color: '#b0b0b0', fontSize: '15px', lineHeight: '1.6' }}>
                  <div style={{ marginBottom: '8px' }}>
                    <span>Email:</span>
                    <br />
                    <a href="mailto:contato@modifybr.com" style={{ color: '#e6a57e', textDecoration: 'none', display: 'inline-block', whiteSpace: 'nowrap' }}>contato@modifybr.com</a>
                  </div>
                  <div>
                    <span>Whatsapp:</span>
                    <br />
                    <a href="https://wa.me/5521981699231" target="_blank" rel="noopener noreferrer" style={{ color: '#e6a57e', textDecoration: 'none', display: 'inline-block', whiteSpace: 'nowrap' }}>21 98169-9231</a>
                  </div>
                </div>
              </div>
            </nav>
          </div>
          
          <div className="footer-bottom">
            <div className="footer-bottom-content">
              <div className="footer-copyright">
                <p>© 2025 Modify. Todos os direitos reservados.</p>
                <p>CNPJ: 62.671.289/0001-28</p>
                <p>Av. Paulista, 1636 - Conj. 4, Pav. 15 - Bela Vista - São Paulo/SP - CEP: 01.310-200</p>
                <p>Feito com ♥ para quem valoriza moda autoral</p>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

