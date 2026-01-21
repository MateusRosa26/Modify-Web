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
  const getSectionFromPath = (pathname: string): 'trending' | 'new' | 'promotions' | undefined => {
    if (pathname.includes('/trending')) return 'trending';
    if (pathname.includes('/new')) return 'new';
    if (pathname.includes('/promotions')) return 'promotions';
    return undefined;
  };
  
  // Ler query params da URL
  const getFiltersFromURL = (pathname: string, search: string): ProductFiltersData => {
    const searchParams = new URLSearchParams(search);
    const filters: ProductFiltersData = {};
    
    // Seção do path
    const sectionFromPath = getSectionFromPath(pathname);
    if (sectionFromPath) {
      filters.section = sectionFromPath;
    }
    
    // Categoria da query string
    const categoryId = searchParams.get('category');
    if (categoryId) {
      filters.categoryIds = [categoryId];
    }
    
    // Subcategoria da query string
    const subcategoryId = searchParams.get('subcategory');
    if (subcategoryId) {
      filters.subcategoryIds = [subcategoryId];
    }
    
    return filters;
  };
  
  const section = getSectionFromPath(location.pathname);
  const isManualChange = useRef(false);
  
  // Inicializar filtros com a seção da URL e query params
  const [filters, setFilters] = useState<ProductFiltersData>(() => {
    return getFiltersFromURL(location.pathname, location.search);
  });
  
  const { products, isLoading, totalCount } = useProductsExplore({ filters });

  // Atualizar filtros quando a URL mudar (pathname ou search), preservando outros filtros
  // Mas apenas se a mudança não veio do usuário (via filtros)
  useEffect(() => {
    if (!isManualChange.current) {
      const urlFilters = getFiltersFromURL(location.pathname, location.search);
      setFilters(prevFilters => {
        // Mesclar filtros da URL com filtros existentes
        // Priorizar filtros da URL para categoryIds e subcategoryIds
        return {
          ...prevFilters,
          ...urlFilters,
        };
      });
    }
    // Resetar a flag após processar
    isManualChange.current = false;
  }, [location.pathname, location.search]);

  const handleProductClick = (productId: string, slug?: string) => {
    if (slug) {
      navigate(`/product/${slug}`);
    } else {
      navigate(`/product/${productId}`);
    }
  };

  const handleFiltersChange = (newFilters: ProductFiltersData) => {
    isManualChange.current = true; // Marcar como mudança manual
    
    // Construir URL com base nos filtros
    const searchParams = new URLSearchParams();
    
    // Adicionar categoria se houver
    if (newFilters.categoryIds && newFilters.categoryIds.length > 0) {
      searchParams.set('category', newFilters.categoryIds[0]);
    }
    
    // Adicionar subcategoria se houver
    if (newFilters.subcategoryIds && newFilters.subcategoryIds.length > 0) {
      searchParams.set('subcategory', newFilters.subcategoryIds[0]);
    }
    
    // Determinar o path baseado na seção
    let path = '/explore/products';
    if (newFilters.section === 'trending') {
      path = '/explore/products/trending';
    } else if (newFilters.section === 'new') {
      path = '/explore/products/new';
    } else if (newFilters.section === 'promotions') {
      path = '/explore/products/promotions';
    }
    
    // Navegar com query params
    const queryString = searchParams.toString();
    navigate(`${path}${queryString ? `?${queryString}` : ''}`, { replace: true });
    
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

