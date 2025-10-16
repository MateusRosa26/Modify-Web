import { useState } from 'react'
import './App.css'
import { TestAuth } from './pages/TestAuth'
import { SellerDashboard } from './pages/SellerDashboard'
import { OrdersManagement } from './pages/OrdersManagement'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const queryClient = new QueryClient()

function App() {
  const [showLogin, setShowLogin] = useState(false)
  const [currentPage, setCurrentPage] = useState<'dashboard' | 'orders' | null>(null)

  // Se mostrar dashboard ou orders, renderizar a página correspondente
  if (currentPage) {
    console.log("🔍 App: Mostrando página:", currentPage);
    return (
      <div className="app">
        <QueryClientProvider client={queryClient}>
          <button 
            onClick={() => setCurrentPage(null)}
            style={{ 
              position: 'fixed', 
              top: '20px', 
              left: '20px', 
              zIndex: 1000,
              padding: '10px 20px',
              backgroundColor: '#e6a57e',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer'
            }}
          >
            ← Voltar ao Site
          </button>
          {currentPage === 'dashboard' && <SellerDashboard onNavigate={(page) => setCurrentPage(page)} />}
          {currentPage === 'orders' && <OrdersManagement onNavigate={(page) => setCurrentPage(page)} />}
        </QueryClientProvider>
      </div>
    );
  }

  return (
    <div className="app">
      <QueryClientProvider client={queryClient}>
      {/* Header */}
      <header className="header">
        <div className="container">
          <div className="nav-brand">
            <h1>MODIFY</h1>
          </div>
          <nav className="nav-links">
            <a href="#sobre">SOBRE</a>
            <a href="#filosofia">QUEM SOMOS</a>
            <a href="#porque">SOLUÇÃO</a>
            <button 
              className="login-btn"
              onClick={() => setShowLogin(!showLogin)}
            >
              LOGIN
            </button>
          </nav>
        </div>
      </header>

      {/* Login Modal */}
      {showLogin && (
        <div className="login-modal">
          <div className="login-modal-content">
            <button 
              className="close-btn"
              onClick={() => setShowLogin(false)}
            >
              ×
            </button>
            <TestAuth onDashboardAccess={() => setCurrentPage('dashboard')} />
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="hero">
        <div className="hero-background">
          <div className="tech-grid"></div>
        </div>
        <div className="container">
          <div className="hero-content">
            <div className="hero-text">
              <h1>MODIFY</h1>
              <p className="hero-subtitle">MARKETPLACE DE MODA INDEPENDENTE</p>
              <p className="hero-description">
                Descubra peças autênticas de designers brasileiros.
                <br />
                Transparência total, do caimento a qualidade. Compre com confiança.
              </p>
              
              <div className="hero-buttons">
                <a href="#cta-section" className="cta-primary">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M7 18c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12L8.1 13h7.45c.75 0 1.41-.41 1.75-1.03L21.7 4H5.21l-.94-2H1zm16 16c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" fill="currentColor"/>
                  </svg>
                  <span>Baixar o App</span>
                </a>
                <a href="#sobre" className="cta-secondary">
                  <span>Saiba Mais</span>
                </a>
              </div>

              <div className="hero-features">
                <div className="feature-item">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" fill="currentColor"/>
                  </svg>
                  <span>Marcas Curadas</span>
                </div>
                <div className="feature-item">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" fill="currentColor"/>
                  </svg>
                  <span>Guias de Medidas</span>
                </div>
                <div className="feature-item">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" fill="currentColor"/>
                  </svg>
                  <span>Transparência de Materiais</span>
                </div>
                <div className="feature-item">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" fill="currentColor"/>
                  </svg>
                  <span>100% Seguro</span>
                </div>
              </div>
            </div>
            <div className="hero-visual">
              <div className="hero-image">
                <img 
                  src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1000&q=80" 
                  alt="Fashion marketplace lifestyle" 
                  className="hero-image-real"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Moda Com Propósito Section */}
      <section id="sobre" className="section purpose-section">
        <div className="container">
          <div className="purpose-content">
            <div className="purpose-text">
              <h4 className="purpose-subheader">O QUE É A MODIFY</h4>
              <h3 className="purpose-title">Moda com propósito e compra com clareza</h3>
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
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                    <path d="M12 2l2.5 5.5L20 7l-4 3.5L17.5 16L12 13L6.5 16L8 10.5L4 7l5.5 0.5L12 2z" fill="currentColor"/>
                    <path d="M4 4l2 2-2 2-2-2 2-2z" fill="currentColor" opacity="0.6"/>
                    <path d="M20 4l2 2-2 2-2-2 2-2z" fill="currentColor" opacity="0.6"/>
                    <path d="M12 20l-2-2 2-2 2 2-2 2z" fill="currentColor" opacity="0.6"/>
                  </svg>
                </div>
                <h4 className="card-title">Exclusividade</h4>
                <p className="card-description">Peças que você não encontra em grandes redes</p>
              </div>
              
              <div className="purpose-card">
                <div className="card-icon">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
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
      <section className="section complaints-section">
        <div className="container">
          <div className="complaints-content">
            <h2 className="complaints-title">Cansado de Comprar no Escuro?</h2>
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
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                      <rect x="2" y="8" width="20" height="8" rx="1" fill="currentColor"/>
                      <path d="M4 10h1M7 10h1M10 10h1M13 10h1M16 10h1M19 10h1" stroke="white" strokeWidth="1"/>
                      <path d="M3 12h2M6 12h2M9 12h2M12 12h2M15 12h2M18 12h2" stroke="white" strokeWidth="1"/>
                      <path d="M4 14h1M7 14h1M10 14h1M13 14h1M16 14h1M19 14h1" stroke="white" strokeWidth="1"/>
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
                    {/* Box icon */}
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                      <path d="M4 6h16l-1 12H5z" fill="currentColor"/>
                      <path d="M4 6l8-4 8 4" stroke="currentColor" strokeWidth="2" fill="none"/>
                      <path d="M8 6v10M16 6v10" stroke="white" strokeWidth="1.5"/>
                      <path d="M6 15h12" stroke="white" strokeWidth="1"/>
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
                      <circle cx="12" cy="16" r="2" fill="white"/>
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
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                      <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" stroke="currentColor" strokeWidth="2"/>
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
      <section id="porque" className="section solution-section">
        <div className="container">
          <div className="solution-content">
            <div className="solution-text">
              <h4 className="solution-subheader">A SOLUÇÃO</h4>
              <h3 className="solution-title">A Modify traz clareza</h3>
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
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="2"/>
                      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2"/>
                    </svg>
                  </div>
                  <span>Transparência Total</span>
                </div>
                <div className="solution-chip">
                  <div className="chip-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" stroke="currentColor" strokeWidth="2"/>
                      <path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="2"/>
                    </svg>
                  </div>
                  <span>Compra Segura</span>
                </div>
                <div className="solution-chip">
                  <div className="chip-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                      <path d="M2 3h6l2 2 3-3 3 3 2-2h6v6l-2 2 2 3v6l-2 2H2l-2-2v-6l2-3-2-2V3z" stroke="currentColor" strokeWidth="2"/>
                      <circle cx="12" cy="12" r="2" fill="currentColor"/>
                    </svg>
                  </div>
                  <span>Qualidade Verificada</span>
                </div>
              </div>
            </div>
            
            <div className="solution-visual">
              <div className="solution-image">
                <img 
                  src="https://images.unsplash.com/photo-1506905925346-21bda4d32df4?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1200&q=80" 
                  alt="Paisagem de plantas naturais com texturas suaves" 
                  className="solution-image-real"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Nossos Diferenciais Section */}
      <section className="section differentials-section">
        <div className="container">
          <div className="differentials-content">
            <h4 className="differentials-subheader">NOSSOS DIFERENCIAIS</h4>
            <h2 className="differentials-title">Como Fazemos Diferente</h2>
            
            <div className="differentials-grid">
              <div className="differential-card">
                <div className="card-icon">
                  <div className="icon-container">
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                      <rect x="2" y="8" width="20" height="8" rx="1" fill="currentColor"/>
                      <path d="M4 10h1M7 10h1M10 10h1M13 10h1M16 10h1M19 10h1" stroke="white" strokeWidth="1"/>
                      <path d="M3 12h2M6 12h2M9 12h2M12 12h2M15 12h2M18 12h2" stroke="white" strokeWidth="1"/>
                      <path d="M4 14h1M7 14h1M10 14h1M13 14h1M16 14h1M19 14h1" stroke="white" strokeWidth="1"/>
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
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                      <path d="M4 6h16l-1 12H5z" fill="currentColor"/>
                      <path d="M4 6l8-4 8 4" stroke="currentColor" strokeWidth="2" fill="none"/>
                      <path d="M8 6v10M16 6v10" stroke="white" strokeWidth="1.5"/>
                      <path d="M6 15h12" stroke="white" strokeWidth="1"/>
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
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                      <path d="M12 2l2.5 5.5L20 7l-4 3.5L17.5 16L12 13L6.5 16L8 10.5L4 7l5.5 0.5L12 2z" fill="currentColor"/>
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

      {/* Call to Action Section */}
      <section id="cta-section" className="cta-section">
        <div className="container">
          <div className="cta-content">
            <h2 className="cta-title">Pronto para uma Nova Experiência?</h2>
            <p className="cta-subtitle">Baixe o app Modify e descubra moda que combina com você</p>
            
            <div className="qr-code-container">
              <div className="qr-code-card">
                {/* QR Code - baseado na imagem real */}
                <div className="qr-code">
                  <svg width="120" height="120" viewBox="0 0 120 120" fill="none">
                    {/* Fundo branco */}
                    <rect width="120" height="120" fill="white"/>
                    
                    {/* QR Code pattern mais fiel à imagem */}
                    {/* Top-left corner (grande) */}
                    <rect x="10" y="10" width="30" height="30" fill="black"/>
                    <rect x="12" y="12" width="26" height="26" fill="white"/>
                    <rect x="14" y="14" width="22" height="22" fill="black"/>
                    <rect x="16" y="16" width="18" height="18" fill="white"/>
                    <rect x="18" y="18" width="14" height="14" fill="black"/>
                    <rect x="20" y="20" width="10" height="10" fill="white"/>
                    <rect x="22" y="22" width="6" height="6" fill="black"/>
                    <rect x="24" y="24" width="2" height="2" fill="white"/>
                    
                    {/* Top-right corner (grande) */}
                    <rect x="80" y="10" width="30" height="30" fill="black"/>
                    <rect x="82" y="12" width="26" height="26" fill="white"/>
                    <rect x="84" y="14" width="22" height="22" fill="black"/>
                    <rect x="86" y="16" width="18" height="18" fill="white"/>
                    <rect x="88" y="18" width="14" height="14" fill="black"/>
                    <rect x="90" y="20" width="10" height="10" fill="white"/>
                    <rect x="92" y="22" width="6" height="6" fill="black"/>
                    <rect x="94" y="24" width="2" height="2" fill="white"/>
                    
                    {/* Bottom-left corner (grande) */}
                    <rect x="10" y="80" width="30" height="30" fill="black"/>
                    <rect x="12" y="82" width="26" height="26" fill="white"/>
                    <rect x="14" y="84" width="22" height="22" fill="black"/>
                    <rect x="16" y="86" width="18" height="18" fill="white"/>
                    <rect x="18" y="88" width="14" height="14" fill="black"/>
                    <rect x="20" y="90" width="10" height="10" fill="white"/>
                    <rect x="22" y="92" width="6" height="6" fill="black"/>
                    <rect x="24" y="94" width="2" height="2" fill="white"/>
                    
                    {/* Bottom-right small square */}
                    <rect x="82" y="82" width="16" height="16" fill="black"/>
                    <rect x="84" y="84" width="12" height="12" fill="white"/>
                    <rect x="86" y="86" width="8" height="8" fill="black"/>
                    <rect x="88" y="88" width="4" height="4" fill="white"/>
                    <rect x="90" y="90" width="2" height="2" fill="black"/>
                    
                    {/* Padrão interno denso */}
                    {/* Linhas de timing */}
                    <rect x="52" y="10" width="2" height="30" fill="black"/>
                    <rect x="58" y="10" width="2" height="30" fill="black"/>
                    <rect x="64" y="10" width="2" height="30" fill="black"/>
                    <rect x="70" y="10" width="2" height="30" fill="black"/>
                    <rect x="76" y="10" width="2" height="30" fill="black"/>
                    
                    <rect x="10" y="52" width="30" height="2" fill="black"/>
                    <rect x="10" y="58" width="30" height="2" fill="black"/>
                    <rect x="10" y="64" width="30" height="2" fill="black"/>
                    <rect x="10" y="70" width="30" height="2" fill="black"/>
                    <rect x="10" y="76" width="30" height="2" fill="black"/>
                    
                    {/* Dados aleatórios */}
                    <rect x="52" y="52" width="2" height="2" fill="black"/>
                    <rect x="56" y="52" width="2" height="2" fill="black"/>
                    <rect x="62" y="52" width="2" height="2" fill="black"/>
                    <rect x="68" y="52" width="2" height="2" fill="black"/>
                    <rect x="74" y="52" width="2" height="2" fill="black"/>
                    
                    <rect x="52" y="56" width="2" height="2" fill="black"/>
                    <rect x="56" y="56" width="2" height="2" fill="white"/>
                    <rect x="62" y="56" width="2" height="2" fill="black"/>
                    <rect x="68" y="56" width="2" height="2" fill="white"/>
                    <rect x="74" y="56" width="2" height="2" fill="black"/>
                    
                    <rect x="52" y="62" width="2" height="2" fill="black"/>
                    <rect x="56" y="62" width="2" height="2" fill="black"/>
                    <rect x="62" y="62" width="2" height="2" fill="white"/>
                    <rect x="68" y="62" width="2" height="2" fill="black"/>
                    <rect x="74" y="62" width="2" height="2" fill="white"/>
                    
                    <rect x="52" y="68" width="2" height="2" fill="white"/>
                    <rect x="56" y="68" width="2" height="2" fill="black"/>
                    <rect x="62" y="68" width="2" height="2" fill="black"/>
                    <rect x="68" y="68" width="2" height="2" fill="white"/>
                    <rect x="74" y="68" width="2" height="2" fill="black"/>
                    
                    <rect x="52" y="74" width="2" height="2" fill="black"/>
                    <rect x="56" y="74" width="2" height="2" fill="white"/>
                    <rect x="62" y="74" width="2" height="2" fill="white"/>
                    <rect x="68" y="74" width="2" height="2" fill="black"/>
                    <rect x="74" y="74" width="2" height="2" fill="black"/>
                  </svg>
                </div>
                <p className="qr-text">Escaneie para baixar</p>
              </div>
            </div>
            
            <p className="cta-availability">Disponível em breve na App Store e Google Play</p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="footer">
        <div className="container">
          <div className="footer-content">
            <div className="footer-brand">
              <h4>MODIFY</h4>
              <p>Marketplace de moda único</p>
            </div>
            <div className="footer-social">
              <a href="https://www.instagram.com/modifybr/?hl=en" target="_blank" rel="noopener noreferrer">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" stroke="currentColor" strokeWidth="2"/>
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" stroke="currentColor" strokeWidth="2"/>
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" stroke="currentColor" strokeWidth="2"/>
                </svg>
        </a>
      </div>
          </div>
        </div>
      </footer>
      </QueryClientProvider>
      </div>
  )
}

export default App
