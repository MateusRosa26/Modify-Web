import { useState } from 'react'
import './App.css'
import { TestAuth } from './pages/TestAuth'
import { SellerDashboard } from './pages/SellerDashboard'
import { OrdersManagement } from './pages/OrdersManagement'
import { ProductWizard } from './pages/ProductWizard'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const queryClient = new QueryClient()

function App() {
  const [showLogin, setShowLogin] = useState(false)
  const [currentPage, setCurrentPage] = useState<'dashboard' | 'orders' | 'product-wizard' | null>(null)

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
          {currentPage === 'product-wizard' && <ProductWizard />}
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
            <a href="#dores">PROBLEMA</a>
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
              <p className="hero-subtitle">MARKETPLACE DE MODA ÚNICO</p>
              <p className="hero-description">Plataforma (app + web) que conecta pessoas a marcas e designers independentes, com peças exclusivas, guias de medidas personalizados e transparência de tecidos para uma compra segura e consciente.</p>
              <button className="cta-primary">
                <span>EM BREVE</span>
              </button>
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

      {/* Sobre Section */}
      <section id="sobre" className="section">
        <div className="container">
          <div className="section-content">
            <div className="section-text">
              <h3>Sobre</h3>
              <p>A venda online ficou cara para quem cria e confusa para quem compra. Nesse contexto nasce a Modify, um marketplace de moda, focado em pequenas marcas com insights de performance e uma operação simples do cadastro ao pós-venda.</p>
            </div>
            <div className="section-image">
              <img 
                src="https://images.unsplash.com/photo-1558769132-cb1aea458c5e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1000&q=80" 
                alt="Fashion atelier workspace" 
                className="section-image-real"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Quem Somos Section */}
      <section id="filosofia" className="section section-alt">
        <div className="container">
          <div className="section-content">
            <div className="section-image">
              <img 
                src="https://images.unsplash.com/photo-1469334031218-e382a71b716b?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1000&q=80" 
                alt="Fashion community and creativity" 
                className="section-image-real"
              />
            </div>
            <div className="section-text">
              <h3>Quem Somos</h3>
              <p>Aqui, cada produto é apresentado com contexto e transparência, para uma experiência mais moderna, consciente e confiável.</p>
              <p>Somos uma comunidade que valoriza criatividade, qualidade e processos responsáveis. Unimos guias de medidas intuitivos e transparência de materiais para reduzir dúvidas e trocas, enquanto damos aos designers sistemas práticos e público qualificado.</p>
              <p>Da captação à entrega, tudo o que sua marca precisa em um só lugar.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Problema e Solução Section */}
      <section id="dores" className="section">
        <div className="container">
          <div className="problems-solutions-container">
            <h2 className="section-title">Problema e Nossas Soluções</h2>
            
            {/* Problemas */}
            <div className="problems-grid">
              <div className="problem-card">
                <div className="card-icon">$</div>
                <h3>Venda Online Cara</h3>
                <p>Comissões altas e taxas abusivas em marketplaces tradicionais</p>
              </div>
              
              <div className="problem-card">
                <div className="card-icon">
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                    <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2"/>
                    <path d="m21 21-4.35-4.35" stroke="currentColor" strokeWidth="2"/>
                  </svg>
                </div>
                <h3>Dificuldade de Destaque</h3>
                <p>Pequenas marcas se perdem em oceanos de produtos sem contexto</p>
              </div>
              
              <div className="problem-card">
                <div className="card-icon">?</div>
                <h3>Experiência Confusa</h3>
                <p>Compradores se perdem sem transparência de materiais e medidas</p>
              </div>
            </div>

            {/* Setas de conexão */}
            <div className="connection-arrows">
              <div className="arrow arrow-1">
                <svg width="40" height="80" viewBox="0 0 40 80">
                  <path d="M20 10 L20 60 L15 55 M20 60 L25 55" stroke="#666666" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <div className="arrow arrow-2">
                <svg width="40" height="80" viewBox="0 0 40 80">
                  <path d="M20 10 L20 60 L15 55 M20 60 L25 55" stroke="#666666" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <div className="arrow arrow-3">
                <svg width="40" height="80" viewBox="0 0 40 80">
                  <path d="M20 10 L20 60 L15 55 M20 60 L25 55" stroke="#666666" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
            </div>

            {/* Soluções */}
            <div className="solutions-grid">
              <div className="solution-card">
                <div className="card-icon">
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                    <path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="2"/>
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
                  </svg>
                </div>
                <h3>Comissões Justas</h3>
                <p>Taxas transparentes e acessíveis para pequenas marcas</p>
              </div>
              
              <div className="solution-card">
                <div className="card-icon">
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" stroke="currentColor" strokeWidth="2"/>
                    <circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="2"/>
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87" stroke="currentColor" strokeWidth="2"/>
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" stroke="currentColor" strokeWidth="2"/>
                  </svg>
                </div>
                <h3>Público Qualificado</h3>
                <p>Algoritmo que conecta marcas com seu público ideal</p>
              </div>
              
              <div className="solution-card">
                <div className="card-icon">
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="currentColor" strokeWidth="2"/>
                    <path d="M14 2v6h6" stroke="currentColor" strokeWidth="2"/>
                    <path d="M16 13H8" stroke="currentColor" strokeWidth="2"/>
                    <path d="M16 17H8" stroke="currentColor" strokeWidth="2"/>
                    <path d="M10 9H8" stroke="currentColor" strokeWidth="2"/>
                  </svg>
                </div>
                <h3>Transparência Total</h3>
                <p>Guias de medidas e materiais para reduzir dúvidas</p>
              </div>
            </div>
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
