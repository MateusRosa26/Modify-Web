import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useProductCategories, useProductSubcategories } from '@hooks/product/use-product-categories';
import { ROUTES } from '@constants/routes';
import { LoginForm } from '@components/auth/LoginForm/LoginForm';
import { supabase } from '@lib/supabase';
import { useCart } from '@contexts/CartContext';
import { useWishlist } from '@contexts/WishlistContext';
import { useAuth } from '@hooks/auth';
import './Header.css';

export const Header: React.FC = () => {
  const navigate = useNavigate();
  const { totalItems, setIsCartOpen } = useCart();
  const { wishlist } = useWishlist();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [hoveredCategoryId, setHoveredCategoryId] = useState<string | null>(null);
  const leaveTimeoutRef = useRef<number | null>(null);

  const { data: categories = [] } = useProductCategories();
  const wishlistCount = wishlist.length;

  const handleLogoClick = (e: React.MouseEvent) => {
    e.preventDefault();
    navigate('/');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/marketplace?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleLoginSuccess = async () => {
    await new Promise(resolve => setTimeout(resolve, 500));
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      setIsLoginModalOpen(false);
      // Não precisa recarregar a página, o hook useAuth vai atualizar automaticamente
    }
  };

  const handleCategoryEnter = useCallback((categoryId: string) => {
    if (leaveTimeoutRef.current) {
      clearTimeout(leaveTimeoutRef.current);
      leaveTimeoutRef.current = null;
    }
    setHoveredCategoryId(categoryId);
  }, []);

  const handleCategoryLeave = useCallback(() => {
    leaveTimeoutRef.current = window.setTimeout(() => {
      setHoveredCategoryId(null);
    }, 150);
  }, []);

  useEffect(() => {
    return () => {
      if (leaveTimeoutRef.current) {
        clearTimeout(leaveTimeoutRef.current);
      }
    };
  }, []);

  return (
    <header className="marketplace-header">
      {/* Top Bar */}
      <div className="marketplace-top-bar">
        <h1 className="marketplace-logo">
          <Link to="/" className="marketplace-logo-link" onClick={handleLogoClick}>MODIFY</Link>
        </h1>
        
        <form onSubmit={handleSearchSubmit} className="marketplace-search">
          <input
            type="text"
            placeholder="Search for anything"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
          <button type="submit" className="search-button">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8"></circle>
              <path d="m21 21-4.35-4.35"></path>
            </svg>
            SEARCH
          </button>
        </form>

        <div className="marketplace-auth">
          <Link 
            to="/wishlist" 
            className="wishlist-button"
            aria-label="Ver favoritos"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l8.72-8.72 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
            {wishlistCount > 0 && <span className="wishlist-badge">{wishlistCount}</span>}
          </Link>

          <button 
            className="cart-button"
            onClick={() => setIsCartOpen(true)}
            aria-label="Ver carrinho"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="9" cy="21" r="1"></circle>
              <circle cx="20" cy="21" r="1"></circle>
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
            </svg>
            {totalItems > 0 && <span className="cart-badge">{totalItems}</span>}
          </button>

          <button 
            className="auth-button"
            onClick={() => navigate(ROUTES.SELLER_SIGNUP)}
          >
            SELL
          </button>
          
          {!user ? (
            <>
              <button 
                className="auth-button"
                onClick={() => navigate(ROUTES.USER_SIGNUP)}
              >
                SIGN UP
              </button>
              <button 
                className="auth-button primary"
                onClick={() => setIsLoginModalOpen(true)}
              >
                LOG IN
              </button>
            </>
          ) : (
            <button 
              className="auth-button profile-button"
              onClick={() => navigate(ROUTES.USER_PROFILE)}
              aria-label="Ir para meu perfil"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                <circle cx="12" cy="7" r="4"></circle>
              </svg>
              PERFIL
            </button>
          )}
        </div>
      </div>

      {/* Navigation Bar */}
      <nav className="marketplace-nav">
        {categories.slice(0, 7).map((category) => (
          <CategoryNavItem
            key={category.id}
            category={category}
            isHovered={hoveredCategoryId === category.id}
            onMouseEnter={() => handleCategoryEnter(category.id)}
            onMouseLeave={handleCategoryLeave}
          />
        ))}
      </nav>

      {/* Login Modal */}
      {isLoginModalOpen && (
        <div 
          className="login-modal-overlay"
          onClick={() => setIsLoginModalOpen(false)}
        >
          <div 
            className="login-modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="login-modal-header">
              <h2>Login</h2>
              <button 
                onClick={() => setIsLoginModalOpen(false)}
                className="modal-close-btn"
              >
                ×
              </button>
            </div>
            <div className="login-modal-body">
              <LoginForm onSuccess={handleLoginSuccess} />
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

interface CategoryNavItemProps {
  category: {
    id: string;
    name: string;
    slug: string;
    gender?: 'FEMININO' | 'MASCULINO' | 'UNISEX';
  };
  isHovered: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}

const CategoryNavItem: React.FC<CategoryNavItemProps> = ({ 
  category, 
  isHovered, 
  onMouseEnter, 
  onMouseLeave 
}) => {
  const { data: subcategories = [] } = useProductSubcategories(isHovered ? category.id : undefined);
  const navItemRef = useRef<HTMLDivElement>(null);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });
  
  const subcategoriesByGender = {
    FEMININO: subcategories.filter((sub: any) => {
      const subGender = sub.gender || category.gender;
      return subGender === 'FEMININO' || subGender === 'UNISEX';
    }),
    MASCULINO: subcategories.filter((sub: any) => {
      const subGender = sub.gender || category.gender;
      return subGender === 'MASCULINO' || subGender === 'UNISEX';
    }),
  };

  const hasSubcategories = subcategories.length > 0;

  const updateDropdownPosition = useCallback(() => {
    if (isHovered && navItemRef.current) {
      const navContainer = navItemRef.current.closest('.marketplace-nav');
      const rect = navContainer?.getBoundingClientRect() 
        || navItemRef.current.closest('.marketplace-header')?.getBoundingClientRect() 
        || navItemRef.current.getBoundingClientRect();
      
      setDropdownPosition({
        top: rect.bottom + window.scrollY,
        left: 50,
      });
    }
  }, [isHovered]);

  useEffect(() => {
    updateDropdownPosition();
    window.addEventListener('resize', updateDropdownPosition);
    window.addEventListener('scroll', updateDropdownPosition);
    return () => {
      window.removeEventListener('resize', updateDropdownPosition);
      window.removeEventListener('scroll', updateDropdownPosition);
    };
  }, [updateDropdownPosition]);

  return (
    <div 
      ref={navItemRef}
      className="nav-item-wrapper"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <Link
        to={`/category/${category.slug}`}
        className="nav-item"
      >
        {category.name.toUpperCase()}
        {hasSubcategories && (
          <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 4.5L6 7.5L9 4.5" />
          </svg>
        )}
      </Link>
      
      {isHovered && hasSubcategories && (
        <div 
          className="nav-dropdown"
          style={{
            '--dropdown-top': `${dropdownPosition.top}px`,
            '--dropdown-left': `${dropdownPosition.left}%`,
          } as React.CSSProperties}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
        >
          <div className="nav-dropdown-content">
            {subcategoriesByGender.FEMININO.length > 0 && (
              <div className="nav-dropdown-section">
                <h4 className="nav-dropdown-title">Feminino</h4>
                <ul className="nav-dropdown-list">
                  {subcategoriesByGender.FEMININO.map((sub: any) => (
                    <li key={sub.id}>
                      <Link to={`/category/${category.slug}/${sub.slug}`} className="nav-dropdown-link">
                        {sub.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            
            {subcategoriesByGender.MASCULINO.length > 0 && (
              <div className="nav-dropdown-section">
                <h4 className="nav-dropdown-title">Masculino</h4>
                <ul className="nav-dropdown-list">
                  {subcategoriesByGender.MASCULINO.map((sub: any) => (
                    <li key={sub.id}>
                      <Link to={`/category/${category.slug}/${sub.slug}`} className="nav-dropdown-link">
                        {sub.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

