import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Header } from '@components/layout/Header/Header';
import { Footer } from '@components/layout/Footer';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { ProductFilters, type ProductFiltersData } from '@components/product';
import { useProductsExplore } from '@hooks/product/use-products-explore';
import './ExploreProductsPage.css';

// Mapeamento de seções para títulos
const sectionTitles: Record<string, string> = {
  trending: 'Em Alta',
  new: 'Novidades',
  promotions: 'Promoções',
};

export const ExploreProductsPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  
  // Detectar seção pela URL
  const getSectionFromPath = (): 'trending' | 'new' | 'promotions' | undefined => {
    const path = location.pathname;
    if (path.includes('/trending')) return 'trending';
    if (path.includes('/new')) return 'new';
    if (path.includes('/promotions')) return 'promotions';
    return undefined;
  };
  
  const section = getSectionFromPath();
  const isManualChange = useRef(false);
  
  // Inicializar filtros com a seção da URL
  const [filters, setFilters] = useState<ProductFiltersData>(() => {
    if (section) {
      return { section };
    }
    return {};
  });
  
  const { products, isLoading, totalCount } = useProductsExplore({ filters });

  // Atualizar filtros quando a seção mudar na URL, preservando outros filtros
  // Mas apenas se a mudança não veio do usuário (via filtros)
  useEffect(() => {
    if (!isManualChange.current) {
      if (section) {
        setFilters(prevFilters => ({ ...prevFilters, section }));
      } else {
        setFilters(prevFilters => {
          const { section: _, ...rest } = prevFilters;
          return rest;
        });
      }
    }
    // Resetar a flag após processar
    isManualChange.current = false;
  }, [section, location.pathname]);

  const handleProductClick = (productId: string, slug?: string) => {
    if (slug) {
      navigate(`/product/${slug}`);
    } else {
      navigate(`/product/${productId}`);
    }
  };

  const handleFiltersChange = (newFilters: ProductFiltersData) => {
    // Se a seção mudou, atualizar a URL
    if (newFilters.section !== filters.section) {
      isManualChange.current = true; // Marcar como mudança manual
      
      if (newFilters.section === 'trending') {
        navigate('/explore/products/trending', { replace: true });
      } else if (newFilters.section === 'new') {
        navigate('/explore/products/new', { replace: true });
      } else if (newFilters.section === 'promotions') {
        navigate('/explore/products/promotions', { replace: true });
      } else if (!newFilters.section && (section || filters.section)) {
        // Se removeu a seção (seja da URL ou dos filtros), voltar para a página base
        navigate('/explore/products', { replace: true });
      }
    }
    
    // Atualizar os filtros
    setFilters(newFilters);
  };

  return (
    <div className="explore-products-page">
      <Header />
      
      <main className="explore-products-main">
        <div className="explore-products-container">
          <header className="explore-products-header">
            <h1>{section && sectionTitles[section] ? sectionTitles[section] : 'Explorar Produtos'}</h1>
            {totalCount > 0 && (
              <p className="products-count">{totalCount} produtos encontrados</p>
            )}
          </header>

          <div className="explore-products-layout">
            {/* Sidebar de Filtros */}
            <aside className="filters-sidebar">
              <ProductFilters filters={filters} onFiltersChange={handleFiltersChange} />
            </aside>

            {/* Área de Produtos */}
            <div className="products-content">
              {isLoading ? (
                <div className="explore-products-loading">
                  <div className="loader"></div>
                  <p>Carregando produtos...</p>
                </div>
              ) : products.length === 0 ? (
                <div className="explore-products-empty">
                  <div className="empty-icon">📦</div>
                  <h2>Nenhum produto encontrado</h2>
                  <p>Não há produtos disponíveis com os filtros selecionados.</p>
                </div>
              ) : (
                <div className="explore-products-grid">
                  {products.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onClick={() => handleProductClick(product.id, product.slug)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

