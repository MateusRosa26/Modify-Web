import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWishlist } from '@contexts/WishlistContext';
import { Header } from '@components/layout/Header/Header';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { StoreCard } from '@components/marketplace/Cards/StoreCard';
import './WishlistPage.css';

const WishlistPage: React.FC = () => {
  const { wishlist, isLoading } = useWishlist();
  const [activeTab, setActiveTab] = useState<'product' | 'store'>('product');
  const navigate = useNavigate();

  const filteredItems = wishlist.filter(item => item.item_type === activeTab);

  const handleProductClick = (product: any) => {
    navigate(`/product/${product.slug || product.id}`);
  };

  const handleStoreClick = (store: any) => {
    navigate(`/store/${store.id}`);
  };

  return (
    <div className="wishlist-page">
      <Header />
      
      <main className="wishlist-main">
        <div className="wishlist-container">
          <header className="wishlist-header">
            <h1>Minha Lista de Desejos</h1>
            
            <div className="wishlist-toggle-container">
              <div className="wishlist-toggle">
                <button 
                  className={`toggle-btn ${activeTab === 'product' ? 'active' : ''}`}
                  onClick={() => setActiveTab('product')}
                >
                  Produtos
                </button>
                <button 
                  className={`toggle-btn ${activeTab === 'store' ? 'active' : ''}`}
                  onClick={() => setActiveTab('store')}
                >
                  Lojas
                </button>
                <div 
                  className="toggle-slider" 
                  style={{ transform: `translateX(${activeTab === 'product' ? '0' : '100%'})` }}
                />
              </div>
            </div>
          </header>

          {isLoading ? (
            <div className="wishlist-loading">Carregando seus favoritos...</div>
          ) : filteredItems.length === 0 ? (
            <div className="wishlist-empty">
              <div className="empty-icon">❤️</div>
              <h2>Sua lista está vazia</h2>
              <p>
                Você ainda não favoritou nenhum {activeTab === 'product' ? 'produto' : 'loja'}.
                Explore o marketplace e clique no coração para salvar seus itens favoritos!
              </p>
              <a href="/marketplace" className="explore-btn">Explorar Marketplace</a>
            </div>
          ) : (
            <div className={`wishlist-grid ${activeTab === 'product' ? 'products-grid' : 'stores-grid'}`}>
              {filteredItems.map(item => (
                <div key={item.id} className="wishlist-item-wrapper">
                  {activeTab === 'product' ? (
                    <ProductCard 
                      product={item.item_data} 
                      onClick={() => handleProductClick(item.item_data)}
                    />
                  ) : (
                    <StoreCard 
                      store={item.item_data} 
                      onClick={() => handleStoreClick(item.item_data)}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default WishlistPage;
