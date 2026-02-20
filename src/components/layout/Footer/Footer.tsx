import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@constants/routes';

export const Footer: React.FC = () => {
  const [showUserTermsModal, setShowUserTermsModal] = useState(false);
  const [showSellerTermsModal, setShowSellerTermsModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [userTermsContent, setUserTermsContent] = useState<string>('');
  const [sellerTermsContent, setSellerTermsContent] = useState<string>('');
  const [privacyContent, setPrivacyContent] = useState<string>('');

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

    // Carregar política de privacidade
    fetch('/PoliticadePrivacidade.md')
      .then(response => response.text())
      .then(text => setPrivacyContent(text))
      .catch(error => {
        console.error('Erro ao carregar política de privacidade:', error);
        setPrivacyContent('Erro ao carregar a política de privacidade. Por favor, tente novamente.');
      });
  }, []);

  return (
    <>
      {/* Footer */}
      <footer className="footer" role="contentinfo">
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
                <a href={ROUTES.SOBRE} aria-label="Sobre a Modify">Sobre Nós</a>
                <Link to={ROUTES.BLOG} aria-label="Blog da Modify">Blog</Link>
                <a href={ROUTES.SELLER_SIGNUP} aria-label="Trabalhe conosco na Modify - Criar conta de vendedor">Trabalhe Conosco</a>
                <a href={ROUTES.PRICING} aria-label="Planos para vender roupas online">Planos</a>
              </div>
              
              <div className="footer-column">
                <h5>Suporte</h5>
                <a href="#differentials" aria-label="Perguntas frequentes">FAQ</a>
                <a href="#" aria-label="Entre em contato conosco">Contato</a>
              </div>
              
              <div className="footer-column">
                <h5>Legal</h5>
                <button 
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setShowUserTermsModal(true);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#b0b0b0',
                    textDecoration: 'none',
                    fontSize: '15px',
                    cursor: 'pointer',
                    textAlign: 'left',
                    padding: 0,
                    fontFamily: 'inherit',
                    transition: 'color 0.3s ease',
                    lineHeight: '1.6'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = '#ffffff';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = '#b0b0b0';
                  }}
                  aria-label="Termo de uso para usuários"
                >
                  Termo de Uso - Usuário
                </button>
                <button 
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setShowSellerTermsModal(true);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#b0b0b0',
                    textDecoration: 'none',
                    fontSize: '15px',
                    cursor: 'pointer',
                    textAlign: 'left',
                    padding: 0,
                    fontFamily: 'inherit',
                    transition: 'color 0.3s ease',
                    lineHeight: '1.6'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = '#ffffff';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = '#b0b0b0';
                  }}
                  aria-label="Termo de uso para vendedores"
                >
                  Termo de Uso - Vendedor
                </button>
                <button 
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setShowPrivacyModal(true);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#b0b0b0',
                    textDecoration: 'none',
                    fontSize: '15px',
                    cursor: 'pointer',
                    textAlign: 'left',
                    padding: 0,
                    fontFamily: 'inherit',
                    transition: 'color 0.3s ease',
                    lineHeight: '1.6'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = '#ffffff';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = '#b0b0b0';
                  }}
                  aria-label="Política de privacidade"
                >
                  Política de Privacidade
                </button>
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
                    <a href="https://wa.me/5521936182394" target="_blank" rel="noopener noreferrer" style={{ color: '#e6a57e', textDecoration: 'none', display: 'inline-block', whiteSpace: 'nowrap' }}>(21) 93618-2394</a>
                  </div>
                </div>
              </div>

              {/* Coluna Explorar: movida para o final do nav e oculta (mantida no DOM para acessibilidade/SEO se necessário) */}
              <div className="footer-column footer-column--hidden" aria-hidden="true">
                <h5>Explorar</h5>
                <a href="/explore/products" aria-label="Explorar produtos">Produtos</a>
                <a href="/explore/stores" aria-label="Explorar lojas e marcas">Lojas</a>
                <a href="/" aria-label="Voltar ao marketplace">Marketplace</a>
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
            zIndex: 10010,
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
            zIndex: 10010,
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

      {/* Modal de Política de Privacidade */}
      {showPrivacyModal && (
        <div 
          className="modal-overlay" 
          onMouseDown={(e) => { if (e.target === e.currentTarget) setShowPrivacyModal(false); }}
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
            zIndex: 10010,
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
                Política de Privacidade
              </h2>
              <button
                onClick={() => setShowPrivacyModal(false)}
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
                {privacyContent || 'Carregando política de privacidade...'}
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
                onClick={() => setShowPrivacyModal(false)}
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
    </>
  );
};
