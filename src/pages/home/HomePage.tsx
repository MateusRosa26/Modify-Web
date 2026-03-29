import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { usePageSEO } from '@hooks/seo';
import { PageHelmet, StructuredData } from '@components/seo';
import { KEYWORDS_BY_PAGE } from '@config/seo';
import { LoginModal } from '@components/auth/LoginModal';
import { Footer } from '@components/layout/Footer';
import { supabase } from '@lib/supabase';
import { redirectSellerOrAdminAfterLogin } from '@utils/auth/redirect-after-login';
import bannerImage from '@assets/Logos/Banner primeira compra VF (1).png';
import clothingInMovementImage from '@assets/clothing-in-movement.webp';
import modifyLogo from '@assets/Logos/LOGO_MODIFAY_FINAL.png';

export const HomePage = () => {
  const navigate = useNavigate();
  const { user } = useAuthSupabase();
  const [showLogin, setShowLogin] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showUserTermsModal, setShowUserTermsModal] = useState(false);
  const [showSellerTermsModal, setShowSellerTermsModal] = useState(false);
  const [userTermsContent, setUserTermsContent] = useState<string>('');
  const [sellerTermsContent, setSellerTermsContent] = useState<string>('');
  
  // SEO Meta Tags
  const seoData = usePageSEO({
    title: 'Sobre a Modify | Marketplace de Moda Independente Brasileira',
    description: 'Modify conecta clientes a marcas de moda independente. Transparência em materiais, guias de medidas e qualidade verificada. Para quem compra e vende moda com propósito.',
    keywords: KEYWORDS_BY_PAGE.about,
    canonical: '/sobre',
  });

  // Carregar termos de uso ao montar o componente
  useEffect(() => {
    // Carregar termos do usuário
    fetch('/termosDeUsoUsuario.md')
      .then(response => response.text())
      .then(text => setUserTermsContent(text))
      .catch(error => {
        console.error('Erro ao carregar termos de uso do usuário:', error);
        setUserTermsContent('Erro ao carregar os termos de uso. Por favor, tente novamente.');
      });

    // Carregar termos do vendedor
    fetch('/termosDeUsoVendedor.md')
      .then(response => response.text())
      .then(text => setSellerTermsContent(text))
      .catch(error => {
        console.error('Erro ao carregar termos de uso do vendedor:', error);
        setSellerTermsContent('Erro ao carregar os termos de uso. Por favor, tente novamente.');
      });
  }, []);

  const handleAuthButtonClick = () => {
    if (user) {
      // Se estiver logado, navegar para dados pessoais
      navigate('/minha-conta/dados-pessoais');
    } else {
      // Se não estiver logado, mostrar modal de login
      setShowLogin(!showLogin);
      setIsMobileMenuOpen(false);
    }
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'O que é a Modify?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'A Modify é um marketplace de moda independente brasileiro que conecta consumidores a marcas autorais e pequenos criadores de moda do Brasil, com transparência total em materiais, guias de medidas e qualidade verificada.',
        },
      },
      {
        '@type': 'Question',
        name: 'O que diferencia a Modify de outras lojas de roupa online?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'A Modify oferece transparência total: composição de tecidos, gramatura, guias de medidas por marca e um sistema de qualidade verificado com tags Básico, Qualidade, Premium, Alta Qualidade e Luxo. Foco exclusivo em marcas independentes brasileiras.',
        },
      },
      {
        '@type': 'Question',
        name: 'Como funciona o sistema de qualidade da Modify?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Cada produto é avaliado em cinco critérios: material/composição do tecido, gramatura, acabamentos, confecção e performance. Com base nesses critérios, atribuímos tags de qualidade: Básico, Qualidade, Premium, Alta Qualidade ou Luxo.',
        },
      },
      {
        '@type': 'Question',
        name: 'A Modify entrega para todo o Brasil?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Sim, a Modify utiliza a plataforma Melhor Envio para calcular frete para todo o Brasil, com rastreamento de pedidos e múltiplas opções de transportadora.',
        },
      },
      {
        '@type': 'Question',
        name: 'Posso vender minha marca na Modify?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Sim! A Modify está aberta para marcas independentes brasileiras. Acesse modifybr.com.br/seller/signup para criar sua loja e começar a vender.',
        },
      },
    ],
  };

  return (
    <>
      <PageHelmet seoData={seoData} />
      <StructuredData data={faqSchema} />
      <div className="app">
        {/* Header */}
        <header className="header" role="banner">
        <div className="container">
          <div className="nav-brand">
            <Link to="/" style={{ textDecoration: 'none', color: 'inherit' }}>
              <img 
                src={modifyLogo} 
                alt="MODIFY" 
                className="homepage-logo-image"
                onError={(e) => {
                  // Fallback para texto se a imagem não carregar
                  const target = e.target as HTMLImageElement;
                  target.style.display = 'none';
                  const parent = target.parentElement;
                  if (parent && !parent.querySelector('[data-homepage-logo-text]')) {
                    const fallback = document.createElement('h1');
                    fallback.className = 'homepage-logo-text';
                    fallback.setAttribute('data-homepage-logo-text', '');
                    fallback.textContent = 'MODIFY';
                    parent.appendChild(fallback);
                  }
                }}
              />
            </Link>
          </div>
          
          {/* Desktop Navigation */}
          <nav className="nav-links desktop-nav" role="navigation" aria-label="Navegação principal">
            <a href="#sobre" aria-label="Ir para seção Sobre">SOBRE</a>
            <a href="#porque" aria-label="Ir para seção Solução">SOLUÇÃO</a>
            <a href="#differentials" aria-label="Ir para seção Nossa Proposta">PROPOSTA</a>
            <a href="#pillars" aria-label="Ir para seção Nossos Pilares">PILARES</a>
            <a href="#cta" aria-label="Baixar o aplicativo">BAIXE O APP</a>
            <button 
              className="explore-marketplace-btn"
              onClick={() => navigate('/marketplace')}
              aria-label="Explorar marketplace"
            >
              MARKETPLACE
            </button>
            <button 
              className="login-btn"
              onClick={handleAuthButtonClick}
              aria-label={user ? "Ir para meu perfil" : "Abrir modal de login"}
            >
              {user ? 'MEU PERFIL' : 'ENTRAR'}
            </button>
          </nav>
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
              onClick={() => setIsMobileMenuOpen(false)}
              aria-label="Baixar o aplicativo"
            >
              BAIXE O APP
            </a>
            <button 
              className="mobile-explore-marketplace-btn"
              onClick={() => {
                navigate('/marketplace');
                setIsMobileMenuOpen(false);
              }}
              aria-label="Explorar marketplace"
            >
              MARKETPLACE
            </button>
            <button 
              className="mobile-login-btn"
              onClick={handleAuthButtonClick}
              aria-label={user ? "Ir para meu perfil" : "Abrir modal de login"}
            >
              {user ? 'MEU PERFIL' : 'ENTRAR'}
            </button>
          </div>
        </nav>
      </header>

      <LoginModal
        isOpen={showLogin}
        onClose={() => setShowLogin(false)}
        onSuccess={async () => {
          await new Promise(r => setTimeout(r, 500));
          const { data: { user } } = await supabase.auth.getUser();
          setShowLogin(false);
          if (user) {
            const redirected = await redirectSellerOrAdminAfterLogin(user.id, navigate);
            if (redirected) return;
          }
        }}
      />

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
                <button 
                  onClick={() => navigate('/marketplace')} 
                  className="cta-secondary" 
                  aria-label="Explorar marketplace"
                >
                  <span>Explorar Marketplace</span>
                </button>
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

      {/* Cansado de Comprar no Escuro Section */}
      <section className="section complaints-section" aria-labelledby="complaints-title">
        <div className="container">
          <div className="complaints-content">
            <h4 className="complaints-subheader">O PROBLEMA</h4>
            <h2 id="complaints-title" className="complaints-title">Cansado de comprar no escuro?</h2>
            <p className="complaints-intro">
              Sabemos que comprar roupa online pode ser frustrante.
            </p>
            <p className="complaints-intro-secondary">
              Você não está sozinho.
            </p>
            
            <div className="complaints-grid">
              <div className="complaint-card">
                <div className="card-icon">
                  <div className="icon-container">
                    {/* Ruler icon */}
                    <svg width="40" height="40" viewBox="0 0 1200 1200" fill="none">
                      <path d="m933.94 66.719 199.4 199.4c37.688 37.688 37.688 99.141 0 136.82l-730.45 730.45c-37.688 37.688-99.188 37.688-136.82 0l-199.4-199.4c-37.688-37.688-37.688-99.188 0-136.82l730.45-730.45c37.688-37.688 99.188-37.688 136.82 0zm-142.13 86.719 81.094 81.094-40.734 40.734-81.094-81.094-108.7 108.7 81.094 81.094-40.734 40.734-81.094-81.094-108.7 108.7 81.094 81.094-40.734 40.734-81.094-81.094-108.7 108.7 81.094 81.094-40.734 40.734-81.094-81.094-108.7 108.7 81.094 81.094-40.734 40.734-81.094-81.094-46.031 45.984c-15.188 15.188-15.188 40.219 0 55.406l199.45 199.36c15.188 15.188 40.219 15.188 55.406 0l730.45-730.45c15.188-15.188 15.188-40.219 0-55.406l-199.36-199.36c-15.188-15.188-40.219-15.188-55.406 0z" fill="currentColor" fillRule="evenodd"/>
                    </svg>
                  </div>
                </div>
                <h3 className="card-title">Tamanho Incerto</h3>
                <p className="card-description">
                  Será que vai servir? A modelagem varia tanto...
                </p>
              </div>
              
              <div className="complaint-card">
                <div className="card-icon">
                  <div className="icon-container">
                    {/* Package icon */}
                    <svg width="40" height="40" viewBox="0 0 1200 1200" fill="none" stroke="currentColor" strokeWidth="40" className="thread-needle-icon">
                      <path d="m637.5 206.26c0-85.312-164.06-131.26-318.74-131.26-154.68 0-318.74 45.938-318.74 131.26 0 35.625 29.062 64.688 75 86.25v427.5c-45.938 21.562-75 50.625-75 86.25 0 85.312 164.06 131.26 318.74 131.26 26.25 0 51.562-0.9375 77.812-3.75l37.5-42.188c-38.156 5.9062-76.734 8.7188-115.31 8.4375-161.26 0-281.26-49.688-281.26-93.75 0-15.938 15-31.875 42.188-46.875 4.5 9.2344 12.141 16.547 21.562 20.625 68.766 29.391 142.74 44.672 217.5 45 72.281-1.0312 143.81-15.375 210.94-42.188l32.812-37.5 15.938-17.812-15.938-7.5v-427.5c45.938-21.562 75-50.625 75-86.25zm-600 0c0-44.062 120-93.75 281.26-93.75 161.26 0 281.26 49.688 281.26 93.75s-120 93.75-281.26 93.75c-161.26 0-281.26-49.688-281.26-93.75zm260.63 581.26c-25.828-1.2188-51.516-4.3594-76.875-9.375l233.44-168.74h40.312l24.375 18.75zm20.625-450h38.438l-244.69 175.31v-63.75l4.6875-2.8125 153.74-110.62zm206.26 247.5h-0.9375c-2.2031-7.1719-8.4844-12.328-15.938-13.125l-201.56-152.81 45.938-32.812 172.5 135zm-250.31-143.44 60 45.938h-122.81zm-162.19 166.87h124.69l-124.69 90.938zm6.5625-36.562h-6.5625v-13.125l4.6875-2.8125 43.125-30.938h223.13l62.812 46.875zm405.94-97.5-140.63-111.56 45-32.812 2.8125 2.8125 92.812 70.312zm-310.31-144.37-102.19 74.062v-96.562c33.281 10.594 67.5 18.141 102.19 22.5zm-102.19 410.63v-4.6875h6.5625c4.0781 0 8.0156-1.3125 11.25-3.75l171.56-122.81h89.062l-217.5 157.5c-19.5-5.625-38.578-12.516-57.188-20.625-2.3438-0.84375-3.8906-3.1406-3.75-5.625zm408.74 5.625c-49.828 20.062-102.19 33-155.63 38.438l159.37-113.44v69.375c-0.42188 2.0625-1.8281 3.8438-3.75 4.6875zm3.75-390-47.812-35.625 47.812-13.125z"/>
                      <path d="m424.69 206.26c0-36.562-53.438-56.25-105.94-56.25s-105.94 19.688-105.94 56.25 53.438 56.25 105.94 56.25 105.94-19.688 105.94-56.25zm-174.37 0c3.75-5.625 26.25-18.75 68.438-18.75s65.625 13.125 68.438 18.75-26.25 18.75-68.438 18.75-65.625-13.125-68.438-18.75z"/>
                      <path d="m1170.9 608.44c-55.312 37.5-111.56 0.9375-183.74-71.25h0.9375c14.766-13.078 23.438-31.688 24-51.422 0.51563-19.734-7.125-38.766-21.188-52.641-13.688-13.547-32.25-21-51.469-20.672-19.266 0.375-37.547 8.4844-50.719 22.547-62.812-63.75-135-121.87-209.06-84.375-9.3281 4.6406-13.078 15.984-8.4375 25.312 4.6406 9.3281 15.984 13.078 25.312 8.4375 47.812-24.375 102.19 13.125 166.87 79.688l-558.74 630c-5.5781 7.4531-4.875 17.906 1.7344 24.516s17.062 7.3125 24.516 1.7344l627.19-558.74c53.438 53.438 109.69 99.375 167.81 99.375 23.578-0.32812 46.453-7.8281 65.625-21.562 8.5312-5.9531 10.641-17.719 4.6875-26.25s-17.719-10.641-26.25-4.6875zm-630.94 275.63 375-424.69c6.2344-6.9375 15.047-11.016 24.375-11.25h0.9375c8.8594 0.23438 17.297 3.9375 23.438 10.312 6.7031 6.6562 10.359 15.797 9.9844 25.266-0.375 9.4219-4.6406 18.281-11.859 24.422l-1.875 1.875-11.25-12.188c3.0938-8.2969-0.046875-17.625-7.5-22.359s-17.25-3.6094-23.438 2.6719l-26.25 26.25c-4.3594 3.2812-7.0781 8.25-7.4531 13.688-0.375 5.3906 1.5938 10.734 5.4375 14.578s9.1875 5.8125 14.578 5.4375c5.4375-0.375 10.406-3.0938 13.688-7.4531l5.625-5.625 8.4375 9.375z"/>
                    </svg>
                  </div>
                </div>
                <h3 className="card-title">Qualidade Duvidosa</h3>
                <p className="card-description">
                  Como é o tecido de verdade? Vale o preço?
                </p>
              </div>
              
              <div className="complaint-card">
                <div className="card-icon">
                  <div className="icon-container">
                    {/* Padlock icon */}
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                      <rect x="4" y="11" width="16" height="10" rx="2" fill="currentColor"/>
                      <path d="M6 11V7a6 6 0 0 1 12 0v4" stroke="currentColor" strokeWidth="2" fill="none"/>
                    </svg>
                  </div>
                </div>
                <h3 className="card-title">Segurança</h3>
                <p className="card-description">
                  Vai chegar como na foto? Dá para confiar?
                </p>
              </div>
              
              <div className="complaint-card">
                <div className="card-icon">
                  <div className="icon-container">
                    {/* Lightning icon */}
                    <svg width="48" height="48" viewBox="0 0 1200 1200" fill="none" stroke="currentColor" strokeWidth="40">
                      <path d="m1001.3 580.97-39.516-136.74c-0.09375-0.32812-0.32812-0.5625-0.42188-0.84375-0.23438-0.46875-0.42188-0.9375-0.75-1.4062-0.28125-0.42188-0.60938-0.75-0.98438-1.0781-0.32812-0.32812-0.70312-0.65625-1.125-0.9375-0.46875-0.28125-0.9375-0.46875-1.4531-0.65625-0.28125-0.09375-0.51562-0.32812-0.84375-0.42188-0.14062-0.046875-0.28125 0-0.46875 0-0.51562-0.09375-1.0312-0.09375-1.5469-0.046875-0.51562 0-1.0312 0-1.5 0.14062-0.14062 0.046875-0.28125 0-0.46875 0.046875-0.32812 0.09375-0.5625 0.32812-0.84375 0.42188-0.51562 0.23438-0.98438 0.42188-1.4062 0.75-0.42188 0.28125-0.70312 0.60938-1.0781 0.9375-0.32812 0.375-0.65625 0.70312-0.9375 1.125-0.28125 0.46875-0.46875 0.9375-0.65625 1.4062-0.09375 0.28125-0.32812 0.5625-0.42188 0.84375-3.9844 16.125-18.75 26.344-38.578 26.672h-0.98438c-29.766 0-60.094-21.656-68.859-48.984 17.391 3.4688 34.5 13.5 46.219 27.609l0.14062 0.14062c0.046875 0.046875 0.09375 0.14062 0.14062 0.1875 0.28125 0.28125 0.60938 0.42188 0.9375 0.65625 0.1875 0.09375 0.32812 0.28125 0.5625 0.375 0.60938 0.28125 1.2656 0.42188 1.875 0.42188 0.98438 0 1.9688-0.375 2.8125-1.0312 0.09375-0.046875 0.1875-0.046875 0.28125-0.09375 0.046875-0.046875 0.09375-0.14062 0.14062-0.1875s0.14062-0.046875 0.1875-0.14062l47.109-46.922h0.42188c0.14062 0 0.28125 0.046875 0.375 0.046875 0.70312 0 1.4062-0.09375 2.1094-0.28125h0.046875c0.46875-0.14062 0.89062-0.46875 1.3125-0.70312 0.46875-0.23438 0.98438-0.42188 1.3594-0.75h0.046875c0.23438-0.1875 0.375-0.46875 0.5625-0.70312 0.46875-0.51562 0.9375-0.98438 1.2656-1.5469 0.23438-0.46875 0.32812-0.9375 0.46875-1.4062s0.375-0.89062 0.42188-1.4062c0.046875-0.65625-0.046875-1.3125-0.1875-2.0156-0.046875-0.32812 0-0.60938-0.09375-0.9375l-0.046875-0.09375-39.656-137.29c-4.2188-14.625-19.688-25.969-35.391-25.969h-0.51562l-127.31 2.0156c8.8125-12.422 11.578-28.734 6.6562-45.703-9.8438-34.125-47.484-61.547-84.188-61.547h-1.1719c-19.266 0.28125-35.344 7.8281-45.234 21.234-1.875 2.5312-3.375 5.25-4.6875 8.0156l-37.359 37.359s0 0.046875-0.046875 0.046875c-12.281 10.594-17.719 26.391-15.188 43.453l-41.859 0.65625c-8.4375 0.14062-15.844 3.6562-20.297 9.7031-1.5469 2.1094-2.5781 4.5-3.2812 6.9844l-44.906 44.859c-0.28125 0.28125-0.46875 0.65625-0.65625 0.98438-3.7969 5.1094-5.0156 11.719-3 18.656l39.609 137.06c0.14062 0.42188 0.51562 0.70312 0.75 1.0312-0.14062 1.3594 0.23438 2.8125 1.3125 3.8438 0.9375 0.9375 2.1562 1.4062 3.375 1.4062s2.4375-0.46875 3.375-1.4062l29.391-29.297c4.125-1.0781 8.5781-1.7344 13.219-1.8281h1.0312c30.328 0 61.078 21.656 70.922 49.266-17.203-3.0938-34.406-12.844-46.078-26.859-0.1875-0.23438-0.51562-0.375-0.75-0.60938-0.46875-0.46875-0.98438-0.9375-1.5469-1.2656-0.42188-0.23438-0.9375-0.32812-1.4062-0.46875s-0.9375-0.375-1.4062-0.42188c-0.70312-0.09375-1.4062 0.046875-2.1094 0.1875-0.28125 0.046875-0.51562 0-0.79688 0.046875h-0.046875c-0.51562 0.14062-0.98438 0.51562-1.5 0.79688-0.375 0.23438-0.84375 0.375-1.1719 0.65625 0 0-0.046875 0-0.046875 0.046875-0.28125 0.23438-0.375 0.51562-0.60938 0.75-0.42188 0.46875-0.89062 0.9375-1.2188 1.5-0.23438 0.46875-0.32812 0.9375-0.46875 1.4062s-0.375 0.89062-0.42188 1.4062 0.046875 0.98438 0.09375 1.5l-47.203 47.016c-0.14062 0.14062-0.23438 0.375-0.375 0.51562-0.1875 0.28125-0.42188 0.51562-0.5625 0.79688s-0.1875 0.5625-0.28125 0.84375-0.14062 0.5625-0.1875 0.89062c0 0.32812 0.046875 0.65625 0.09375 0.98438 0.046875 0.23438 0 0.42188 0.046875 0.65625l8.2031 28.453-18.562 0.28125c8.8125-12.422 11.578-28.734 6.6562-45.703-9.8438-34.125-47.484-61.547-84.188-61.547h-1.1719c-19.266 0.28125-35.344 7.8281-45.234 21.234-1.875 2.5312-3.375 5.25-4.6875 8.0156l-37.359 37.359s0 0.046875-0.046875 0.046875c-12.281 10.594-17.719 26.391-15.188 43.453l-41.859 0.65625c-8.4375 0.14062-15.844 3.6562-20.297 9.7031-1.5469 2.1094-2.5781 4.5-3.2812 6.9844l-44.906 44.859c-0.28125 0.28125-0.46875 0.65625-0.65625 0.98438-3.7969 5.1094-5.0156 11.719-3 18.656l39.609 137.06c0.14062 0.42188 0.51562 0.70312 0.75 1.0312-0.14062 1.3594 0.23438 2.8125 1.3125 3.8438 0.9375 0.9375 2.1562 1.4062 3.375 1.4062s2.4375-0.46875 3.375-1.4062l29.391-29.297c4.125-1.0781 8.5781-1.7344 13.219-1.8281 30.562-0.51562 61.922 21.328 71.906 49.219-17.203-3.0938-34.359-12.797-46.031-26.812-0.1875-0.23438-0.46875-0.32812-0.65625-0.5625-0.51562-0.46875-0.98438-0.98438-1.5938-1.3125-0.42188-0.23438-0.89062-0.28125-1.3594-0.42188s-0.9375-0.375-1.4531-0.42188c-0.65625-0.09375-1.3594 0.046875-2.0156 0.1875-0.28125 0.046875-0.60938 0-0.89062 0.09375h-0.046875c-0.51562 0.14062-0.9375 0.46875-1.4062 0.75-0.42188 0.23438-0.89062 0.375-1.2656 0.70312h-0.046875c-0.23438 0.1875-0.375 0.51562-0.60938 0.75-0.46875 0.46875-0.9375 0.98438-1.2656 1.5469-0.23438 0.46875-0.32812 0.9375-0.46875 1.4062s-0.375 0.89062-0.42188 1.4062 0.046875 0.98438 0.09375 1.5l-47.203 47.016c-0.14062 0.14062-0.23438 0.375-0.32812 0.51562-0.1875 0.28125-0.42188 0.51562-0.5625 0.84375-0.14062 0.28125-0.1875 0.5625-0.28125 0.84375s-0.14062 0.5625-0.1875 0.89062c0 0.32812 0.046875 0.65625 0.09375 0.98438 0.046875 0.23438 0 0.42188 0.046875 0.60938l38.766 134.21c3.8906 13.453 18.141 23.906 32.625 23.906h0.46875l134.11-2.1094c-11.25 12.094-15.234 29.578-9.9375 47.906 9.5156 33 45.891 59.438 81.422 59.438h1.125c14.438-0.23438 27.094-5.0625 36.375-13.312 0.51562-0.23438 1.0312-0.51562 1.4531-0.9375l39.891-39.844c7.5469-3.6094 13.969-8.7656 18.844-15.328 8.3906-11.344 11.25-25.641 8.3906-40.688l38.672-0.60938c5.7656-0.09375 10.875-1.9688 14.766-5.25 0.23438-0.14062 0.46875-0.23438 0.70312-0.46875l44.156-44.016c4.875-1.5469 9.0938-4.3125 12.047-8.25 4.3125-5.8594 5.5312-13.547 3.3281-21.188l-39.516-136.74c-0.09375-0.32812-0.32812-0.5625-0.42188-0.84375-0.1875-0.46875-0.42188-0.9375-0.70312-1.4062-0.28125-0.42188-0.60938-0.75-0.98438-1.0781-0.32812-0.32812-0.70312-0.65625-1.125-0.9375-0.46875-0.28125-0.9375-0.46875-1.4531-0.65625-0.28125-0.09375-0.51562-0.32812-0.84375-0.42188-0.14062-0.046875-0.28125 0-0.46875 0-0.51562-0.09375-1.0312-0.09375-1.5469-0.046875-0.51562 0-1.0312 0-1.5 0.14062-0.14062 0.046875-0.28125 0-0.46875 0.046875-0.32812 0.09375-0.5625 0.32812-0.84375 0.42188-0.46875 0.1875-0.9375 0.42188-1.4062 0.75-0.42188 0.28125-0.75 0.60938-1.0781 0.98438s-0.65625 0.70312-0.9375 1.125c-0.28125 0.46875-0.46875 0.9375-0.65625 1.4062-0.09375 0.28125-0.32812 0.5625-0.42188 0.84375-3.9844 16.125-18.75 26.344-38.578 26.672h-0.98438c-29.766 0-60.094-21.656-68.859-48.984 17.391 3.4688 34.5 13.5 46.219 27.609l0.14062 0.14062c0.046875 0.046875 0.09375 0.14062 0.14062 0.1875 0.28125 0.28125 0.60938 0.42188 0.9375 0.65625 0.1875 0.09375 0.32812 0.28125 0.5625 0.375 0.60938 0.28125 1.2656 0.42188 1.875 0.42188 0.98438 0 1.9688-0.375 2.8125-1.0312 0.09375-0.046875 0.1875-0.046875 0.28125-0.09375 0.046875-0.046875 0.09375-0.14062 0.14062-0.1875s0.14062-0.046875 0.1875-0.14062l47.109-46.922h0.42188c0.14062 0 0.28125 0.046875 0.42188 0.046875 0.70312 0 1.4062-0.09375 2.1094-0.28125h0.046875c0.46875-0.14062 0.89062-0.46875 1.3594-0.70312s0.9375-0.42188 1.3594-0.70312h0.046875c0.23438-0.1875 0.375-0.46875 0.5625-0.70312 0.46875-0.51562 0.9375-0.98438 1.2656-1.5938 0.23438-0.42188 0.32812-0.9375 0.46875-1.4062s0.375-0.89062 0.42188-1.4062c0.09375-0.65625-0.046875-1.3594-0.1875-2.0156-0.046875-0.28125 0-0.60938-0.09375-0.89062l-0.046875-0.09375-9.7031-33.656 23.156-0.375c-11.297 12.094-15.234 29.578-9.9375 47.906 9.5156 33 45.891 59.438 81.422 59.438h1.125c14.438-0.23438 27.094-5.0625 36.375-13.312 0.51562-0.23438 1.0312-0.51562 1.4531-0.9375l39.891-39.844c7.5469-3.6094 13.969-8.7656 18.844-15.375 8.3906-11.344 11.297-25.641 8.3438-40.688l38.672-0.60938c5.7656-0.09375 10.875-1.9688 14.766-5.25 0.23438-0.14062 0.46875-0.23438 0.70312-0.46875l44.203-44.016c4.875-1.5469 9.0938-4.3125 12.047-8.25 4.3125-5.8594 5.5312-13.547 3.3281-21.188zm-164.95-168.79c-0.89062-9.2344 1.1719-17.766 6.1875-24.562 6.9844-9.4688 18.75-14.766 33.141-15h0.9375c19.406 0 40.219 9.7031 54.469 24.984l-42.469 42.328c-13.875-14.719-33-24.891-52.266-27.75zm-251.63-213.56 0.14063-0.14062c0.046874-0.046875 0.14062-0.046875 0.1875-0.09375l25.969-25.969c-0.42188 6.5156 0.32812 13.359 2.3438 20.297 4.5469 15.656 14.906 30.141 28.734 41.156l-69.328 1.0781c-2.5781-14.531 1.5938-27.562 12-36.328zm-126.52 115.73c-1.3594-4.7812-0.32813-9 2.8125-11.812l36.469-36.422c0.046874 0.1875 0.046874 0.375 0.09375 0.5625l39.609 137.06c0.14063 0.51562 0.42188 0.89062 0.65625 1.3594v0.14062l-41.391 41.25-38.203-132.14zm164.21 163.4c-9.6562-33.328-46.641-59.906-82.547-59.438-0.60938 0-1.1719 0.09375-1.7812 0.14062l6.5156-6.5156c3.7031 0.32812 7.2656-1.9219 8.1562-5.6719 3.9844-16.125 18.75-26.344 38.578-26.672h0.98438c30.328 0 61.359 22.453 69.469 50.484 3.6094 12.469 1.9688 24.234-4.5938 33.141-6.9844 9.4688-18.75 14.766-33.141 15h-0.9375c-0.1875 0-0.375-0.046875-0.5625-0.046875-0.046875-0.14062-0.046875-0.32812-0.09375-0.46875zm-108.38 29.906 41.25-41.109 19.781 68.484-52.875 0.84375zm-179.81-4.9219 0.14062-0.14062c0.046875-0.046875 0.14062-0.046875 0.1875-0.09375l25.969-25.969c-0.42188 6.5156 0.32812 13.359 2.3438 20.297 4.5469 15.656 14.906 30.141 28.734 41.156l-69.328 1.0781c-2.5781-14.531 1.5938-27.562 12-36.328zm-126.52 115.69c-1.3594-4.7344-0.32812-9 2.8125-11.766l36.469-36.422c0.046875 0.1875 0.046875 0.375 0.09375 0.5625l39.609 137.06c0.14062 0.51562 0.42188 0.89062 0.65625 1.3594v0.14062l-41.391 41.25-38.203-132.14zm164.26 163.45c-9.6562-33.328-46.688-60.047-82.547-59.438-0.60938 0-1.1719 0.09375-1.7812 0.14062l6.5156-6.5156c3.7031 0.32812 7.2656-1.9219 8.1562-5.6719 3.9844-16.125 18.75-26.344 38.578-26.672h0.98437c30.328 0 61.359 22.453 69.469 50.484 3.6094 12.469 1.9688 24.281-4.5938 33.141-6.9844 9.4688-18.75 14.766-33.141 15-0.51563 0-1.0312-0.09375-1.5-0.09375-0.046876-0.14062-0.046876-0.28125-0.09375-0.42188zm-108.38 29.859 41.25-41.109 36.094 124.92c1.9219 6.75 6.3281 12.703 11.953 17.25l-45 40.172c-2.9531-2.7656-5.25-6.1406-6.2812-9.75zm301.08 240.89c-7.6875 8.0625-19.266 12.609-32.578 12.844h-0.98437c-31.547 0-63.797-23.391-72.234-52.547-5.625-19.5 0.89063-37.125 17.062-46.031 0.1875-0.09375 0.32813-0.28125 0.51563-0.42188 0.28125-0.1875 0.51562-0.375 0.75-0.65625 0.1875-0.23438 0.32812-0.51562 0.51562-0.75 0.14063-0.28125 0.32813-0.51562 0.42188-0.79688 0.09375-0.32812 0.14062-0.65625 0.1875-0.98438 0.046874-0.23438 0.14062-0.42188 0.14062-0.65625 0-0.09375-0.046874-0.14062-0.046874-0.1875 0-0.32812-0.09375-0.60938-0.1875-0.89062-0.09375-0.32812-0.14063-0.65625-0.28125-0.9375-0.046876-0.046875-0.046876-0.14062-0.046876-0.1875-0.09375-0.1875-0.28125-0.32812-0.42187-0.46875-0.1875-0.28125-0.375-0.5625-0.65625-0.75-0.23438-0.1875-0.46875-0.32812-0.75-0.46875s-0.51563-0.32812-0.79688-0.42188-0.60937-0.14062-0.9375-0.1875c-0.23437-0.046875-0.42187-0.14062-0.65625-0.14062h-0.09375l-148.22 2.3438c-3.0469 0.046875-6.1406-0.65625-9.0938-1.875l45.094-40.266c4.7344 2.1562 9.7969 3.4688 14.953 3.4688h0.51562l128.06-2.0156c-8.8125 12.422-11.578 28.734-6.6562 45.703 9.8438 34.125 47.484 61.547 84.188 61.547h1.1719c2.7656-0.046875 5.25-0.5625 7.875-0.89062l-26.766 26.719zm111-97.922-41.25 0.65625c-5.0156-14.25-14.672-27.281-27.375-37.453l113.3-1.7812-34.688 34.594c-2.25 2.4844-5.7656 3.9375-9.9375 3.9844zm-18.656-164.06h1.1719c18.422-0.28125 33.938-7.6875 43.734-19.641l34.219 118.36c0.89062 3.0938 0.5625 5.8125-0.9375 7.8281-1.6406 2.2031-4.5469 3.4688-8.25 3.5156l-147.47 2.3438h-0.046876c-1.0312 0-2.0156 0.23438-2.9062 0.65625-0.46875 0.1875-0.84375 0.5625-1.2656 0.84375-0.375 0.28125-0.84375 0.46875-1.1719 0.79688-0.70312 0.70312-1.2656 1.5469-1.6406 2.5312v0.046875c-0.1875 0.46875-0.14063 0.9375-0.23438 1.4062-0.09375 0.51562-0.28125 0.98438-0.28125 1.5v0.046875c0 0.89062 0.23438 1.7344 0.5625 2.5312 0.375 1.0312 0.9375 1.9688 1.7344 2.7656 0.09375 0.09375 0.23437 0.14062 0.375 0.23438 0.65625 0.5625 1.3594 1.0781 2.1562 1.3594 0.046874 0 0.046874 0.046875 0.046874 0.046875 21.375 8.3906 38.719 26.25 44.297 45.469 3.6094 12.469 1.9688 24.281-4.5938 33.141-6.9844 9.4688-18.75 14.766-33.141 15h-0.98437c-30.328 0-61.359-22.453-69.469-50.484-5.25-18.141 0.79687-34.5 15.703-42.75 0.32813-0.1875 0.51563-0.46875 0.79688-0.65625 0.42187-0.32812 0.89062-0.60938 1.2188-1.0312 0.32812-0.375 0.5625-0.79688 0.79687-1.2188 0.23438-0.42188 0.51563-0.84375 0.65625-1.3125 0.1875-0.51562 0.23438-1.0312 0.28125-1.5938 0.046876-0.375 0.1875-0.65625 0.1875-1.0312 0-0.09375-0.046874-0.1875-0.046874-0.32812-0.046876-0.51562-0.1875-0.98438-0.32813-1.4531-0.14062-0.51562-0.23437-1.0312-0.46875-1.5-0.046874-0.09375-0.046874-0.23438-0.09375-0.32812-0.1875-0.32812-0.46875-0.51562-0.65625-0.75-0.32812-0.42188-0.65625-0.89062-1.0312-1.2188s-0.75-0.51562-1.1719-0.79688c-0.42188-0.23438-0.84375-0.51562-1.3125-0.65625-0.46875-0.1875-0.98438-0.23438-1.5-0.28125-0.32813-0.046875-0.65625-0.1875-1.0312-0.1875h-0.14063l-148.22 2.3438c-8.8125 0.046875-18.609-6.8438-20.953-14.906l-31.5-109.03c14.672 9.7031 31.781 15.328 48.469 15.328h1.1719c19.266-0.28125 35.344-7.8281 45.234-21.234 9.4688-12.797 11.953-29.344 6.9844-46.5-9.8438-34.125-47.484-61.547-84.188-61.547h-1.1719c-18.422 0.28125-33.938 7.6875-43.734 19.641l-35.109-121.55c-0.89062-3.0938-0.5625-5.8125 0.9375-7.8281 1.6406-2.2031 4.5469-3.4688 8.25-3.5156l148.08-2.3438h0.09375c0.09375 0 0.14062-0.046875 0.23438-0.046875 0.84375-0.046875 1.6406-0.23438 2.3906-0.51562 0.28125-0.09375 0.51562-0.23438 0.75-0.375 0.5625-0.28125 1.0781-0.65625 1.5469-1.0781 0.1875-0.1875 0.42188-0.32812 0.5625-0.51562 0.51562-0.60938 0.98438-1.2656 1.3125-2.0156 0.046875-0.09375 0.09375-0.14062 0.14062-0.28125v-0.046875c0.1875-0.46875 0.14062-0.9375 0.23438-1.4062 0.09375-0.51562 0.28125-0.98438 0.28125-1.5v-0.046875c0-1.0312-0.23438-2.0156-0.65625-2.9062-0.28125-0.65625-0.75-1.1719-1.1719-1.6875-0.1875-0.23438-0.28125-0.51562-0.51562-0.75-0.70312-0.70312-1.5938-1.2656-2.5312-1.6406-21.375-8.3906-38.719-26.25-44.297-45.469-3.6094-12.469-1.9688-24.281 4.5938-33.141 6.9844-9.4688 18.75-14.766 33.141-15h0.98438c30.328 0 61.359 22.453 69.469 50.484 5.25 18.141-0.79688 34.5-15.703 42.75-0.32812 0.1875-0.51562 0.46875-0.79688 0.65625-0.42188 0.32812-0.84375 0.60938-1.2188 1.0312-0.32812 0.375-0.5625 0.79688-0.79688 1.2188s-0.51562 0.84375-0.65625 1.3125c-0.1875 0.51562-0.23438 1.0312-0.28125 1.5469-0.046875 0.375-0.1875 0.65625-0.1875 1.0312 0 0.09375 0.046875 0.1875 0.046875 0.32812 0.046875 0.46875 0.1875 0.9375 0.32812 1.4531s0.23438 1.0312 0.46875 1.5c0.046875 0.09375 0.046875 0.23438 0.09375 0.32812 0.1875 0.32812 0.46875 0.51562 0.65625 0.75 0.32812 0.42188 0.65625 0.89062 1.0312 1.2188s0.75 0.51562 1.1719 0.79688c0.42188 0.23438 0.84375 0.51562 1.3125 0.65625 0.46875 0.1875 0.98438 0.23438 1.5 0.28125 0.32812 0.046875 0.65625 0.1875 1.0312 0.1875h0.14062l111.38-1.7812 36.094-0.5625h0.28125c8.7656 0 18.375 6.8906 20.672 14.906l32.438 112.22c-15.047-9.9844-32.578-15.656-49.688-15.328-19.266 0.28125-35.344 7.8281-45.234 21.234-9.4688 12.797-11.953 29.344-6.9844 46.5 9.8438 34.125 47.484 61.547 84.188 61.547zm-71.109-74.391c-0.89062-9.2344 1.1719-17.766 6.1875-24.562 6.9844-9.4688 18.75-14.766 33.141-15 19.641-0.23438 40.875 9.4688 55.359 24.984l-42.469 42.328c-13.875-14.719-33-24.891-52.266-27.75zm229.22 32.25c-7.6875 8.0625-19.266 12.609-32.625 12.844h-0.98438c-31.547 0-63.797-23.391-72.234-52.547-5.625-19.5 0.89062-37.172 17.062-46.031 0.1875-0.09375 0.32812-0.28125 0.51562-0.42188 0.28125-0.1875 0.51562-0.375 0.75-0.65625 0.1875-0.23438 0.32812-0.51562 0.51562-0.75 0.14062-0.28125 0.32812-0.51562 0.42188-0.79688 0.09375-0.32812 0.14062-0.65625 0.1875-0.98438 0.046875-0.23438 0.14062-0.42188 0.14062-0.65625 0-0.09375-0.046875-0.14062-0.046875-0.1875 0-0.32812-0.14062-0.60938-0.1875-0.9375-0.09375-0.32812-0.14062-0.60938-0.28125-0.9375-0.046875-0.046875-0.046875-0.14062-0.046875-0.1875-0.09375-0.1875-0.28125-0.32812-0.42188-0.46875-0.1875-0.28125-0.375-0.5625-0.65625-0.75-0.23438-0.1875-0.46875-0.32812-0.75-0.46875s-0.51562-0.32812-0.84375-0.42188c-0.28125-0.09375-0.60938-0.14062-0.9375-0.1875-0.23438-0.046875-0.42188-0.14062-0.65625-0.14062h-0.09375l-39.844 0.60938-10.875-37.688 82.078-1.3125c-8.8125 12.422-11.578 28.734-6.6562 45.703 9.8438 34.125 47.484 61.547 84.188 61.547h1.1719c2.7656-0.046875 5.25-0.5625 7.875-0.89062zm51.797-56.156c-6.9844 9.4688-18.75 14.766-33.141 15-30.656 0.42188-62.25-22.172-70.406-50.484-5.25-18.141 0.79688-34.5 15.703-42.75 0.32812-0.1875 0.51562-0.46875 0.79688-0.65625 0.42188-0.32812 0.89062-0.60938 1.2188-1.0312 0.32812-0.375 0.5625-0.79688 0.79688-1.2188s0.51562-0.84375 0.65625-1.3125c0.1875-0.51562 0.23438-1.0312 0.28125-1.5469 0.046875-0.375 0.1875-0.65625 0.1875-1.0312 0-0.09375-0.046875-0.1875-0.09375-0.32812-0.046875-0.51562-0.1875-0.98438-0.32812-1.5s-0.23438-0.98438-0.46875-1.4531c-0.046875-0.09375-0.046875-0.1875-0.09375-0.28125-0.1875-0.32812-0.46875-0.51562-0.65625-0.79688-0.32812-0.46875-0.65625-0.89062-1.0781-1.2656-0.32812-0.28125-0.70312-0.46875-1.0781-0.70312-0.46875-0.28125-0.9375-0.5625-1.4531-0.75-0.46875-0.14062-0.9375-0.1875-1.4062-0.23438-0.375-0.046875-0.75-0.23438-1.125-0.1875l-106.41 1.6875-11.906-41.203c-4.2188-14.625-19.688-25.969-35.391-25.969h-0.51562l-30.094 0.46875-16.359-56.578c14.672 9.7031 31.781 15.328 48.469 15.328h1.1719c19.266-0.28125 35.344-7.8281 45.234-21.234 9.4688-12.797 11.953-29.297 6.9844-46.5-9.9844-34.5-48.234-62.156-85.359-61.5-18.422 0.28125-33.938 7.6406-43.734 19.641l-35.109-121.55c-0.89062-3.0938-0.5625-5.8125 0.9375-7.8281 1.6406-2.2031 4.5469-3.4688 8.25-3.5156l148.08-2.3438h0.09375c0.09375 0 0.14062-0.046875 0.23438-0.046875 0.84375-0.046875 1.6406-0.23438 2.3906-0.51562 0.28125-0.09375 0.51562-0.23438 0.75-0.375 0.5625-0.28125 1.0781-0.65625 1.5938-1.0781 0.1875-0.1875 0.375-0.32812 0.5625-0.51562 0.51562-0.60938 0.98438-1.2656 1.3125-2.0156 0.046875-0.09375 0.09375-0.14062 0.14062-0.23438v-0.046875c0.1875-0.51562 0.1875-1.0312 0.28125-1.5469 0.09375-0.46875 0.28125-0.89062 0.23438-1.3594v-0.046875c0-1.0312-0.23438-2.0156-0.60938-2.9062s-0.9375-1.7344-1.6406-2.3906c-0.09375-0.09375-0.28125-0.14062-0.375-0.23438-0.65625-0.5625-1.3125-1.0312-2.1094-1.3594l-0.046875-0.046875c-21.375-8.3906-38.719-26.25-44.297-45.469-3.6094-12.469-1.9688-24.281 4.5938-33.141 6.9844-9.4688 18.75-14.766 33.141-15h0.98438c30.328 0 61.359 22.453 69.469 50.484 5.25 18.141-0.75 34.5-15.703 42.75-0.32812 0.1875-0.51562 0.46875-0.79688 0.65625-0.42188 0.32812-0.84375 0.60938-1.2188 1.0312-0.32812 0.375-0.5625 0.79688-0.79688 1.2188s-0.51562 0.84375-0.65625 1.3125c-0.1875 0.51562-0.23438 1.0312-0.28125 1.5469-0.046875 0.375-0.1875 0.65625-0.1875 1.0312 0 0.09375 0.046875 0.1875 0.046875 0.32812 0.046875 0.51562 0.1875 0.98438 0.32812 1.5s0.23438 0.98438 0.46875 1.4531c0.046875 0.09375 0.046875 0.1875 0.09375 0.28125 0.1875 0.32812 0.46875 0.51562 0.65625 0.79688 0.32812 0.46875 0.65625 0.89062 1.0781 1.2656 0.32812 0.28125 0.70312 0.46875 1.0781 0.70312 0.46875 0.28125 0.9375 0.5625 1.4531 0.75 0.46875 0.14062 0.9375 0.1875 1.4531 0.23438 0.375 0.046875 0.70312 0.1875 1.125 0.1875l147.47-2.3438h0.28125c8.7656 0 18.375 6.8906 20.672 14.906l32.438 112.22c-15.047-9.9375-32.625-15.656-49.688-15.328-19.266 0.28125-35.344 7.8281-45.234 21.234-9.4688 12.797-11.953 29.344-6.9844 46.5 9.8438 34.125 47.484 61.547 84.188 61.547h1.1719c18.422-0.28125 33.938-7.6875 43.734-19.641l34.219 118.36c0.89062 3.0938 0.5625 5.8125-0.9375 7.8281-1.6406 2.2031-4.5469 3.4688-8.25 3.5156l-147.47 2.3438h-0.046875c-1.0312 0-2.0156 0.23438-2.9062 0.65625-0.51562 0.23438-0.89062 0.60938-1.3125 0.9375-0.375 0.28125-0.75 0.42188-1.0781 0.75-0.70312 0.70312-1.2656 1.5469-1.6406 2.5312v0.046875c-0.1875 0.46875-0.14062 0.9375-0.23438 1.4062-0.09375 0.51562-0.28125 0.98438-0.28125 1.5v0.046875c0 0.98438 0.23438 1.9219 0.60938 2.7656 0.375 0.9375 0.9375 1.8281 1.6875 2.5312 0.09375 0.09375 0.28125 0.14062 0.375 0.23438 0.65625 0.5625 1.3125 1.0312 2.1094 1.3594l0.046875 0.046875c21.375 8.3906 38.719 26.25 44.297 45.469 3.6094 12.469 1.9688 24.281-4.5938 33.141zm59.25-41.766-41.25 0.65625c-5.0156-14.25-14.672-27.281-27.375-37.453l113.3-1.7812-34.734 34.594c-2.25 2.4844-5.7656 3.8906-9.9375 3.9844z"/>
                    </svg>
                  </div>
                </div>
                <h3 className="card-title">Tudo Igual</h3>
                <p className="card-description">
                  As mesmas peças em todo lugar. Onde está a personalidade?
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* A Solução Section */}
      <section id="porque" className="section solution-section" aria-labelledby="solution-title">
        <div className="container">
          <div className="solution-content">
            <div className="solution-text">
              <h4 className="solution-subheader">A SOLUÇÃO</h4>
              <h3 id="solution-title" className="solution-title">A Modify traz clareza</h3>
              <h5 className="solution-subtitle">Criamos um marketplace que valoriza a transparência.</h5>
              <p className="solution-description">
                Cada peça mostra caimento, materiais e construção, em um layout visual e fácil de ler. Para você escolher com confiança e valorizar quem cria.
              </p>
              <p className="solution-description">
                Chega de incerteza: você compra sabendo exatamente como veste e no que está investindo — menos dúvidas, menos trocas, mais uso real.
              </p>
              
              <div className="solution-chips">
                <div className="solution-chip">
                  <div className="chip-icon">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="2"/>
                      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2"/>
                    </svg>
                  </div>
                  <span>Transparência Total</span>
                </div>
                <div className="solution-chip">
                  <div className="chip-icon">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" stroke="currentColor" strokeWidth="2"/>
                      <path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="2"/>
                    </svg>
                  </div>
                  <span>Compra Segura</span>
                </div>
                <div className="solution-chip">
                  <div className="chip-icon">
                    <svg width="24" height="24" viewBox="0 0 1200 1200" fill="none" stroke="currentColor" strokeWidth="12">
                      <path d="m582.91 613.57c42.484 0 84.016-12.598 119.34-36.203 35.328-23.605 62.859-57.152 79.117-96.406 16.258-39.25 20.508-82.441 12.219-124.11-8.2891-41.668-28.75-79.945-58.793-109.98-30.043-30.039-68.32-50.496-109.99-58.781-41.668-8.2852-84.859-4.0273-124.11 12.234-39.25 16.262-72.797 43.797-96.395 79.125-23.602 35.324-36.195 76.859-36.191 119.34 0.0625 56.949 22.715 111.55 62.984 151.81 40.27 40.266 94.871 62.914 151.82 62.969zm0-392.09c47.023 0 92.121 18.68 125.38 51.93 33.25 33.254 51.93 78.352 51.93 125.38 0 47.023-18.68 92.121-51.93 125.38-33.254 33.25-78.352 51.93-125.38 51.93-47.023 0-92.121-18.68-125.38-51.93-33.25-33.254-51.93-78.352-51.93-125.38 0.050781-47.008 18.746-92.078 51.984-125.32 33.242-33.238 78.312-51.934 125.32-51.984z" fill="currentColor"/>
                      <path d="m828.77 649.43c21.844-4.6875 44.414-11.391 57.891-29.906 15.703-21.562 12.258-50.109 9.2344-75.305-1.9453-16.195-3.9609-32.812-0.39844-43.875 3.2812-10.102 14.414-21.984 25.148-33.492 17.695-18.891 37.734-40.312 37.734-67.969s-20.039-49.219-37.734-68.086c-10.734-11.484-21.867-23.438-25.148-33.492-3.5625-10.945-1.5469-27.68 0.39844-43.852 3.0234-25.289 6.4453-53.836-9.2344-75.328-15.68-21.492-44.203-27.305-69.258-32.203-15.844-3.1641-32.25-6.375-41.344-12.984s-16.898-20.953-24.633-34.945c-12.445-22.477-26.531-47.953-52.477-56.391-24.938-8.0859-50.789 3.8906-73.57 14.438-15.023 7.0312-30.469 14.062-42.469 14.062s-27.445-7.1953-42.469-14.062c-22.781-10.547-48.633-22.523-73.57-14.438-25.945 8.4375-40.031 33.914-52.477 56.391-7.7344 14.062-15.75 28.477-24.633 34.945s-25.5 9.8203-41.367 12.914c-24.961 4.8984-53.391 10.43-69.234 32.273s-12.258 50.109-9.2344 75.305c1.9453 16.172 3.9609 32.812 0.39844 43.852-3.2812 10.125-14.414 22.008-25.148 33.516-17.695 18.891-37.734 40.312-37.734 67.969s20.039 49.219 37.734 67.969c10.734 11.508 21.867 23.438 25.148 33.492 3.5625 10.969 1.5469 27.703-0.39844 43.875-3.0234 25.195-6.4688 53.742 9.2344 75.305 12.844 17.648 33.961 24.633 54.844 29.25l-163.71 378.7c-2.0898 4.8164-2.0625 10.285 0.070313 15.082 2.1367 4.7969 6.1797 8.4805 11.156 10.152 4.9766 1.6719 10.426 1.1797 15.023-1.3516l175.12-96.562 49.57 193.76c0.96484 3.793 3.0938 7.1875 6.0859 9.7109 2.9922 2.5195 6.6992 4.043 10.602 4.3516h1.4766c3.6562 0 7.2344-1.0703 10.289-3.0781 3.0586-2.0078 5.4609-4.8633 6.9141-8.2188l124.64-288.23 124.64 288.28c1.4531 3.3555 3.8555 6.2109 6.9141 8.2188 3.0547 2.0078 6.6328 3.0781 10.289 3.0781h1.4766c3.9023-0.30859 7.6094-1.832 10.602-4.3516 2.9922-2.5234 5.1211-5.918 6.0859-9.7109l49.57-193.71 175.12 96.562c4.5977 2.5312 10.047 3.0234 15.023 1.3516 4.9766-1.6719 9.0195-5.3555 11.156-10.152 2.1328-4.7969 2.1602-10.266 0.070313-15.082zm-519.4-51.984c-7.0312-9.6328-4.6875-29.531-2.3438-48.75 2.3438-20.203 4.9453-41.109-1.1484-59.93-5.8828-18.047-19.898-33.023-33.445-47.531s-27.609-29.508-27.609-42.445 14.062-27.938 27.609-42.445 27.562-29.484 33.445-47.555c6.0938-18.75 3.5859-39.703 1.1484-59.906-2.3438-19.219-4.6875-39.117 2.3438-48.75 7.0312-9.6328 26.977-13.734 46.125-17.484 19.875-3.8672 40.43-7.8984 56.25-19.406 15.82-11.508 25.664-29.531 35.367-47.086 9.7031-17.555 19.477-35.016 31.336-38.812 1.9102-0.58984 3.9062-0.875 5.9062-0.84375 10.898 0 25.781 7.0312 40.312 13.641 18.75 8.6719 38.039 17.625 58.242 17.625 20.203 0 39.539-8.9531 58.219-17.625 17.367-8.0391 35.297-16.406 46.242-12.797 11.859 3.8672 21.727 21.656 31.242 38.883 9.5156 17.227 19.664 35.648 35.367 47.016 15.703 11.367 36.375 15.539 56.25 19.406 19.148 3.75 38.953 7.6172 46.125 17.484 7.1719 9.8672 4.6875 29.508 2.3438 48.75-2.3438 20.203-4.9453 41.109 1.1484 59.906 5.8594 18.07 19.875 33.047 33.445 47.531 13.57 14.484 27.609 29.531 27.609 42.469s-14.062 27.938-27.609 42.445-27.586 29.484-33.445 47.531c-6.0938 18.75-3.5859 39.703-1.1484 59.93 2.3438 19.219 4.6875 39.094-2.3438 48.75s-26.977 13.734-46.125 17.461c-19.875 3.8906-40.43 7.8984-56.25 19.406s-25.664 29.531-35.367 47.109c-9.5156 17.203-19.383 35.016-31.242 38.859-10.945 3.5625-28.875-4.6875-46.242-12.773-18.75-8.6719-38.039-17.648-58.219-17.648-20.18 0-39.539 8.9766-58.242 17.648-17.344 8.0391-35.273 16.406-46.219 12.773-11.859-3.8438-21.727-21.656-31.242-38.859-9.7031-17.578-19.758-35.742-35.367-47.109s-36.375-15.516-56.25-19.406c-19.148-3.7266-38.953-7.5938-46.219-17.461zm134.51 488.51-41.977-164.06c-1.4531-5.6094-5.4141-10.23-10.734-12.523-5.3242-2.293-11.402-1.9961-16.477 0.80469l-148.22 81.727 144.91-335.16c6.5312 1.5469 12.746 4.2031 18.375 7.8516 8.8828 6.4688 16.898 20.93 24.633 34.922 12.445 22.5 26.531 47.977 52.477 56.391 5.5938 1.8047 11.441 2.707 17.32 2.6719 15.82 0 31.641-6 46.477-12.633l30.164 69.75zm343.73-175.78c-5.0742-2.8008-11.152-3.0977-16.477-0.80469-5.3203 2.293-9.2812 6.9141-10.734 12.523l-41.977 164.06-153.38-354.91c5.7148-2.1836 11.746-3.4258 17.859-3.6797 11.93 0 27.445 7.1953 42.469 14.062 22.781 10.57 48.633 22.547 73.57 14.438 25.945-8.4141 40.031-33.891 52.477-56.391 7.7344-14.062 15.75-28.453 24.633-34.922 4.7305-3.1523 9.9375-5.5273 15.422-7.0312l144.54 334.24z" fill="currentColor"/>
                    </svg>
                  </div>
                  <span>Qualidade Verificada</span>
                </div>
              </div>
            </div>
            
            <div className="solution-visual">
              <img 
                src={clothingInMovementImage} 
                alt="Roupas em movimento - composição de moda casual com acessórios representando estilo e movimento" 
                className="solution-image-real"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Nossos Diferenciais Section */}
      <section id="differentials" className="section differentials-section" aria-labelledby="differentials-title">
        <div className="container">
          <div className="differentials-content">
            <h4 className="differentials-subheader">NOSSA PROPOSTA</h4>
            <h2 id="differentials-title" className="differentials-title">Como fazemos diferente</h2>
            
            <div className="differentials-grid">
              <div className="differential-card">
                <div className="card-icon">
                  <div className="icon-container">
                    <svg width="40" height="40" viewBox="0 0 1200 1200" fill="none">
                      <path d="m933.94 66.719 199.4 199.4c37.688 37.688 37.688 99.141 0 136.82l-730.45 730.45c-37.688 37.688-99.188 37.688-136.82 0l-199.4-199.4c-37.688-37.688-37.688-99.188 0-136.82l730.45-730.45c37.688-37.688 99.188-37.688 136.82 0zm-142.13 86.719 81.094 81.094-40.734 40.734-81.094-81.094-108.7 108.7 81.094 81.094-40.734 40.734-81.094-81.094-108.7 108.7 81.094 81.094-40.734 40.734-81.094-81.094-108.7 108.7 81.094 81.094-40.734 40.734-81.094-81.094-108.7 108.7 81.094 81.094-40.734 40.734-81.094-81.094-46.031 45.984c-15.188 15.188-15.188 40.219 0 55.406l199.45 199.36c15.188 15.188 40.219 15.188 55.406 0l730.45-730.45c15.188-15.188 15.188-40.219 0-55.406l-199.36-199.36c-15.188-15.188-40.219-15.188-55.406 0z" fill="currentColor" fillRule="evenodd"/>
                    </svg>
                  </div>
                </div>
                <h3 className="card-title">Guia de Medidas por Peça</h3>
                <p className="card-description">
                  Cada produto tem um guia completo de medidas por peça. Escolha com confiança, reduza trocas. Nunca mais erre o tamanho.
                </p>
              </div>
              
              <div className="differential-card">
                <div className="card-icon">
                  <div className="icon-container">
                    <svg width="48" height="48" viewBox="0 0 1200 1200" fill="none">
                      <path d="m1143.2 449.58c-3.6094-43.641-24-83.203-57.375-111.47s-75.891-41.812-119.39-38.156c-40.406 3.375-77.203 21.234-104.86 50.297-20.016-7.4062-41.531-10.547-63.516-8.7188-39.656 3.2812-75.656 21.797-101.3 52.125-15.984 18.797-26.719 40.781-31.734 64.5-0.70312 0.046875-1.3594-0.14062-2.0625-0.09375-15.75 1.7344-28.359 12.75-32.062 28.031-11.531 47.344-8.0156 86.297 10.312 115.73 7.875 12.75 16.969 21.469 26.578 30.609 10.922 10.406 22.172 21.141 34.219 40.453 2.9062 4.5938 5.4375 9.0938 7.6406 15.047-15.469 16.312-52.641 57.562-93.609 117.61-56.859-129.19-122.63-248.9-144.37-276l0.375-1.875c2.3906-4.1719 5.1562-8.25 8.5781-12.609 13.641-18.281 25.781-28.031 37.594-37.5 10.312-8.2969 20.062-16.125 28.875-27.984 20.906-27.891 27.656-66.516 20.156-114.75-2.4375-15.562-13.969-27.562-29.438-30.562-0.70313-0.14062-1.3594 0-2.0625-0.09375-3.0469-23.859-12.047-46.969-26.203-66.938-37.172-52.219-102.05-73.031-160.55-57.047-25.125-31.406-60.281-52.359-100.31-59.109-43.125-7.2656-86.578 2.625-122.21 27.938-71.016 50.438-89.484 147.47-43.828 220.31-12.188 17.625-20.578 37.781-24.281 59.531-6.6562 39.188 2.3438 78.609 25.406 111 14.203 19.969 32.766 35.812 54.469 46.594-0.14062 0.65625-0.46875 1.2188-0.5625 1.9219-2.25 15.703 5.2969 30.656 19.219 38.062 43.031 22.922 81.703 29.25 115.03 18.797 14.062-4.4531 24.609-11.062 35.766-18.094 12.844-8.0625 26.062-16.359 48.047-23.25 6.375-2.1094 12.75-3.6094 20.438-4.3594 23.391 29.531 112.59 198.05 167.81 340.26 0.14062 0.5625 0.46875 1.5 0.65625 2.0156 14.016 36.188 30.328 94.266 38.812 125.68 2.25 8.3438 9.8438 13.875 18.094 13.875 1.5938 0 3.2812-0.1875 4.875-0.65625l77.484-20.906c9.9844-2.7188 15.938-12.984 13.219-23.016l-4.0781-15.281c-6.375-24.094-14.859-56.156-22.5-79.078 50.062-89.062 106.22-152.86 130.03-177 6 1.7812 12.281 4.0781 18.75 6.75 21.047 8.625 33.516 18 45.562 27.094 10.5 7.9219 20.438 15.375 34.125 21 32.203 13.219 71.25 10.219 116.16-9 14.484-6.2344 23.25-20.484 22.359-36.328-0.046875-0.65625-0.32812-1.2188-0.375-1.8281 22.5-8.8125 42.328-23.062 58.172-41.859 41.391-48.891 45.516-116.95 15.562-169.78 24.188-32.109 35.766-71.438 32.391-111.84zm-1028.9 68.484c-35.531-49.922-23.719-119.53 26.297-155.11 11.062-7.7812 22.688-13.359 34.922-16.594 6-1.6875 12.188-2.8125 18.797-3.5156 10.312-1.0781 17.812-10.266 16.734-20.578-1.0312-10.312-10.219-17.625-20.578-16.734-8.625 0.89062-17.062 2.4844-24.797 4.6406-16.312 4.3125-32.016 11.719-46.781 22.172-3.4219 2.4375-6.6562 5.0625-9.8438 7.7344-28.172-54.891-12.656-123.74 39.094-160.55 27.469-19.547 60.938-27.188 94.219-21.516 26.953 4.5469 51.094 17.531 70.172 37.5-3.5156 2.1094-7.0312 4.2188-10.453 6.6562-14.062 9.9375-26.297 22.312-36.234 36.656-4.6406 6.6562-8.7656 13.828-12.609 22.031-4.4062 9.375-0.42187 20.531 8.9531 24.984 9.2812 4.4531 20.531 0.42188 24.938-8.9531 2.9531-6.2812 6.0938-11.719 9.5156-16.688 7.4531-10.781 16.594-19.969 27.141-27.469 49.969-35.531 119.58-23.812 155.16 26.156 13.266 18.609 19.969 40.125 20.156 62.391 0 0.046875-0.046875 0.046875-0.09375 0.09375-7.6406 12.703-16.547 24.422-26.484 34.922-15.984 16.969-29.531 25.594-43.922 34.781-10.875 6.8906-22.078 14.062-33.422 24.375-45.562-44.812-96.094-45.609-98.438-45.656h-0.09375c-7.6406 0-14.531 4.6406-17.391 11.719-0.84375 2.1562-19.125 48.844 10.078 109.03-13.406 7.4062-23.672 15.469-33.609 23.344-13.359 10.594-25.969 20.578-47.25 30.094-13.312 5.9062-27.516 10.406-42.094 13.5-21.141-7.8281-39.188-21.188-52.172-39.469zm798.94 267.42c-9.1875-3.7969-16.547-9.2812-25.828-16.312-12.656-9.5156-28.406-21.375-53.859-31.781-7.6406-3.1406-15.141-5.8594-22.453-8.0625-14.531-4.2656-29.766 0-39.609 10.781-23.766 25.359-84.75 94.781-137.9 191.39-2.625 4.7344-3.0469 10.359-1.2188 15.422 7.5 20.672 17.062 56.531 23.672 81.422l-41.391 11.203c-9.2344-33.188-22.781-79.594-34.547-109.73-0.14062-0.5625-0.46875-1.5-0.65625-2.0156-54.375-140.29-145.5-315.79-173.81-351.47-7.4531-9.6562-18.656-15-30.469-15-2.7188 0-5.4844 0.28125-8.25 0.89062-9.0938 1.9219-16.219 3.75-22.734 5.9062-26.344 8.25-43.078 18.75-56.531 27.188-9.8438 6.1875-17.625 11.062-27.094 14.062-23.297 7.3594-52.266 1.875-86.578-15.141 17.25-3.5625 33.984-8.9531 49.781-15.938 25.594-11.484 41.344-23.953 55.266-34.969 9.9375-7.875 18.516-14.672 30.094-20.812 3.8438-2.0625 8.2031-4.1719 13.031-5.9531 5.25-1.9688 9.375-6.2344 11.156-11.578s1.0781-11.203-1.9219-15.938c-21.516-34.219-22.406-63.375-20.391-79.594 16.594 3.8438 44.578 14.672 69.047 45.047 3.4688 4.3125 8.625 6.8438 14.156 6.9844 5.4844 0.14062 10.781-2.1562 14.438-6.2812 3.6094-4.0781 6.9844-7.7344 10.781-11.109 9.4688-8.7656 18.656-14.625 29.344-21.375 14.953-9.5156 31.875-20.297 51.047-40.641 11.719-12.422 22.266-26.297 30.375-41.531 5.9062 37.875 1.5 66.938-13.172 86.531-6 8.0625-13.172 13.828-22.312 21.188-12.328 9.9375-27.656 22.266-43.875 43.969-4.2188 5.3906-8.0156 11.016-10.969 16.172-8.7656 14.203-7.7812 31.688 2.5312 44.531 19.688 24.562 92.672 156.79 152.9 299.21 2.7188 6.4219 8.7656 10.781 15.703 11.391 7.0312 0.51562 13.641-2.7656 17.391-8.625 46.453-73.219 91.312-123.14 108.42-141.19 11.297-11.906 13.828-29.766 6.2344-44.438-2.8125-5.4844-5.8594-10.922-9.3281-16.359-14.484-23.25-28.688-36.797-40.125-47.672-8.5312-8.1094-15.234-14.484-20.578-23.203-12.844-20.672-14.812-49.969-6.8438-87.328 7.7344 15.75 17.062 30.609 27.797 44.109 17.391 21.844 33.281 33.938 47.344 44.625 10.125 7.6875 18.844 14.344 28.125 24.562 2.5781 2.625 5.3438 6 9 11.109 3.2812 4.5 8.3438 7.3594 13.922 7.7344 5.4844 0.28125 10.969-1.7344 14.812-5.7656 26.953-28.266 55.781-36.656 72.609-39.047 0.65625 16.406-2.6719 45.281-27.047 77.531-3.375 4.4531-4.5938 10.219-3.2812 15.656s4.9688 10.031 10.031 12.469c4.5938 2.25 8.7188 4.5938 12.797 7.4062 10.828 6.9844 18.797 14.438 28.031 23.156 12.891 12.094 27.562 25.875 52.172 39.516 14.578 7.9688 30.188 14.531 46.5 19.547-34.688 14.625-63.562 17.344-85.828 8.2031zm153.37-78.516c-14.531 17.25-33.609 29.016-55.219 34.828-14.297-4.2656-28.031-9.9844-40.688-16.922-20.438-11.344-32.156-22.312-44.578-33.984-9.375-8.8125-19.031-17.906-31.641-26.156 34.312-57.516 19.969-105.66 19.312-107.86-2.25-7.3125-8.7656-12.516-16.406-13.125-2.3438-0.09375-52.828-3.75-101.95 37.125-10.641-11.438-21.188-19.453-31.406-27.234-13.5-10.266-26.25-19.969-40.688-38.109-8.9531-11.297-16.781-23.719-23.297-36.984 2.1094-22.5 10.594-43.406 25.312-60.656 19.219-22.688 46.125-36.562 75.797-39 29.625-2.4375 58.359 6.7969 81 26.062 10.031 8.4375 18.328 18.422 24.797 29.859 3.1875 5.4375 5.8594 11.062 7.8281 16.781 3.4219 9.75 14.109 14.953 23.906 11.484 9.75-3.4219 14.906-14.109 11.484-23.906-2.8125-7.9688-6.4688-15.844-10.734-23.062-8.5312-15.047-19.641-28.453-33.047-39.75-3.2344-2.7188-6.5625-5.25-9.9375-7.6875 20.25-18 45.609-29.062 73.125-31.312 33.703-2.8125 66.328 7.6406 92.062 29.438 25.734 21.75 41.438 52.312 44.25 85.922 2.25 27.234-4.3125 53.766-18.938 77.203-2.9062-2.9062-5.8594-5.8125-9.0469-8.4844-13.406-11.344-28.453-20.062-44.438-25.875-6.9844-2.6719-14.625-4.8281-24.188-6.8438-10.125-2.1094-20.062 4.3594-22.219 14.484s4.3594 20.062 14.484 22.219c7.5469 1.5938 13.453 3.2344 18.797 5.25 12.094 4.4062 23.297 10.922 33.281 19.359 46.781 39.75 52.641 110.16 12.984 156.98z" fill="currentColor" stroke="currentColor" strokeWidth="8"/>
                    </svg>
                  </div>
                </div>
                <h3 className="card-title">Transparência de Materiais</h3>
                <p className="card-description">
                  Construção e qualidade traduzida em tags. Saiba o que você está comprando e por que vale a pena.
                </p>
              </div>
              
              <div className="differential-card">
                <div className="card-icon">
                  <div className="icon-container">
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" stroke="currentColor" strokeWidth="2"/>
                      <circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="2"/>
                      <path d="M22 21v-2a4 4 0 0 0-3-3.87" stroke="currentColor" strokeWidth="2"/>
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" stroke="currentColor" strokeWidth="2"/>
                    </svg>
                  </div>
                </div>
                <h3 className="card-title">Marcas Curadas</h3>
                <p className="card-description">
                  Trabalhamos apenas com marcas brasileiras. Autenticidade e qualidade garantidas em cada peça.
                </p>
              </div>
              
              <div className="differential-card">
                <div className="card-icon">
                  <div className="icon-container">
                    <svg width="56" height="56" viewBox="0 0 1200 1200" fill="none">
                    <path d="m480 854.4c-7.1992 0-13.199-4.8008-14.398-12-32.398-174-54-195.6-228-228-7.1992-1.1992-12-7.1992-12-14.398s4.8008-13.199 12-14.398c174-32.398 195.6-54 228-228 1.1992-7.1992 7.1992-12 14.398-12s13.199 4.8008 14.398 12c32.398 174 54 195.6 228 228 7.1992 1.1992 12 7.1992 12 14.398s-4.8008 13.199-12 14.398c-174 32.398-195.6 54-228 228-1.1992 7.2031-7.1992 12-14.398 12zm-168-254.4c105.6 26.398 141.6 62.398 168 168 26.398-105.6 62.398-141.6 168-168-105.6-26.398-141.6-62.398-168-168-26.398 105.6-62.398 141.6-168 168z" fill="currentColor" stroke="currentColor" strokeWidth="40"/>
                    <path d="m780 930c-7.1992 0-13.199-4.8008-14.398-10.801-24-85.199-39.602-100.8-123.6-123.6-6-1.1992-10.801-7.1992-10.801-14.398s4.8008-13.199 10.801-14.398c85.199-24 100.8-39.602 123.6-123.6 1.1992-6 7.1992-10.801 14.398-10.801s13.199 4.8008 14.398 10.801c24 84 39.602 100.8 123.6 123.6 6 2.3984 10.801 7.1992 10.801 14.398s-4.8008 13.199-10.801 14.398c-85.199 24-100.8 39.602-123.6 123.6-1.1992 6-7.1992 9.6016-14.398 10.801zm-85.199-150c45.602 18 67.199 39.602 85.199 85.199 18-45.602 39.602-67.199 86.398-85.199-45.602-18-68.398-40.801-86.398-85.199-16.801 44.398-39.602 67.199-85.199 85.199z" fill="currentColor" stroke="currentColor" strokeWidth="40"/>
                    <path d="m750 494.4c-7.1992 0-13.199-4.8008-14.398-10.801-15.602-55.199-24-63.602-79.199-79.199-6-2.3984-10.801-7.1992-10.801-14.398s4.8008-13.199 10.801-14.398c55.199-15.602 63.602-24 79.199-79.199 2.3984-6 7.1992-10.801 14.398-10.801s13.199 4.8008 14.398 10.801c15.602 55.199 24 63.602 79.199 79.199 6 2.3984 10.801 7.1992 10.801 14.398s-4.8008 13.199-10.801 14.398c-55.199 15.602-63.602 24-79.199 79.199-1.1992 7.2031-7.1992 10.801-14.398 10.801zm-44.398-104.4c21.602 10.801 34.801 22.801 44.398 44.398 10.801-21.602 22.801-34.801 44.398-44.398-21.602-10.801-34.801-22.801-44.398-44.398-10.801 21.598-22.801 33.598-44.398 44.398z" fill="currentColor" stroke="currentColor" strokeWidth="40"/>
                    </svg>
                  </div>
                </div>
                <h3 className="card-title">Peças Únicas</h3>
                <p className="card-description">
                  Fuja do padrão da moda massificada. Encontre peças exclusivas e de tiragem limitada que expressam sua verdadeira identidade.
                </p>
              </div>
              
              <div className="differential-card">
                <div className="card-icon">
                  <div className="icon-container">
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" stroke="currentColor" strokeWidth="2"/>
                      <path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="2"/>
                    </svg>
                  </div>
                </div>
                <h3 className="card-title">Checkout Seguro</h3>
                <p className="card-description">
                  Pagamento integrado e seguro. Rastreamento em tempo real. Suporte dedicado do início ao fim da sua experiência.
                </p>
              </div>
              
              <div className="differential-card">
                <div className="card-icon">
                  <div className="icon-container">
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                      <path d="M17 8C8 10 5.9 16.17 3.82 21.34l1.89.66.95-2.3c.48.17.98.3 1.34.3C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75S7 8 17 8z" fill="currentColor"/>
                    </svg>
                  </div>
                </div>
                <h3 className="card-title">Consumo Consciente</h3>
                <p className="card-description">
                  Apoie pequenos criadores e processos sustentáveis. Compre menos, compre melhor. Moda com propósito.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Nossos Pilares Section */}
      <section id="pillars" className="section pillars-section" aria-labelledby="pillars-title">
        <div className="container">
          <div className="pillars-content">
            <h4 className="pillars-subheader">NOSSOS PILARES</h4>
            <h2 id="pillars-title" className="pillars-title">Missão, Visão e Valores</h2>
            
            <div className="pillars-grid">
              <div className="pillar-card">
                <div className="card-icon">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" stroke="currentColor" strokeWidth="1.5" fill="none"/>
                    </svg>
                </div>
                <h3 className="card-title">Missão</h3>
                <p className="card-description">
                  Modernizar a compra de moda no Brasil, conectando pessoas a peças autorais com informação clara por peça e quebrando a padronização da moda. Mais confiança na compra — menos dúvidas e devoluções, mais valor para quem cria e para quem veste.
                </p>
              </div>
              
              <div className="pillar-card">
                <div className="card-icon">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="1.5" fill="none"/>
                    <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.5" fill="none"/>
                    </svg>
                </div>
                <h3 className="card-title">Visão</h3>
                <p className="card-description">
                  Ser a principal plataforma de moda autoral do Brasil, transformando a forma como as pessoas descobrem e compram roupas, valorizando criatividade, transparência e consumo consciente.
                </p>
              </div>
              
              <div className="pillar-card">
                <div className="card-icon">
                  <svg width="48" height="48" viewBox="0 0 1200 1200" fill="none" stroke="currentColor" strokeWidth="12">
                    <path d="m582.91 613.57c42.484 0 84.016-12.598 119.34-36.203 35.328-23.605 62.859-57.152 79.117-96.406 16.258-39.25 20.508-82.441 12.219-124.11-8.2891-41.668-28.75-79.945-58.793-109.98-30.043-30.039-68.32-50.496-109.99-58.781-41.668-8.2852-84.859-4.0273-124.11 12.234-39.25 16.262-72.797 43.797-96.395 79.125-23.602 35.324-36.195 76.859-36.191 119.34 0.0625 56.949 22.715 111.55 62.984 151.81 40.27 40.266 94.871 62.914 151.82 62.969zm0-392.09c47.023 0 92.121 18.68 125.38 51.93 33.25 33.254 51.93 78.352 51.93 125.38 0 47.023-18.68 92.121-51.93 125.38-33.254 33.25-78.352 51.93-125.38 51.93-47.023 0-92.121-18.68-125.38-51.93-33.25-33.254-51.93-78.352-51.93-125.38 0.050781-47.008 18.746-92.078 51.984-125.32 33.242-33.238 78.312-51.934 125.32-51.984z" fill="currentColor"/>
                    <path d="m828.77 649.43c21.844-4.6875 44.414-11.391 57.891-29.906 15.703-21.562 12.258-50.109 9.2344-75.305-1.9453-16.195-3.9609-32.812-0.39844-43.875 3.2812-10.102 14.414-21.984 25.148-33.492 17.695-18.891 37.734-40.312 37.734-67.969s-20.039-49.219-37.734-68.086c-10.734-11.484-21.867-23.438-25.148-33.492-3.5625-10.945-1.5469-27.68 0.39844-43.852 3.0234-25.289 6.4453-53.836-9.2344-75.328-15.68-21.492-44.203-27.305-69.258-32.203-15.844-3.1641-32.25-6.375-41.344-12.984s-16.898-20.953-24.633-34.945c-12.445-22.477-26.531-47.953-52.477-56.391-24.938-8.0859-50.789 3.8906-73.57 14.438-15.023 7.0312-30.469 14.062-42.469 14.062s-27.445-7.1953-42.469-14.062c-22.781-10.547-48.633-22.523-73.57-14.438-25.945 8.4375-40.031 33.914-52.477 56.391-7.7344 14.062-15.75 28.477-24.633 34.945s-25.5 9.8203-41.367 12.914c-24.961 4.8984-53.391 10.43-69.234 32.273s-12.258 50.109-9.2344 75.305c1.9453 16.172 3.9609 32.812 0.39844 43.852-3.2812 10.125-14.414 22.008-25.148 33.516-17.695 18.891-37.734 40.312-37.734 67.969s20.039 49.219 37.734 67.969c10.734 11.508 21.867 23.438 25.148 33.492 3.5625 10.969 1.5469 27.703-0.39844 43.875-3.0234 25.195-6.4688 53.742 9.2344 75.305 12.844 17.648 33.961 24.633 54.844 29.25l-163.71 378.7c-2.0898 4.8164-2.0625 10.285 0.070313 15.082 2.1367 4.7969 6.1797 8.4805 11.156 10.152 4.9766 1.6719 10.426 1.1797 15.023-1.3516l175.12-96.562 49.57 193.76c0.96484 3.793 3.0938 7.1875 6.0859 9.7109 2.9922 2.5195 6.6992 4.043 10.602 4.3516h1.4766c3.6562 0 7.2344-1.0703 10.289-3.0781 3.0586-2.0078 5.4609-4.8633 6.9141-8.2188l124.64-288.23 124.64 288.28c1.4531 3.3555 3.8555 6.2109 6.9141 8.2188 3.0547 2.0078 6.6328 3.0781 10.289 3.0781h1.4766c3.9023-0.30859 7.6094-1.832 10.602-4.3516 2.9922-2.5234 5.1211-5.918 6.0859-9.7109l49.57-193.71 175.12 96.562c4.5977 2.5312 10.047 3.0234 15.023 1.3516 4.9766-1.6719 9.0195-5.3555 11.156-10.152 2.1328-4.7969 2.1602-10.266 0.070313-15.082zm-519.4-51.984c-7.0312-9.6328-4.6875-29.531-2.3438-48.75 2.3438-20.203 4.9453-41.109-1.1484-59.93-5.8828-18.047-19.898-33.023-33.445-47.531s-27.609-29.508-27.609-42.445 14.062-27.938 27.609-42.445 27.562-29.484 33.445-47.555c6.0938-18.75 3.5859-39.703 1.1484-59.906-2.3438-19.219-4.6875-39.117 2.3438-48.75 7.0312-9.6328 26.977-13.734 46.125-17.484 19.875-3.8672 40.43-7.8984 56.25-19.406 15.82-11.508 25.664-29.531 35.367-47.086 9.7031-17.555 19.477-35.016 31.336-38.812 1.9102-0.58984 3.9062-0.875 5.9062-0.84375 10.898 0 25.781 7.0312 40.312 13.641 18.75 8.6719 38.039 17.625 58.242 17.625 20.203 0 39.539-8.9531 58.219-17.625 17.367-8.0391 35.297-16.406 46.242-12.797 11.859 3.8672 21.727 21.656 31.242 38.883 9.5156 17.227 19.664 35.648 35.367 47.016 15.703 11.367 36.375 15.539 56.25 19.406 19.148 3.75 38.953 7.6172 46.125 17.484 7.1719 9.8672 4.6875 29.508 2.3438 48.75-2.3438 20.203-4.9453 41.109 1.1484 59.906 5.8594 18.07 19.875 33.047 33.445 47.531 13.57 14.484 27.609 29.531 27.609 42.469s-14.062 27.938-27.609 42.445-27.586 29.484-33.445 47.531c-6.0938 18.75-3.5859 39.703-1.1484 59.93 2.3438 19.219 4.6875 39.094-2.3438 48.75s-26.977 13.734-46.125 17.461c-19.875 3.8906-40.43 7.8984-56.25 19.406s-25.664 29.531-35.367 47.109c-9.5156 17.203-19.383 35.016-31.242 38.859-10.945 3.5625-28.875-4.6875-46.242-12.773-18.75-8.6719-38.039-17.648-58.219-17.648-20.18 0-39.539 8.9766-58.242 17.648-17.344 8.0391-35.273 16.406-46.219 12.773-11.859-3.8438-21.727-21.656-31.242-38.859-9.7031-17.578-19.758-35.742-35.367-47.109s-36.375-15.516-56.25-19.406c-19.148-3.7266-38.953-7.5938-46.219-17.461zm134.51 488.51-41.977-164.06c-1.4531-5.6094-5.4141-10.23-10.734-12.523-5.3242-2.293-11.402-1.9961-16.477 0.80469l-148.22 81.727 144.91-335.16c6.5312 1.5469 12.746 4.2031 18.375 7.8516 8.8828 6.4688 16.898 20.93 24.633 34.922 12.445 22.5 26.531 47.977 52.477 56.391 5.5938 1.8047 11.441 2.707 17.32 2.6719 15.82 0 31.641-6 46.477-12.633l30.164 69.75zm343.73-175.78c-5.0742-2.8008-11.152-3.0977-16.477-0.80469-5.3203 2.293-9.2812 6.9141-10.734 12.523l-41.977 164.06-153.38-354.91c5.7148-2.1836 11.746-3.4258 17.859-3.6797 11.93 0 27.445 7.1953 42.469 14.062 22.781 10.57 48.633 22.547 73.57 14.438 25.945-8.4141 40.031-33.891 52.477-56.391 7.7344-14.062 15.75-28.453 24.633-34.922 4.7305-3.1523 9.9375-5.5273 15.422-7.0312l144.54 334.24z" fill="currentColor"/>
                  </svg>
                </div>
                <h3 className="card-title">Valores</h3>
                <div className="values-list">
                  <div className="value-item">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" stroke="currentColor" strokeWidth="1.5" fill="none"/>
                      <circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="1.5" fill="none"/>
                      <path d="M23 21v-2a4 4 0 0 0-3-3.87" stroke="currentColor" strokeWidth="1.5" fill="none"/>
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" stroke="currentColor" strokeWidth="1.5" fill="none"/>
                    </svg>
                    <p><strong>Comunidade e Conexão:</strong> Unimos criadores talentosos e consumidores conscientes em um movimento colaborativo pela moda independente.</p>
                  </div>
                  <div className="value-item">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="1.5" fill="none"/>
                      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.5" fill="none"/>
                    </svg>
                    <p><strong>Transparência e Informação:</strong> Dados claros sobre materiais, qualidade e processos para decisões de compra informadas e confiantes.</p>
                  </div>
                  <div className="value-item">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" stroke="currentColor" strokeWidth="1.5" fill="none"/>
                    </svg>
                    <p><strong>Democratização do Acesso:</strong> Nivelamos o jogo para pequenas marcas competirem sem depender de alto investimento em mídia paga.</p>
                  </div>
                  <div className="value-item">
                    <svg width="20" height="20" viewBox="0 0 1200 1200" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="m1139.3 567.71c-6.1406-19.312-14.062-38.625-21.094-57.938-28.969-76.406-57.094-152.76-85.172-229.18-8.7656-23.719-24.562-31.594-43.922-21.938-35.109 18.422-70.266 36.891-103.59 58.828-7.0312 5.25-12.281 6.1406-19.312 2.625-35.109-14.906-70.266-28.969-103.59-44.766-45.656-21.938-90.469-20.203-134.34 2.625-8.7656 4.4062-15.797 4.4062-24.562 0.89062-48.281-16.688-96.609-22.828-145.78 0-34.266 15.797-71.109 27.234-108 37.734-8.7656 1.7812-15.797 1.7812-24.609-2.625-30.75-18.422-62.344-35.109-93.094-51.797-27.234-14.906-42.141-8.7656-53.578 19.312-36 91.312-72 181.78-108 272.21-8.7656 23.719-3.5156 36.891 19.312 47.438 32.484 16.688 64.969 31.594 98.344 47.438 7.0312 3.5156 13.172 7.0312 22.828 4.4062 18.422-6.1406 27.234 12.281 40.406 20.203 10.547 6.1406 0 14.906-0.89062 21.094-9.6562 38.625 11.438 78.141 49.172 87.797 12.281 2.625 18.422 8.7656 21.094 21.094 7.0312 28.078 25.453 43.922 53.578 48.281 10.547 1.7812 17.578 6.1406 21.094 17.578 8.7656 21.938 25.453 38.625 48.281 42.141 15.797 2.625 20.203 10.547 25.453 22.828 21.094 45.656 75.516 57.094 111.52 23.719 9.6562-8.7656 14.062-3.5156 21.094 0.89062 34.266 24.562 74.625 20.203 99.234-11.438 7.9219-10.547 15.797-17.578 27.234-14.062 41.25 0.89062 66.75-16.688 79.031-52.688 2.625-7.0312 3.5156-11.438 12.281-12.281 36.891-4.4062 59.719-24.562 67.594-59.719 1.7812-10.547 7.0312-14.062 15.797-17.578 43.922-14.062 63.234-45.656 55.312-90.469-0.89062-9.6562 26.344-43.031 35.109-39.516 14.062 6.1406 22.828-0.89062 32.484-5.25 30.75-14.906 61.453-28.969 93.938-41.25 21.094-8.9062 27.234-23.812 19.359-46.641zm-936.05 14.906c-1.7812 4.4062-1.7812 12.281-9.6562 12.281-22.828-11.438-44.766-22.828-66.75-34.266-6.1406-2.625-1.7812-7.0312-0.89063-9.6562 29.859-75.516 59.719-151.03 89.578-226.55 3.5156-7.9219 6.1406-12.281 15.797-6.1406 19.312 13.172 49.172 19.312 57.938 36.891 7.9219 16.688-12.281 41.25-19.312 62.344-20.156 56.203-43.031 110.67-66.703 165.1zm128.21 153.66c-1.7344 1.7812-7.0312 0.89062-10.547 0.89062-11.438-0.89062-19.312-6.1406-22.828-15.797-2.625-8.7656-3.5156-19.312 4.4062-26.344 21.938-20.203 43.922-39.516 66.75-58.828 7.0312-7.0312 15.797-7.0312 23.719-0.89062 9.6562 8.7656 10.547 21.938 5.25 29.859-17.578 28.125-43.078 48.328-66.75 71.109zm73.734 62.391c-12.281 13.172-22.828 8.7656-33.375-0.89062-11.438-9.6562-12.281-19.312-0.89062-30.75 21.094-20.203 41.25-41.25 61.453-62.344 6.1406-7.0312 14.062-11.438 22.828-7.0312s15.797 11.438 14.062 21.094c0 7.0312-0.89062 12.281-5.25 16.688-19.312 21.047-39.516 42.141-58.828 63.234zm72 60.562c-11.438 11.438-22.828 7.0312-32.484-1.7812-8.7656-7.9219-12.281-17.578-0.89062-28.969 19.312-20.203 37.734-40.406 56.203-60.609 7.0312-7.0312 13.172-10.547 23.719-7.0312 10.547 4.4062 13.172 13.172 14.953 21.938 0.89062 9.6562-3.5156 15.797-9.6562 21.938-16.688 18.516-34.266 36.094-51.844 54.516zm130.82 3.5156c-18.422 21.094-36.891 42.141-58.828 58.828-11.438 9.6562-23.719 7.0312-33.375-4.4062-7.9219-7.9219-9.6562-16.688-1.7812-25.453 20.203-21.094 39.516-42.141 60.609-63.234 6.1406-7.0312 15.797-8.7656 23.719-4.4062 8.7656 4.4062 14.906 12.281 14.062 20.203 0 8.8125-0.89062 14.062-4.4062 18.469zm38.672 62.344c-7.9219 0.89062-20.203-4.4062-17.578-10.547 4.4062-11.438 14.906-21.094 25.453-28.969 2.625 0 10.547 12.281 14.953 19.312-2.625 12.281-10.547 18.469-22.828 20.203zm244.08-180.89c-13.172 4.4062-22.828-2.625-32.484-11.438-45.656-41.25-91.312-83.438-136.97-124.69-11.438-10.547-23.719-15.797-36.891-2.625-11.438 11.438-11.438 25.453 0.89063 39.516 1.7344 1.7812 3.5156 2.625 4.4062 4.4062 46.547 41.25 92.203 82.547 138.74 123.79 13.172 11.438 16.688 21.938 7.0312 36-9.6562 13.172-24.562 14.062-38.625 0.89062-50.062-42.141-93.094-91.312-140.48-136.13-7.9219-7.9219-15.797-17.578-29.859-12.281-20.203 7.9219-22.828 28.078-6.1406 44.766 43.031 43.031 85.172 86.062 128.21 129.1 16.688 16.688 19.312 30.75 5.25 43.031-13.172 11.391-32.484 8.7656-46.547-7.0312-13.172-14.906-21.094-36.891-46.547-37.734-1.7344 0-2.625-7.0312-4.4062-10.547-12.281-28.078-30.75-47.438-63.234-49.172-7.0312 0-8.7656-2.625-10.547-9.6562-7.0312-29.859-27.234-47.438-57.094-51.797-8.7656-0.89062-9.6562-5.25-11.438-11.438-7.9219-28.969-26.344-46.547-55.312-53.578-7.9219-1.7812-10.547-4.4062-13.172-11.438-21.938-58.828-72.891-71.109-119.44-28.969-7.0312 7.0312-15.797 13.172-21.938 21.094-10.547 11.438-19.312 9.6562-30.75 1.7812-25.453-17.578-24.609-17.578-13.172-47.438 25.453-64.078 51.797-128.21 76.406-193.18 4.4062-13.172 11.438-21.094 25.453-23.719 42.141-10.547 81.656-26.344 122.06-42.141 21.094-7.9219 42.141-14.953 70.266-3.5156-58.828 18.422-79.922 65.859-104.48 110.62-8.7656 15.797-13.172 33.375-11.438 50.953 2.625 39.516 41.25 66.75 81.656 57.938 17.578-3.5156 33.375-9.6562 47.438-20.203 10.547-7.9219 20.203-14.906 29.859-21.938 49.172-33.375 51.797-32.484 94.828 6.1406 67.594 62.344 136.97 123.79 206.34 186.14 21.141 18.469 16.734 46.547-7.875 54.469zm58.875-111.52c-10.547 3.5156-17.578 21.094-33.375 6.1406-67.594-61.453-135.24-122.06-202.82-182.63-6.1406-5.25-13.172-8.7656-8.7656-21.094 4.4062-14.906-24.562-34.219-38.625-25.453-23.719 14.062-49.172 21.094-73.734 32.484-14.953 7.0312-29.859 14.906-42.141 27.234-2.625 2.625-5.25 4.4062-7.9219 6.1406-13.172 10.547-28.969 21.094-43.922 9.6562-14.062-11.438-3.5156-28.078 2.625-42.141 15.797-40.406 43.031-69.375 83.438-86.062 28.969-12.281 52.688-35.109 85.172-42.141 7.9219-2.625 16.688-1.7344 23.719-4.4062 26.344 0 49.172 10.547 71.109 20.203 31.594 13.172 62.344 28.078 94.828 40.406 9.6562 3.5156 14.062 10.547 17.578 19.312 26.344 73.781 53.578 147.52 79.922 221.29 4.3125 10.5 3.4219 17.531-7.0781 21.047zm127.31-57.094c-19.312 8.7656-37.734 17.578-57.094 26.344-5.25 2.625-8.7656 5.25-12.281-4.4062-28.078-78.141-57.094-156.28-86.062-234.47-1.7812-5.25-1.7812-7.9219 3.5156-10.547 20.203-11.438 39.516-22.828 59.719-34.219 0.89062 0 2.625-0.89062 3.5156-1.7812 5.25 0 6.1406 4.4062 7.0312 7.9219 28.969 79.922 57.938 159.79 87.797 238.82 3.5156 8.8125 0 9.7031-6.1406 12.328z" fill="currentColor"/>
                    </svg>
                    <p><strong>Descubra Seu Estilo Único:</strong> Explore marcas cheias de personalidade e encontre peças que realmente combinam com você.</p>
                  </div>
                  <div className="value-item">
                    <svg width="20" height="20" viewBox="0 0 1200 1200" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="m980.53 62.039c-1.1133 0.070313-2.2148 0.24219-3.2969 0.51172l-172.45 42.48c-4.8281 1.1914-8.9805 4.2578-11.551 8.5156s-3.3398 9.3594-2.1445 14.188c1.1953 4.8281 4.2578 8.9805 8.5156 11.551 4.2578 2.5703 9.3594 3.3398 14.188 2.1445l127.26-31.383c-145.13 269.34-459.79 452.01-815.84 470.54-4.9805 0.26562-9.6523 2.5039-12.98 6.2227-3.3242 3.7188-5.0352 8.6094-4.7422 13.59 0.26172 4.957 2.4805 9.6055 6.168 12.926 3.6875 3.3242 8.5391 5.0469 13.496 4.8008 367.02-19.102 693.32-206.66 846.13-488.82l28.453 128.94h0.003906c1.0781 4.8438 4.0273 9.0586 8.207 11.73 4.1797 2.668 9.25 3.5742 14.094 2.5156 4.8359-1.0781 9.0469-4.0234 11.715-8.1953 2.668-4.1719 3.5781-9.2305 2.5312-14.07l-38.195-173.58c-0.98047-4.3711-3.4883-8.2461-7.0742-10.926-3.5859-2.6797-8.0156-3.9883-12.48-3.6875zm-64.602 316.22c-4.9727-0.019531-9.75 1.9375-13.277 5.4414-3.5312 3.5-5.5273 8.2617-5.5469 13.234v703.53h-70.457v-527.45c-0.011719-4.9766-2-9.75-5.5312-13.258-3.5312-3.5117-8.3125-5.4727-13.293-5.4531h-153.77c-4.9531 0.019531-9.6953 1.9961-13.195 5.5039-3.5 3.5078-5.4688 8.2539-5.4805 13.207v527.45h-70.605v-426.86c-0.019531-4.9453-1.9922-9.6836-5.4922-13.184-3.4961-3.4961-8.2344-5.4727-13.184-5.4922h-153.92c-4.9492 0.019531-9.6875 1.9961-13.184 5.4922-3.5 3.5-5.4727 8.2383-5.4922 13.184v426.86h-70.461v-365.4c-0.019531-4.9727-2.0156-9.7344-5.543-13.238-3.5312-3.5-8.3086-5.457-13.281-5.4414h-153.77c-4.9727-0.015624-9.75 1.9414-13.281 5.4414-3.5273 3.5039-5.5234 8.2656-5.543 13.238v365.41l-36.547-0.003906c-5-0.019532-9.7969 1.957-13.332 5.4922-3.5352 3.5352-5.5117 8.3359-5.4922 13.332 0.007812 4.9805 2 9.75 5.5312 13.262s8.3125 5.4727 13.293 5.4531h1050c4.9531-0.019531 9.6992-2 13.195-5.5039 3.5-3.5078 5.4727-8.2578 5.4805-13.211 0.019531-4.9727-1.9375-9.75-5.4414-13.277-3.5-3.5312-8.2617-5.5273-13.234-5.5469h-36.695v-703.53c-0.019531-4.9453-1.9922-9.6836-5.4922-13.184-3.5-3.4961-8.2383-5.4727-13.184-5.4922zm18.676 37.5h116.27v684.7h-116.27zm-261.73 176.07h116.27v508.63h-116.27zm-261.88 100.6h116.27v408.03h-116.27zm-261.84 61.34h116.38v346.69h-116.38z" fill="currentColor"/>
                    </svg>
                    <p><strong>Crescimento Mútuo:</strong> Sucesso compartilhado entre plataforma, marcas e clientes através de transparência e compromisso com resultados.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Em breve Section */}
      <section id="cta" className="cta-section">
        <div className="container">
          <div className="cta-content">
            <div className="cta-badge">EM BREVE</div>

            <h2 className="cta-title">App Modify — Em Breve</h2>

            <p className="cta-description">
              O app Modify está chegando. Fique de olho para ser um dos primeiros a descobrir moda que combina com você.
            </p>

            <div className="cta-qr-container">
              <div className="qr-code-wrapper">
                <svg viewBox="0 0 120 120" className="qr-code" aria-hidden="true">
                  {/* QR Code simplificado */}
                  <rect x="0" y="0" width="120" height="120" fill="white" rx="8"/>
                  
                  {/* Top-left corner */}
                  <rect x="10" y="10" width="30" height="30" fill="#2c3e50"/>
                  <rect x="14" y="14" width="22" height="22" fill="white"/>
                  <rect x="18" y="18" width="14" height="14" fill="#2c3e50"/>
                  
                  {/* Top-right corner */}
                  <rect x="80" y="10" width="30" height="30" fill="#2c3e50"/>
                  <rect x="84" y="14" width="22" height="22" fill="white"/>
                  <rect x="88" y="18" width="14" height="14" fill="#2c3e50"/>
                  
                  {/* Bottom-left corner */}
                  <rect x="10" y="80" width="30" height="30" fill="#2c3e50"/>
                  <rect x="14" y="84" width="22" height="22" fill="white"/>
                  <rect x="18" y="88" width="14" height="14" fill="#2c3e50"/>
                  
                  {/* Data pattern */}
                  <rect x="50" y="10" width="4" height="4" fill="#2c3e50"/>
                  <rect x="58" y="10" width="4" height="4" fill="#2c3e50"/>
                  <rect x="66" y="10" width="4" height="4" fill="#2c3e50"/>
                  <rect x="50" y="18" width="4" height="4" fill="#2c3e50"/>
                  <rect x="58" y="18" width="4" height="4" fill="#2c3e50"/>
                  <rect x="66" y="18" width="4" height="4" fill="#2c3e50"/>
                  
                  <rect x="10" y="50" width="4" height="4" fill="#2c3e50"/>
                  <rect x="10" y="58" width="4" height="4" fill="#2c3e50"/>
                  <rect x="10" y="66" width="4" height="4" fill="#2c3e50"/>
                  <rect x="18" y="50" width="4" height="4" fill="#2c3e50"/>
                  <rect x="26" y="58" width="4" height="4" fill="#2c3e50"/>
                  <rect x="34" y="66" width="4" height="4" fill="#2c3e50"/>
                  
                  <rect x="50" y="50" width="4" height="4" fill="#2c3e50"/>
                  <rect x="58" y="54" width="4" height="4" fill="#2c3e50"/>
                  <rect x="62" y="50" width="4" height="4" fill="#2c3e50"/>
                  <rect x="54" y="58" width="4" height="4" fill="#2c3e50"/>
                  <rect x="66" y="62" width="4" height="4" fill="#2c3e50"/>
                  
                  <rect x="50" y="80" width="4" height="4" fill="#2c3e50"/>
                  <rect x="58" y="88" width="4" height="4" fill="#2c3e50"/>
                  <rect x="66" y="96" width="4" height="4" fill="#2c3e50"/>
                  <rect x="80" y="50" width="4" height="4" fill="#2c3e50"/>
                  <rect x="88" y="58" width="4" height="4" fill="#2c3e50"/>
                  <rect x="96" y="66" width="4" height="4" fill="#2c3e50"/>
                  </svg>
                <p className="qr-text">Em breve disponível</p>
              </div>
            </div>
            
            <p className="cta-availability">Em breve disponível na App Store e Google Play</p>
          </div>
        </div>
      </section>

      {/* Modal de Termos de Uso do Usuário */}
      {showUserTermsModal && (
        <div 
          className="modal-overlay" 
          onMouseDown={(e) => { if (e.target === e.currentTarget) setShowUserTermsModal(false); }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem'
          }}
        >
          <div 
            className="modal-content" 
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#fff',
              borderRadius: '12px',
              maxWidth: '800px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)'
            }}
          >
            <div className="modal-header" style={{
              padding: '1.5rem',
              borderBottom: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 'bold', color: '#1a1a1a' }}>
                Termos de Uso do Consumidor
              </h2>
              <button
                onClick={() => setShowUserTermsModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '1.5rem',
                  color: '#6b7280',
                  cursor: 'pointer',
                  padding: '0.25rem 0.5rem',
                  borderRadius: '6px',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f3f4f6';
                  e.currentTarget.style.color = '#1a1a1a';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                  e.currentTarget.style.color = '#6b7280';
                }}
              >
                ×
              </button>
            </div>
            <div className="modal-body" style={{
              padding: '1.5rem',
              overflowY: 'auto',
              flex: 1
            }}>
              <pre style={{
                whiteSpace: 'pre-wrap',
                fontFamily: 'inherit',
                fontSize: '0.875rem',
                lineHeight: '1.6',
                color: '#374151',
                margin: 0
              }}>
                {userTermsContent || 'Carregando termos de uso...'}
              </pre>
            </div>
            <div className="modal-footer" style={{
              padding: '1rem 1.5rem',
              borderTop: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'flex-end'
            }}>
              <button
                type="button"
                onClick={() => setShowUserTermsModal(false)}
                style={{
                  backgroundColor: '#e6a57e',
                  color: '#fff',
                  border: 'none',
                  padding: '0.625rem 1.25rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#d4946e';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#e6a57e';
                }}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Termos de Uso do Vendedor */}
      {showSellerTermsModal && (
        <div 
          className="modal-overlay" 
          onMouseDown={(e) => { if (e.target === e.currentTarget) setShowSellerTermsModal(false); }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem'
          }}
        >
          <div 
            className="modal-content" 
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#fff',
              borderRadius: '12px',
              maxWidth: '800px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)'
            }}
          >
            <div className="modal-header" style={{
              padding: '1.5rem',
              borderBottom: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 'bold', color: '#1a1a1a' }}>
                Termos de Uso do Vendedor
              </h2>
              <button
                onClick={() => setShowSellerTermsModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '1.5rem',
                  color: '#6b7280',
                  cursor: 'pointer',
                  padding: '0.25rem 0.5rem',
                  borderRadius: '6px',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f3f4f6';
                  e.currentTarget.style.color = '#1a1a1a';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                  e.currentTarget.style.color = '#6b7280';
                }}
              >
                ×
              </button>
            </div>
            <div className="modal-body" style={{
              padding: '1.5rem',
              overflowY: 'auto',
              flex: 1
            }}>
              <pre style={{
                whiteSpace: 'pre-wrap',
                fontFamily: 'inherit',
                fontSize: '0.875rem',
                lineHeight: '1.6',
                color: '#374151',
                margin: 0
              }}>
                {sellerTermsContent || 'Carregando termos de uso...'}
              </pre>
            </div>
            <div className="modal-footer" style={{
              padding: '1rem 1.5rem',
              borderTop: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'flex-end'
            }}>
              <button
                type="button"
                onClick={() => setShowSellerTermsModal(false)}
                style={{
                  backgroundColor: '#e6a57e',
                  color: '#fff',
                  border: 'none',
                  padding: '0.625rem 1.25rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#d4946e';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#e6a57e';
                }}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <Footer />
    </div>
    </>
  );
};

