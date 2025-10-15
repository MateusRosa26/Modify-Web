import './App.css'

function App() {
  return (
    <div className="app">
      {/* Header */}
      <header className="header">
        <div className="container">
          <div className="nav-brand">
            <h1>MODIFY</h1>
          </div>
          <nav className="nav-links">
            <a href="#filosofia">FILOSOFIA</a>
            <a href="#dores">DORES</a>
            <a href="#porque">POR QUE</a>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="hero">
        <div className="container">
          <div className="hero-content">
            <div className="hero-left">
              <h1>MODIFY</h1>
              <div className="hero-image-text">
                <div className="hero-image">
                  <div className="placeholder-image vertical">
                    <p>Imagem Hero</p>
                  </div>
                </div>
                <div className="hero-description">
                  <p>MARKETPLACE DE MODA<br/>ÚNICO</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Origem/Filosofia Section */}
      <section id="filosofia" className="section">
        <div className="container">
          <div className="section-content">
            <div className="section-text">
              <h3>ORIGEM / FILOSOFIA DA EMPRESA</h3>
              <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.</p>
              <p>Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.</p>
              <p>Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt explicabo.</p>
              <p>Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit, sed quia consequuntur magni dolores eos qui ratione voluptatem sequi nesciunt.</p>
            </div>
            <div className="section-image">
              <div className="placeholder-image">
                <p>Imagem Filosofia</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dores Sanadas Section */}
      <section id="dores" className="section section-alt">
        <div className="container">
          <div className="section-content">
            <div className="section-image">
              <div className="placeholder-image">
                <p>Imagem Dores</p>
              </div>
            </div>
            <div className="section-text">
              <h3>DORES SANADAS</h3>
              <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.</p>
              <p>Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.</p>
              <p>Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt explicabo.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Por que usar a Modify Section */}
      <section id="porque" className="section">
        <div className="container">
          <div className="section-content">
            <div className="section-text">
              <h3>POR QUE USAR A MODIFY</h3>
              <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.</p>
              <p>Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.</p>
              <p>Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt explicabo.</p>
              <p>Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit, sed quia consequuntur magni dolores eos qui ratione voluptatem sequi nesciunt.</p>
              <p>Neque porro quisquam est, qui dolorem ipsum quia dolor sit amet, consectetur, adipisci velit, sed quia non numquam eius modi tempora incidunt ut labore et dolore magnam aliquam quaerat voluptatem.</p>
            </div>
            <div className="section-image">
              <div className="placeholder-image">
                <p>Imagem Por que</p>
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
              <a href="https://instagram.com/modify" target="_blank" rel="noopener noreferrer">
                INSTAGRAM
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default App

