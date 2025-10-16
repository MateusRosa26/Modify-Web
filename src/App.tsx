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
      <header className="header" role="banner">
        <div className="container">
          <div className="nav-brand">
            <h1>MODIFY</h1>
          </div>
          <nav className="nav-links" role="navigation" aria-label="Navegação principal">
            <a href="#sobre" aria-label="Ir para seção Sobre">SOBRE</a>
            <a href="#filosofia" aria-label="Ir para seção Quem Somos">QUEM SOMOS</a>
            <a href="#porque" aria-label="Ir para seção Solução">SOLUÇÃO</a>
            <button 
              className="login-btn"
              onClick={() => setShowLogin(!showLogin)}
              aria-label="Abrir modal de login"
            >
              LOGIN
            </button>
          </nav>
        </div>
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
            <TestAuth onDashboardAccess={() => setCurrentPage('dashboard')} />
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
                <br />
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
                  src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1000&q=80" 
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
                    <svg width="40" height="40" viewBox="0 0 1200 1200" fill="none">
                      <path d="m599.99 0c-6.332 0.011719-12.547 1.7227-17.988 4.9648l-503.34 298.82c-10.73 6.3945-17.285 17.98-17.234 30.469h-0.21484v531.74h0.21484v0.003907c0.019531 12.414 6.5664 23.906 17.234 30.258l503.34 298.82c5.4453 3.2266 11.66 4.9297 17.988 4.9297 6.332 0 12.547-1.7031 17.992-4.9297l503.62-298.82c10.613-6.3867 17.102-17.871 17.094-30.258h0.070313v-530.78c0.20312-6.293-1.2812-12.527-4.3008-18.055-3.0156-5.5273-7.457-10.145-12.863-13.379l-503.62-298.82c-5.4414-3.2383-11.656-4.9492-17.988-4.9609zm0 76.309 434.34 257.67-100.57 59.766-434.41-257.73zm-169.78 100.71 434.48 257.73-65.348 38.809-434.27-257.88zm-134.48 79.824 434.48 257.73-130.21 77.34-434.27-257.94zm-163.92 139.24 433.03 257.05v449.64l-433.04-257.05zm936.37 0.13281v449.5l-432.75 256.91v-449.64l126.9-75.273v166.88l-0.003906-0.003906c0.035156 0.59766 0.082031 1.1953 0.14453 1.7891 0.40234 8.418 3.8008 16.414 9.582 22.543 0.89453 0.94531 1.8359 1.8438 2.8281 2.6875 1.0117 0.86328 2.0703 1.668 3.168 2.4141 1.1133 0.73047 2.2656 1.3984 3.4492 2 1.1406 0.58984 2.3164 1.1172 3.5156 1.582 0.45703 0.17188 0.91797 0.33203 1.3789 0.48047 0.73047 0.27734 1.4648 0.53125 2.207 0.76172 1.3828 0.35938 2.7891 0.63672 4.207 0.82812 0.57031 0.058594 1.1445 0.10156 1.7227 0.13281 0.96094 0.10938 1.9258 0.17969 2.8906 0.21094h0.34766c0.52734-0.011719 1.0586-0.035156 1.5859-0.070313 0.45703-0.011719 0.91797-0.039062 1.3789-0.070312h0.21094c0.90234-0.10156 1.8008-0.24219 2.6914-0.41406 0.34766-0.039062 0.69531-0.082031 1.0391-0.13281 0.14062-0.042969 0.27734-0.085938 0.41406-0.13281 1-0.21094 1.9883-0.46484 2.9648-0.76172 0.16016-0.042968 0.32031-0.085937 0.48047-0.13281 0.046875-0.023438 0.097656-0.046875 0.14453-0.070312 0.11719-0.042969 0.23437-0.085938 0.34766-0.13281 0.74609-0.25 1.4805-0.52734 2.207-0.82812 0.13672-0.042969 0.27734-0.085938 0.41406-0.13281 0.48828-0.21875 0.96875-0.44922 1.4453-0.69141 0.46484-0.22266 0.92578-0.45312 1.3828-0.69531 0.44141-0.22266 0.875-0.45312 1.3047-0.69531l122.36-72.723c0.14062-0.070312 0.27734-0.14062 0.41406-0.21094 2.7227-1.4141 5.2461-3.1758 7.5156-5.2383 0.046875-0.023437 0.097656-0.046875 0.14453-0.070312 3.1367-2.8672 5.7266-6.2773 7.6523-10.066 0.070313-0.11719 0.14453-0.23047 0.21484-0.34766 0.14062-0.31641 0.27734-0.63672 0.41016-0.96094 0.097657-0.17969 0.19141-0.36328 0.28125-0.54688 0.097657-0.23047 0.19141-0.46094 0.28125-0.69141 0.11719-0.27344 0.23438-0.55078 0.34766-0.82813 0.070312-0.18359 0.14062-0.36328 0.21094-0.54687 0.12109-0.32031 0.23828-0.64063 0.34766-0.96094 0.023438-0.11328 0.046875-0.23047 0.070313-0.34766 0.14453-0.41016 0.28516-0.82422 0.41406-1.2383v-0.13281c0.097656-0.29688 0.19141-0.59766 0.28125-0.89453 0.050782-0.16016 0.097656-0.32031 0.14453-0.48047v-0.070312c0.074218-0.25391 0.14453-0.50781 0.21484-0.76172 0.050781-0.27344 0.10156-0.55078 0.14844-0.82812 0.14453-0.84375 0.26172-1.6953 0.34375-2.5508 0.027343-0.23047 0.050781-0.46094 0.070312-0.69141 0.027344-0.25391 0.050781-0.50781 0.070313-0.76172 0.027344-0.29688 0.050781-0.59375 0.074218-0.89453v-0.54688c0.035157-0.94141 0.035157-1.8828 0-2.8242v-207.07zm-181.08 107.46v146.89l-54.18 32.191v-146.96z" fill="currentColor" fillRule="evenodd"/>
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
              <div className="solution-image">
                <img 
                  src="https://images.unsplash.com/photo-1506905925346-21bda4d32df4?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1200&q=80" 
                  alt="Paisagem natural com plantas e texturas suaves representando sustentabilidade e transparência na moda" 
                  className="solution-image-real"
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Nossos Diferenciais Section */}
      <section className="section differentials-section" aria-labelledby="differentials-title">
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

      {/* Quem Somos Section */}
      <section id="filosofia" className="section about-section" aria-labelledby="about-title">
        <div className="container">
          <div className="about-content">
            <h4 className="about-subheader">QUEM SOMOS</h4>
            <h2 id="about-title" className="about-title">Nossa História</h2>
            <p className="about-subtitle">
              Nascemos para quebrar o padrão da moda massificada
            </p>
            
            <div className="about-grid">
              <div className="about-card">
                <div className="card-icon">
                  <div className="icon-container">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
                      <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                </div>
                <h3 className="card-title">O Problema</h3>
                <p className="card-description">
                  A moda se tornou padronizada. Mesmas peças, mesmos estilos, zero personalidade. Marcas promissoras lutavam para ser vistas, enquanto consumidores buscavam algo único.
                </p>
              </div>
              
              <div className="about-card">
                <div className="card-icon">
                  <div className="icon-container">
                    <svg width="56" height="56" viewBox="0 0 1200 1200" fill="none">
                    <path d="m480 854.4c-7.1992 0-13.199-4.8008-14.398-12-32.398-174-54-195.6-228-228-7.1992-1.1992-12-7.1992-12-14.398s4.8008-13.199 12-14.398c174-32.398 195.6-54 228-228 1.1992-7.1992 7.1992-12 14.398-12s13.199 4.8008 14.398 12c32.398 174 54 195.6 228 228 7.1992 1.1992 12 7.1992 12 14.398s-4.8008 13.199-12 14.398c-174 32.398-195.6 54-228 228-1.1992 7.2031-7.1992 12-14.398 12zm-168-254.4c105.6 26.398 141.6 62.398 168 168 26.398-105.6 62.398-141.6 168-168-105.6-26.398-141.6-62.398-168-168-26.398 105.6-62.398 141.6-168 168z" fill="currentColor" stroke="currentColor" strokeWidth="40"/>
                    <path d="m780 930c-7.1992 0-13.199-4.8008-14.398-10.801-24-85.199-39.602-100.8-123.6-123.6-6-1.1992-10.801-7.1992-10.801-14.398s4.8008-13.199 10.801-14.398c85.199-24 100.8-39.602 123.6-123.6 1.1992-6 7.1992-10.801 14.398-10.801s13.199 4.8008 14.398 10.801c24 84 39.602 100.8 123.6 123.6 6 2.3984 10.801 7.1992 10.801 14.398s-4.8008 13.199-10.801 14.398c-85.199 24-100.8 39.602-123.6 123.6-1.1992 6-7.1992 9.6016-14.398 10.801zm-85.199-150c45.602 18 67.199 39.602 85.199 85.199 18-45.602 39.602-67.199 86.398-85.199-45.602-18-68.398-40.801-86.398-85.199-16.801 44.398-39.602 67.199-85.199 85.199z" fill="currentColor" stroke="currentColor" strokeWidth="40"/>
                    <path d="m750 494.4c-7.1992 0-13.199-4.8008-14.398-10.801-15.602-55.199-24-63.602-79.199-79.199-6-2.3984-10.801-7.1992-10.801-14.398s4.8008-13.199 10.801-14.398c55.199-15.602 63.602-24 79.199-79.199 2.3984-6 7.1992-10.801 14.398-10.801s13.199 4.8008 14.398 10.801c15.602 55.199 24 63.602 79.199 79.199 6 2.3984 10.801 7.1992 10.801 14.398s-4.8008 13.199-10.801 14.398c-55.199 15.602-63.602 24-79.199 79.199-1.1992 7.2031-7.1992 10.801-14.398 10.801zm-44.398-104.4c21.602 10.801 34.801 22.801 44.398 44.398 10.801-21.602 22.801-34.801 44.398-44.398-21.602-10.801-34.801-22.801-44.398-44.398-10.801 21.598-22.801 33.598-44.398 44.398z" fill="currentColor" stroke="currentColor" strokeWidth="40"/>
                    </svg>
                  </div>
                </div>
                <h3 className="card-title">A Solução</h3>
                <p className="card-description">
                  Criamos um espaço onde criatividade e individualidade se encontram. Um marketplace que valoriza o trabalho artesanal, a transparência e a conexão genuína entre quem cria e quem veste.
                </p>
              </div>
              
              <div className="about-card">
                <div className="card-icon">
                  <div className="icon-container">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      <circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="1.5"/>
                      <path d="M23 21v-2a4 4 0 0 0-3-3.87" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                </div>
                <h3 className="card-title">Nossa Missão</h3>
                <p className="card-description">
                  Modernizar a compra de moda no Brasil, conectando pessoas a peças autorais com informação clara por peça e quebrando a padronização da moda. Mais confiança na compra — menos dúvidas e devoluções, mais valor para quem cria e para quem veste.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Nossos Pilares Section */}
      <section className="section pillars-section" aria-labelledby="pillars-title">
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

      {/* Call to Action Section - Temporariamente removida */}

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
                <a href="#" target="_blank" rel="noopener noreferrer" aria-label="Siga-nos no TikTok">
                  TikTok
                </a>
              </div>
            </div>
            
            <nav className="footer-links-group" role="navigation" aria-label="Links do rodapé">
              <div className="footer-column">
                <h5>Empresa</h5>
                <a href="#sobre" aria-label="Sobre a Modify">Sobre Nós</a>
                <a href="#" aria-label="Trabalhe conosco na Modify">Trabalhe Conosco</a>
                <a href="#" aria-label="Área de imprensa">Imprensa</a>
              </div>
              
              <div className="footer-column">
                <h5>Suporte</h5>
                <a href="#" aria-label="Perguntas frequentes">FAQ</a>
                <a href="#" aria-label="Entre em contato conosco">Contato</a>
                <a href="#" aria-label="Central de ajuda">Central de Ajuda</a>
              </div>
              
              <div className="footer-column">
                <h5>Legal</h5>
                <a href="#" aria-label="Política de privacidade">Privacidade</a>
                <a href="#" aria-label="Termos de uso">Termos de Uso</a>
                <a href="#" aria-label="Política de trocas e devoluções">Política de Trocas</a>
              </div>
            </nav>
          </div>
          
          <div className="footer-bottom">
            <div className="footer-bottom-content">
              <div className="footer-copyright">
                <p>© 2025 Modify. Todos os direitos reservados.</p>
                <p>Feito com ♥ para quem valoriza moda autoral</p>
              </div>
            </div>
          </div>
        </div>
      </footer>
      </QueryClientProvider>
      </div>
  )
}

export default App
