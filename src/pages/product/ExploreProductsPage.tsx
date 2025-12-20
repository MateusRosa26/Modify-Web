import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Header } from '@components/layout/Header/Header';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { useProductsExplore } from '@hooks/product/use-products-explore';
import './ExploreProductsPage.css';

export const ExploreProductsPage: React.FC = () => {
  const navigate = useNavigate();
  const { products, isLoading, totalCount } = useProductsExplore();

  const handleProductClick = (productId: string, slug?: string) => {
    if (slug) {
      navigate(`/product/${slug}`);
    } else {
      navigate(`/product/${productId}`);
    }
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

          {isLoading ? (
            <div className="explore-products-loading">
              <div className="loader"></div>
              <p>Carregando produtos...</p>
            </div>
          ) : products.length === 0 ? (
            <div className="explore-products-empty">
              <div className="empty-icon">📦</div>
              <h2>Nenhum produto encontrado</h2>
              <p>Não há produtos disponíveis no momento.</p>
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
    </div>
  );
};

