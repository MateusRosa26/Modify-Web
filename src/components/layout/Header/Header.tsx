import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useProductCategories, useProductSubcategories } from '@hooks/product/use-product-categories';
import { ROUTES } from '@constants/routes';
import { LoginModal } from '@components/auth/LoginModal';
import { supabase } from '@lib/supabase';
import { redirectSellerOrAdminAfterLogin } from '@utils/auth/redirect-after-login';
import { useCart } from '@contexts/CartContext';
import { useWishlistActiveCount } from '@hooks/user/use-wishlist-active-count';
import { useAuth } from '@hooks/auth';
import { FiShoppingBag, FiMapPin, FiHelpCircle, FiBook, FiUser, FiLogOut, FiBell, FiHeart, FiSearch, FiHome, FiStar, FiMenu } from 'react-icons/fi';
import { RiShirtLine } from 'react-icons/ri';
import modifyLogo from '@assets/Logos/LOGO_MODIFAY_FINAL.png';
import './Header.css';

export const Header: React.FC = () => {
  const navigate = useNavigate();
  const { totalItems, setIsCartOpen } = useCart();
  const wishlistCount = useWishlistActiveCount();
  const { user } = useAuth();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [pendingRedirectAfterLogin, setPendingRedirectAfterLogin] = useState<string | null>(null);
  const [hoveredCategoryId, setHoveredCategoryId] = useState<string | null>(null);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [mobileSheetCategory, setMobileSheetCategory] = useState<{ id: string; name: string; slug: string; gender?: 'FEMININO' | 'MASCULINO' | 'UNISEX' } | null>(null);
  const [isNavAtEnd, setIsNavAtEnd] = useState(true);
  const leaveTimeoutRef = useRef<number | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const profileButtonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const openLoginModal = (redirectTo?: string) => {
    if (redirectTo) setPendingRedirectAfterLogin(redirectTo);
    else setPendingRedirectAfterLogin(null);
    setIsLoginModalOpen(true);
  };

  const closeLoginModal = () => {
    setIsLoginModalOpen(false);
    setPendingRedirectAfterLogin(null);
  };

  const { data: categories = [] } = useProductCategories();

  // Buscar dados do usuário para exibir no dropdown (incluindo user_type)
  const { data: userData } = useQuery({
    queryKey: ['user-profile-header', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from('users')
        .select('first_name, last_name, username, user_type')
        .eq('id', user.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  // Verificar se é vendedor ou admin
  const isSeller = userData?.user_type === 'SELLER';
  const isAdmin = userData?.user_type === 'ADMIN';

  // Formatar nome do usuário
  const userName = userData?.first_name && userData?.last_name
    ? `${userData.first_name} ${userData.last_name}`
    : userData?.username || 'Usuário';

  // Handler de logout
  const handleLogout = async () => {
    try {
      // Verificar se há sessão válida
      const { data: { session } } = await supabase.auth.getSession();
      
      // Se houver sessão, tentar logout no servidor
      if (session) {
        await supabase.auth.signOut({ scope: 'global' }).catch(() => {
          // Ignorar erros 403 (sessão já invalidada)
        });
      }
      
      // Sempre fazer logout local
      await supabase.auth.signOut({ scope: 'local' });
      
      // Limpar dados locais
      const keys = Object.keys(localStorage);
      keys.forEach(key => {
        if (key.includes('supabase') || key.includes('sb-')) {
          localStorage.removeItem(key);
        }
      });
      sessionStorage.clear();
      
      setIsProfileDropdownOpen(false);
      navigate('/');
      setTimeout(() => window.location.reload(), 100);
    } catch (error) {
      console.error('Erro ao fazer logout:', error);
      // Mesmo com erro, limpar e redirecionar
      localStorage.clear();
      sessionStorage.clear();
      setIsProfileDropdownOpen(false);
      navigate('/');
      setTimeout(() => window.location.reload(), 100);
    }
  };

  // Handlers de navegação
  const handleNavigateToOrders = () => {
    navigate(ROUTES.USER_ORDERS);
    setIsProfileDropdownOpen(false);
  };

  const handleNavigateToAddresses = () => {
    navigate(ROUTES.USER_ADDRESSES);
    setIsProfileDropdownOpen(false);
  };

  const handleNavigateToSupport = () => {
    navigate(ROUTES.USER_SUPPORT);
    setIsProfileDropdownOpen(false);
  };

  const handleNavigateToPersonalData = () => {
    navigate(ROUTES.USER_PERSONAL_DATA);
    setIsProfileDropdownOpen(false);
  };

  // Handler para Guia
  const handleNavigateToGuide = () => {
    navigate(ROUTES.USER_GUIDE);
    setIsProfileDropdownOpen(false);
  };

  // Handler de navegação para admin
  const handleNavigateToAdminDashboard = () => {
    navigate(ROUTES.ADMIN_DASHBOARD);
    setIsProfileDropdownOpen(false);
  };

  // Handlers de navegação para vendedor
  const handleNavigateToSellerDashboard = () => {
    navigate(ROUTES.SELLER_DASHBOARD);
    setIsProfileDropdownOpen(false);
  };

  const handleNavigateToSellerOrders = () => {
    navigate(ROUTES.SELLER_ORDERS);
    setIsProfileDropdownOpen(false);
  };

  const handleNavigateToSellerReviews = () => {
    navigate('/seller/reviews');
    setIsProfileDropdownOpen(false);
  };

  const handleNavigateToSellerProducts = () => {
    navigate(ROUTES.SELLER_PRODUCTS);
    setIsProfileDropdownOpen(false);
  };

  const handleNavigateToSellerGuide = () => {
    navigate(ROUTES.SELLER_GUIDE);
    setIsProfileDropdownOpen(false);
  };

  const handleNavigateToSellerSupport = () => {
    navigate(ROUTES.SELLER_SUPPORT);
    setIsProfileDropdownOpen(false);
  };

  const handleLogoClick = (e: React.MouseEvent) => {
    e.preventDefault();
    navigate('/');
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/marketplace?search=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery('');
      setIsSearchExpanded(false);
    }
  };

  // Focar no input quando a busca expandir
  useEffect(() => {
    if (isSearchExpanded) {
      searchInputRef.current?.focus();
    }
  }, [isSearchExpanded]);

  // Travar scroll do body enquanto o drawer mobile estiver aberto
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  // Fechar busca ao clicar fora ou tecla Escape
  useEffect(() => {
    if (!isSearchExpanded) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setIsSearchExpanded(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSearchExpanded(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isSearchExpanded]);

  const handleLoginSuccess = async () => {
    await new Promise(resolve => setTimeout(resolve, 500));
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      closeLoginModal();
      return;
    }
    const redirected = await redirectSellerOrAdminAfterLogin(user.id, navigate);
    closeLoginModal();
    if (redirected) return;
    if (pendingRedirectAfterLogin) navigate(pendingRedirectAfterLogin);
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

  // Detectar se a navegação chegou ao fim (ocultar indicador de gradiente)
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const checkEnd = () => {
      setIsNavAtEnd(nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 4);
    };
    checkEnd();
    nav.addEventListener('scroll', checkEnd);
    window.addEventListener('resize', checkEnd);
    return () => {
      nav.removeEventListener('scroll', checkEnd);
      window.removeEventListener('resize', checkEnd);
    };
  }, []);

  // Fechar dropdown ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        isProfileDropdownOpen &&
        dropdownRef.current &&
        profileButtonRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        !profileButtonRef.current.contains(event.target as Node)
      ) {
        setIsProfileDropdownOpen(false);
      }
    };

    if (isProfileDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isProfileDropdownOpen]);

  return (
    <header className="marketplace-header">
      {/* Top Bar */}
      <div className="marketplace-top-bar">
        <h1 className="marketplace-logo">
          <Link to="/" className="marketplace-logo-link" onClick={handleLogoClick}>
            <img 
              src={modifyLogo} 
              alt="MODIFY" 
              className="logo-image"
              onError={(e) => {
                // Fallback para texto se a imagem não carregar
                const target = e.target as HTMLImageElement;
                target.style.display = 'none';
                const parent = target.parentElement;
                if (parent && !parent.querySelector('.logo-text')) {
                  const fallback = document.createElement('span');
                  fallback.className = 'logo-text';
                  fallback.textContent = 'MODIFY';
                  parent.appendChild(fallback);
                }
              }}
            />
          </Link>
        </h1>

        <div className="marketplace-auth">
          {user && (
            <button 
              className="notification-button"
              aria-label="Notificações"
            >
              <FiBell size={24} />
            </button>
          )}

          {/* Busca: lupa que expande para a esquerda na mesma linha (estilo underline) */}
          <div ref={searchContainerRef} className={`marketplace-search-toggle-wrap ${isSearchExpanded ? 'marketplace-search-toggle-wrap--expanded' : ''}`}>
            {!isSearchExpanded ? (
              <button
                type="button"
                className="search-toggle-button"
                onClick={() => setIsSearchExpanded(true)}
                aria-label="Abrir busca"
              >
                <FiSearch size={24} />
              </button>
            ) : (
              <form className="marketplace-search-inline" onSubmit={handleSearch}>
                <input
                  ref={searchInputRef}
                  type="text"
                  className="search-input-inline"
                  placeholder="O que você está procurando?"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Campo de busca"
                />
                <button
                  type="button"
                  className="search-submit-inline"
                  onClick={() => setIsSearchExpanded(false)}
                  aria-label="Fechar busca"
                >
                  <FiSearch size={20} />
                </button>
              </form>
            )}
          </div>

          {user ? (
            <Link 
              to="/wishlist" 
              className="wishlist-button"
              aria-label="Ver favoritos"
            >
              <FiHeart size={24} />
              {wishlistCount > 0 && <span className="wishlist-badge">{wishlistCount}</span>}
            </Link>
          ) : (
            <button 
              type="button"
              className="wishlist-button"
              aria-label="Ver favoritos"
              onClick={() => openLoginModal('/wishlist')}
            >
              <FiHeart size={24} />
              {wishlistCount > 0 && <span className="wishlist-badge">{wishlistCount}</span>}
            </button>
          )}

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

          {/* Desktop: botões Vender / Cadastrar / Entrar ou Perfil (ocultos no mobile) */}
          <div className="marketplace-auth--desktop">
            {!user ? (
              <>
                <button 
                  className="auth-button primary"
                  onClick={() => navigate(ROUTES.SELLER_SIGNUP)}
                >
                  Vender
                </button>
                <button 
                  className="auth-button primary"
                  onClick={() => navigate(ROUTES.USER_SIGNUP)}
                >
                  Cadastrar
                </button>
                <button 
                  className="auth-button primary"
                  onClick={() => openLoginModal()}
                >
                  Entrar
                </button>
              </>
            ) : (
              <div style={{ position: 'relative' }}>
                <button 
                  ref={profileButtonRef}
                  className="auth-button profile-button"
                  onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                  aria-label="Abrir menu do perfil"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                    <circle cx="12" cy="7" r="4"></circle>
                  </svg>
                  PERFIL
                </button>

                {/* Profile Dropdown */}
                {user && isProfileDropdownOpen && (
                  <div className="profile-dropdown" ref={dropdownRef}>
                    <div className="dropdown-header">
                      <h3>Olá, {userName}</h3>
                    </div>
                    <div className="dropdown-menu">
                      {isAdmin ? (
                        <>
                          <button className="dropdown-item" onClick={handleNavigateToAdminDashboard}>
                            <FiHome size={18} />
                            <span>Painel admin</span>
                          </button>
                        </>
                      ) : isSeller ? (
                        <>
                          <button className="dropdown-item" onClick={handleNavigateToSellerDashboard}>
                            <FiHome size={18} />
                            <span>Dashboard</span>
                          </button>
                          <button className="dropdown-item" onClick={handleNavigateToSellerOrders}>
                            <FiShoppingBag size={18} />
                            <span>Pedidos</span>
                          </button>
                          <button className="dropdown-item" onClick={handleNavigateToSellerReviews}>
                            <FiStar size={18} />
                            <span>Avaliações</span>
                          </button>
                          <button className="dropdown-item" onClick={handleNavigateToSellerProducts}>
                            <RiShirtLine size={18} />
                            <span>Produtos</span>
                          </button>
                          <button className="dropdown-item" onClick={handleNavigateToSellerGuide}>
                            <FiBook size={18} />
                            <span>Guia</span>
                          </button>
                          <button className="dropdown-item" onClick={handleNavigateToSellerSupport}>
                            <FiHelpCircle size={18} />
                            <span>Suporte</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button className="dropdown-item" onClick={handleNavigateToPersonalData}>
                            <FiUser size={18} />
                            <span>Meus dados</span>
                          </button>
                          <button className="dropdown-item" onClick={handleNavigateToOrders}>
                            <FiShoppingBag size={18} />
                            <span>Pedidos</span>
                          </button>
                          <button className="dropdown-item" onClick={handleNavigateToAddresses}>
                            <FiMapPin size={18} />
                            <span>Endereços</span>
                          </button>
                          <button className="dropdown-item" onClick={handleNavigateToGuide}>
                            <FiBook size={18} />
                            <span>Guia</span>
                          </button>
                          <button className="dropdown-item" onClick={handleNavigateToSupport}>
                            <FiHelpCircle size={18} />
                            <span>Ajuda</span>
                          </button>
                        </>
                      )}
                      <button className="dropdown-item dropdown-item-logout" onClick={handleLogout}>
                        <FiLogOut size={18} />
                        <span>Sair</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Mobile: menu hambúrguer (visível só em telas pequenas) */}
          <button
            type="button"
            className="header-hamburger"
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="Abrir menu"
          >
            <FiMenu size={24} />
          </button>
        </div>
      </div>

      {/* Drawer mobile (overlay + painel) — renderizado via portal fora do header
          para evitar o stacking context do <header z-index:10000> */}
      {isMobileMenuOpen && createPortal(
        <>
          <div
            className="header-drawer-overlay"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="header-drawer" role="dialog" aria-label="Menu">
            <div className="header-drawer-header">
              <span className="header-drawer-title">Menu</span>
              <button
                type="button"
                className="header-drawer-close"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Fechar menu"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            </div>
            <div className="header-drawer-body">
              {!user ? (
                <>
                  <button
                    className="header-drawer-item primary"
                    onClick={() => { setIsMobileMenuOpen(false); navigate(ROUTES.SELLER_SIGNUP); }}
                  >
                    Vender
                  </button>
                  <button
                    className="header-drawer-item primary"
                    onClick={() => { setIsMobileMenuOpen(false); navigate(ROUTES.USER_SIGNUP); }}
                  >
                    Cadastrar
                  </button>
                  <button
                    className="header-drawer-item primary"
                    onClick={() => { setIsMobileMenuOpen(false); openLoginModal(); }}
                  >
                    Entrar
                  </button>
                </>
              ) : (
                <>
                  <div className="header-drawer-user">Olá, {userName}</div>
                  {isAdmin && (
                    <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToAdminDashboard(); }}>
                      <FiHome size={20} /> Painel admin
                    </button>
                  )}
                  {isSeller && (
                    <>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSellerDashboard(); }}>
                        <FiHome size={20} /> Dashboard
                      </button>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSellerOrders(); }}>
                        <FiShoppingBag size={20} /> Pedidos
                      </button>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSellerProducts(); }}>
                        <RiShirtLine size={20} /> Produtos
                      </button>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSellerGuide(); }}>
                        <FiBook size={20} /> Guia
                      </button>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSellerSupport(); }}>
                        <FiHelpCircle size={20} /> Suporte
                      </button>
                    </>
                  )}
                  {!isAdmin && !isSeller && (
                    <>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToPersonalData(); }}>
                        <FiUser size={20} /> Meus dados
                      </button>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToOrders(); }}>
                        <FiShoppingBag size={20} /> Pedidos
                      </button>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToGuide(); }}>
                        <FiBook size={20} /> Guia
                      </button>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSupport(); }}>
                        <FiHelpCircle size={20} /> Ajuda
                      </button>
                    </>
                  )}
                  <button className="header-drawer-item logout" onClick={() => { setIsMobileMenuOpen(false); handleLogout(); }}>
                    <FiLogOut size={20} /> Sair
                  </button>
                </>
              )}
            </div>
          </div>
        </>,
        document.body
      )}

      {/* Navigation Bar */}
      <div className={`marketplace-nav-wrapper${isNavAtEnd ? ' nav-at-end' : ''}`}>
        <nav className="marketplace-nav" ref={navRef}>
          {categories.slice(0, 7).map((category) => (
            <CategoryNavItem
              key={category.id}
              category={category}
              isHovered={hoveredCategoryId === category.id}
              onMouseEnter={() => handleCategoryEnter(category.id)}
              onMouseLeave={handleCategoryLeave}
              onMobileOpen={setMobileSheetCategory}
            />
          ))}
        </nav>
      </div>

      {mobileSheetCategory && (
        <MobileCategorySheet
          category={mobileSheetCategory}
          onClose={() => setMobileSheetCategory(null)}
        />
      )}

      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={closeLoginModal}
        onSuccess={handleLoginSuccess}
      />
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
  onMobileOpen: (category: { id: string; name: string; slug: string; gender?: 'FEMININO' | 'MASCULINO' | 'UNISEX' }) => void;
}

const CategoryNavItem: React.FC<CategoryNavItemProps> = ({
  category,
  isHovered,
  onMouseEnter,
  onMouseLeave,
  onMobileOpen,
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
        onClick={(e) => {
          if (window.matchMedia('(pointer: coarse)').matches) {
            e.preventDefault();
            onMobileOpen(category);
          }
        }}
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

interface MobileCategorySheetProps {
  category: {
    id: string;
    name: string;
    slug: string;
    gender?: 'FEMININO' | 'MASCULINO' | 'UNISEX';
  };
  onClose: () => void;
}

const MobileCategorySheet: React.FC<MobileCategorySheetProps> = ({ category, onClose }) => {
  const { data: subcategories = [] } = useProductSubcategories(category.id);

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

  return (
    <>
      <div
        className="mobile-cat-overlay"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="mobile-cat-sheet"
        role="dialog"
        aria-label={`Subcategorias de ${category.name}`}
      >
        <div className="mobile-cat-sheet-handle" />
        <div className="mobile-cat-sheet-header">
          <span className="mobile-cat-sheet-title">{category.name}</span>
          <button
            type="button"
            className="mobile-cat-sheet-close"
            onClick={onClose}
            aria-label="Fechar"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="mobile-cat-sheet-body">
          <Link
            to={`/category/${category.slug}`}
            className="mobile-cat-sheet-all"
            onClick={onClose}
          >
            Ver todos em {category.name}
          </Link>
          {subcategoriesByGender.FEMININO.length > 0 && (
            <div className="mobile-cat-sheet-section">
              <h4 className="mobile-cat-sheet-section-title">Feminino</h4>
              <ul className="mobile-cat-sheet-list">
                {subcategoriesByGender.FEMININO.map((sub: any) => (
                  <li key={sub.id}>
                    <Link
                      to={`/category/${category.slug}/${sub.slug}`}
                      className="mobile-cat-sheet-link"
                      onClick={onClose}
                    >
                      {sub.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {subcategoriesByGender.MASCULINO.length > 0 && (
            <div className="mobile-cat-sheet-section">
              <h4 className="mobile-cat-sheet-section-title">Masculino</h4>
              <ul className="mobile-cat-sheet-list">
                {subcategoriesByGender.MASCULINO.map((sub: any) => (
                  <li key={sub.id}>
                    <Link
                      to={`/category/${category.slug}/${sub.slug}`}
                      className="mobile-cat-sheet-link"
                      onClick={onClose}
                    >
                      {sub.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
