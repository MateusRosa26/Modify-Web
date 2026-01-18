import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Header } from '@components/layout/Header/Header';
import { Footer } from '@components/layout/Footer';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { ProductFilters, type ProductFiltersData } from '@components/product';
import { useProductsExplore } from '@hooks/product/use-products-explore';
import './ExploreProductsPage.css';

export const ExploreProductsPage: React.FC = () => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState<ProductFiltersData>({});
  const { products, isLoading, totalCount } = useProductsExplore({ filters });

  const handleProductClick = (productId: string, slug?: string) => {
    if (slug) {
      navigate(`/product/${slug}`);
    } else {
      navigate(`/product/${productId}`);
    }
  };

  const handleFiltersChange = (newFilters: ProductFiltersData) => {
    setFilters(newFilters);
  };

  return (
    <div className="explore-products-page">
      <Header />
      
      <main className="explore-products-main">
        <div className="explore-products-container">
          <header className="explore-products-header">
            <h1>Explorar Produtos</h1>
            {totalCount > 0 && (
              <p className="products-count">{totalCount} produtos encontrados</p>
            )}
          </header>

          <ProductFilters filters={filters} onFiltersChange={handleFiltersChange} />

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
      </main>

      <Footer />
    </div>
  );
};

