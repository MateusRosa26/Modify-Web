import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useHomepageProducts, useHomepageStores, useProductSearch } from '@hooks/homepage';
import { Header } from '@components/layout/Header/Header';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { StoreCard } from '@components/marketplace/Cards/StoreCard';
import { ROUTES } from '@constants/routes';
import './MarketplacePage.css';
import './marketplace/Banners.css';
import './marketplace/Sections.css';
import './marketplace/Products.css';
import './marketplace/Stores.css';
import './marketplace/Explore.css';
import './marketplace/SearchResults.css';

export const MarketplacePage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const searchQuery = searchParams.get('search') || '';
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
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

  // Banners com imagens do Picsum
  const banners = [
    {
      id: 1,
      image: 'https://picsum.photos/1920/600?random=1',
      title: 'Moda Sustentável',
      subtitle: 'Consciência e Estilo',
      cta: 'Descobrir >'
    },
    {
      id: 2,
      image: 'https://picsum.photos/1920/600?random=2',
      title: 'Peças Únicas',
      subtitle: 'Feitas com propósito',
      cta: 'Explorar >'
    },
    {
      id: 3,
      image: 'https://picsum.photos/1920/600?random=3',
      title: 'Marcas Brasileiras',
      subtitle: 'Autenticidade e qualidade',
      cta: 'Conhecer >'
    }
  ];

  // Buscar produtos por seção
  const { products: trendingProducts, isLoading: isLoadingTrending } = useHomepageProducts({
    section: 'trending',
    limit: 10,
  });

  const { products: newProducts, isLoading: isLoadingNew } = useHomepageProducts({
    section: 'new',
    limit: 10,
  });

  const { products: promotionProducts, isLoading: isLoadingPromotions } = useHomepageProducts({
    section: 'promotions',
    limit: 10,
  });

  // Buscar lojas
  const { stores, isLoading: isLoadingStores } = useHomepageStores({
    limit: 10,
    featured: true,
  });

  // Busca de produtos
  const { products: searchResults, isLoading: isLoadingSearch } = useProductSearch({
    searchQuery,
    limit: 20,
    enabled: searchQuery.trim().length > 0,
  });

  const handleProductClick = (productId: string, slug?: string) => {
    if (slug) {
      navigate(`/product/${slug}`);
    } else {
      navigate(`/product/${productId}`);
    }
  };

  const handleStoreClick = (storeId: string) => {
    navigate(`/store/${storeId}`);
  };

  // Auto-rotate banners
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentBannerIndex((prev) => (prev + 1) % banners.length);
    }, 5000); // Troca a cada 5 segundos

    return () => clearInterval(interval);
  }, [banners.length]);

  const showSearchResults = searchQuery.trim().length > 0;
  const displayProducts = showSearchResults ? searchResults : [];

  return (
    <div className="marketplace-page">
      <Header />

      <main className="marketplace-main">
        {/* Resultados da busca */}
        {showSearchResults && (
          <section className="marketplace-section search-results-section">
            <div className="container">
              <div className="search-results-header">
                <h2 className="search-results-title">
                  Resultados da busca: <span className="search-query">"{searchQuery}"</span>
                </h2>
              </div>
              {isLoadingSearch ? (
                <div className="loading-state">Carregando...</div>
              ) : displayProducts.length > 0 ? (
                <div className="products-grid">
                  {displayProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onClick={() => handleProductClick(product.id, product.slug)}
                    />
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <p>Nenhum produto encontrado para "{searchQuery}"</p>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Seções normais quando não há busca */}
        {!showSearchResults && (
          <>
            {/* Banners */}
            <section className="marketplace-banners">
              <div className="banner-carousel">
                {banners.map((banner, index) => (
                  <div 
                    key={banner.id}
                    className={`banner-item ${index === currentBannerIndex ? 'active' : ''}`}
                    style={{ backgroundImage: `url(${banner.image})` }}
                  >
                    <div className="banner-overlay"></div>
                    <div className="banner-content">
                      <h2>{banner.title}</h2>
                      <p>{banner.subtitle}</p>
                      <button className="banner-cta">{banner.cta}</button>
                    </div>
                  </div>
                ))}
                <div className="banner-dots">
                  {banners.map((_, index) => (
                    <button
                      key={index}
                      className={`banner-dot ${index === currentBannerIndex ? 'active' : ''}`}
                      onClick={() => setCurrentBannerIndex(index)}
                      aria-label={`Ir para banner ${index + 1}`}
                    />
                  ))}
                </div>
              </div>
            </section>

            {/* Em Alta */}
            <section className="marketplace-section products-section">
              <div className="container">
                <div className="section-header">
                  <h2 className="section-title">Em Alta</h2>
                  <button className="section-link">Ver todos</button>
                </div>
                {isLoadingTrending ? (
                  <div className="loading-state">Carregando...</div>
                ) : (
                  <ProductsCarousel products={trendingProducts} onProductClick={handleProductClick} />
                )}
              </div>
            </section>

            {/* Novidades */}
            <section className="marketplace-section products-section">
              <div className="container">
                <div className="section-header">
                  <h2 className="section-title">Novidades</h2>
                  <button className="section-link">Ver todos</button>
                </div>
                {isLoadingNew ? (
                  <div className="loading-state">Carregando...</div>
                ) : (
                  <ProductsCarousel products={newProducts} onProductClick={handleProductClick} />
                )}
              </div>
            </section>

            {/* Promoções */}
            <section className="marketplace-section products-section">
              <div className="container">
                <div className="section-header">
                  <h2 className="section-title">Promoções</h2>
                  <button className="section-link">Ver todos</button>
                </div>
                {isLoadingPromotions ? (
                  <div className="loading-state">Carregando...</div>
                ) : (
                  <ProductsCarousel products={promotionProducts} onProductClick={handleProductClick} />
                )}
              </div>
            </section>

            {/* Explorar Lojas */}
            <section className="marketplace-section">
              <div className="container">
                <div className="section-header">
                  <h2 className="section-title">Explorar Lojas</h2>
                  <button 
                    className="section-link"
                    onClick={() => navigate(ROUTES.EXPLORE_STORES)}
                  >
                    Ver todos
                  </button>
                </div>
                {isLoadingStores ? (
                  <div className="loading-state">Carregando...</div>
                ) : (
                  <div className="stores-grid">
                    {stores.map((store) => (
                      <StoreCard
                        key={store.id}
                        store={store}
                        onClick={() => handleStoreClick(store.id)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Explorar Produtos */}
            <section className="marketplace-section">
              <div className="container">
                <div className="section-header">
                  <h2 className="section-title">Explorar Produtos</h2>
                  <button 
                    className="section-link"
                    onClick={() => navigate(ROUTES.EXPLORE_PRODUCTS)}
                  >
                    Ver todos
                  </button>
                </div>
                <div className="explore-card">
                  <div className="explore-content">
                    <h3>Descubra produtos que combinam com você</h3>
                    <p>Feito por quem ama o que faz</p>
                    <button 
                      className="explore-button"
                      onClick={() => navigate(ROUTES.EXPLORE_PRODUCTS)}
                    >
                      Explorar
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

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
                <a href={ROUTES.SOBRE} aria-label="Sobre a Modify">Sobre Nós</a>
                <a href="#" aria-label="Trabalhe conosco na Modify">Trabalhe Conosco</a>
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

      {/* Modal de Termos de Uso do Usuário */}
      {showUserTermsModal && (
        <div 
          className="modal-overlay" 
          onClick={() => setShowUserTermsModal(false)}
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
            onClick={(e) => e.stopPropagation()}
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
          onClick={() => setShowSellerTermsModal(false)}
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
            onClick={(e) => e.stopPropagation()}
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
          onClick={() => setShowPrivacyModal(false)}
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
            onClick={(e) => e.stopPropagation()}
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
    </div>
  );
};

// Componente de Carrossel de Produtos com Setas
interface ProductsCarouselProps {
  products: any[];
  onProductClick: (productId: string, slug?: string) => void;
}

const ProductsCarousel: React.FC<ProductsCarouselProps> = ({ products, onProductClick }) => {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [showLeftArrow, setShowLeftArrow] = React.useState(false);
  const [showRightArrow, setShowRightArrow] = React.useState(false);

  const checkScrollButtons = React.useCallback(() => {
    if (!scrollRef.current) return;
    
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setShowLeftArrow(scrollLeft > 10);
    setShowRightArrow(scrollLeft < scrollWidth - clientWidth - 10);
  }, []);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      checkScrollButtons();
    }, 100);
    
    const scrollElement = scrollRef.current;
    if (scrollElement) {
      scrollElement.addEventListener('scroll', checkScrollButtons);
      window.addEventListener('resize', checkScrollButtons);
    }
    return () => {
      clearTimeout(timer);
      if (scrollElement) {
        scrollElement.removeEventListener('scroll', checkScrollButtons);
      }
      window.removeEventListener('resize', checkScrollButtons);
    };
  }, [checkScrollButtons, products]);

  const scroll = (direction: 'left' | 'right') => {
    if (!scrollRef.current) return;
    
    const scrollAmount = scrollRef.current.clientWidth * 0.8;
    const newScrollLeft = scrollRef.current.scrollLeft + (direction === 'right' ? scrollAmount : -scrollAmount);
    
    scrollRef.current.scrollTo({
      left: newScrollLeft,
      behavior: 'smooth'
    });
  };

  return (
    <div className="products-carousel-wrapper">
      {showLeftArrow && (
        <button
          className="carousel-arrow carousel-arrow-left"
          onClick={() => scroll('left')}
          aria-label="Anterior"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
      )}
      <div className="products-scroll" ref={scrollRef}>
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onClick={() => onProductClick(product.id, product.slug)}
          />
        ))}
      </div>
      {showRightArrow && (
        <button
          className="carousel-arrow carousel-arrow-right"
          onClick={() => scroll('right')}
          aria-label="Próximo"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      )}
    </div>
  );
};
