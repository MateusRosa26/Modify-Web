import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useProductSubcategories } from '@hooks/product/use-product-categories';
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
import s from './Header.module.css';

interface HeaderProps {
  centerSlot?: React.ReactNode;
}

export const Header: React.FC<HeaderProps> = ({ centerSlot }) => {
  const navigate = useNavigate();
  const { totalItems, setIsCartOpen } = useCart();
  const wishlistCount = useWishlistActiveCount();
  const { user } = useAuth();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [pendingRedirectAfterLogin, setPendingRedirectAfterLogin] = useState<string | null>(null);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [mobileSheetCategory, setMobileSheetCategory] = useState<{ id: string; name: string; slug: string; gender?: 'FEMININO' | 'MASCULINO' | 'UNISEX' } | null>(null);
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
    <header className={s['marketplace-header']}>
      {/* Logo */}
      <h1 className={s['marketplace-logo']}>
        <Link to="/" className={s['marketplace-logo-link']} onClick={handleLogoClick}>
          <img
            src={modifyLogo}
            alt="MODIFY"
            className={s['logo-image']}
            onError={(e) => {
              // Fallback para texto se a imagem não carregar
              const target = e.target as HTMLImageElement;
              target.style.display = 'none';
              const parent = target.parentElement;
              if (parent && !parent.querySelector(`.${s['logo-text']}`)) {
                const fallback = document.createElement('span');
                fallback.className = s['logo-text'];
                fallback.textContent = 'MODIFY';
                parent.appendChild(fallback);
              }
            }}
          />
        </Link>
      </h1>

      {/* Navigation - center slot */}
      {centerSlot && (
        <div className={s['marketplace-header-center']}>
          {centerSlot}
        </div>
      )}

      <div className={s['marketplace-auth']}>
          {user && (
            <button
              className={s['notification-button']}
              aria-label="Notificações"
            >
              <FiBell size={24} />
            </button>
          )}

          {/* Busca: lupa que expande para a esquerda na mesma linha (estilo underline) */}
          <div ref={searchContainerRef} className={`${s['marketplace-search-toggle-wrap']} ${isSearchExpanded ? s['marketplace-search-toggle-wrap--expanded'] : ''}`}>
            {!isSearchExpanded ? (
              <button
                type="button"
                className={s['search-toggle-button']}
                onClick={() => setIsSearchExpanded(true)}
                aria-label="Abrir busca"
              >
                <FiSearch size={24} />
              </button>
            ) : (
              <form className={s['marketplace-search-inline']} onSubmit={handleSearch}>
                <input
                  ref={searchInputRef}
                  type="text"
                  className={s['search-input-inline']}
                  placeholder="O que você está procurando?"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Campo de busca"
                />
                <button
                  type="button"
                  className={s['search-submit-inline']}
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
              className={s['wishlist-button']}
              aria-label="Ver favoritos"
            >
              <FiHeart size={24} />
              {wishlistCount > 0 && <span className={s['wishlist-badge']}>{wishlistCount}</span>}
            </Link>
          ) : (
            <button
              type="button"
              className={s['wishlist-button']}
              aria-label="Ver favoritos"
              onClick={() => openLoginModal('/wishlist')}
            >
              <FiHeart size={24} />
              {wishlistCount > 0 && <span className={s['wishlist-badge']}>{wishlistCount}</span>}
            </button>
          )}

          <button
            className={s['cart-button']}
            onClick={() => setIsCartOpen(true)}
            aria-label="Ver carrinho"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="9" cy="21" r="1"></circle>
              <circle cx="20" cy="21" r="1"></circle>
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
            </svg>
            {totalItems > 0 && <span className={s['cart-badge']}>{totalItems}</span>}
          </button>

          {/* Desktop: botões Vender / Cadastrar / Entrar ou Perfil (ocultos no mobile) */}
          <div className={s['marketplace-auth--desktop']}>
            {!user ? (
              <>
                <button
                  className={`${s['auth-button']} ${s.primary}`}
                  onClick={() => navigate(ROUTES.SELLER_SIGNUP)}
                >
                  Vender
                </button>
                <button
                  className={`${s['auth-button']} ${s.outline}`}
                  onClick={() => openLoginModal()}
                >
                  Entrar
                </button>
              </>
            ) : (
              <div style={{ position: 'relative' }}>
                <button
                  ref={profileButtonRef}
                  className={`${s['auth-button']} ${s['profile-button']}`}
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
                  <div className={s['profile-dropdown']} ref={dropdownRef}>
                    <div className={s['dropdown-header']}>
                      <h3>Olá, {userName}</h3>
                    </div>
                    <div className={s['dropdown-menu']}>
                      {isAdmin ? (
                        <>
                          <button className={s['dropdown-item']} onClick={handleNavigateToAdminDashboard}>
                            <FiHome size={18} />
                            <span>Painel admin</span>
                          </button>
                        </>
                      ) : isSeller ? (
                        <>
                          <button className={s['dropdown-item']} onClick={handleNavigateToSellerDashboard}>
                            <FiHome size={18} />
                            <span>Dashboard</span>
                          </button>
                          <button className={s['dropdown-item']} onClick={handleNavigateToSellerOrders}>
                            <FiShoppingBag size={18} />
                            <span>Pedidos</span>
                          </button>
                          <button className={s['dropdown-item']} onClick={handleNavigateToSellerReviews}>
                            <FiStar size={18} />
                            <span>Avaliações</span>
                          </button>
                          <button className={s['dropdown-item']} onClick={handleNavigateToSellerProducts}>
                            <RiShirtLine size={18} />
                            <span>Produtos</span>
                          </button>
                          <button className={s['dropdown-item']} onClick={handleNavigateToSellerGuide}>
                            <FiBook size={18} />
                            <span>Guia</span>
                          </button>
                          <button className={s['dropdown-item']} onClick={handleNavigateToSellerSupport}>
                            <FiHelpCircle size={18} />
                            <span>Suporte</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button className={s['dropdown-item']} onClick={handleNavigateToPersonalData}>
                            <FiUser size={18} />
                            <span>Meus dados</span>
                          </button>
                          <button className={s['dropdown-item']} onClick={handleNavigateToOrders}>
                            <FiShoppingBag size={18} />
                            <span>Pedidos</span>
                          </button>
                          <button className={s['dropdown-item']} onClick={handleNavigateToAddresses}>
                            <FiMapPin size={18} />
                            <span>Endereços</span>
                          </button>
                          <button className={s['dropdown-item']} onClick={handleNavigateToGuide}>
                            <FiBook size={18} />
                            <span>Guia</span>
                          </button>
                          <button className={s['dropdown-item']} onClick={handleNavigateToSupport}>
                            <FiHelpCircle size={18} />
                            <span>Ajuda</span>
                          </button>
                        </>
                      )}
                      <button className={`${s['dropdown-item']} ${s['dropdown-item-logout']}`} onClick={handleLogout}>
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
            className={s['header-hamburger']}
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="Abrir menu"
          >
            <FiMenu size={24} />
          </button>
        </div>

      {/* Drawer mobile (overlay + painel) — renderizado via portal fora do header
          para evitar o stacking context do <header z-index:10000> */}
      {isMobileMenuOpen && createPortal(
        <>
          <div
            className={s['header-drawer-overlay']}
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className={s['header-drawer']} role="dialog" aria-label="Menu">
            <div className={s['header-drawer-header']}>
              <span className={s['header-drawer-title']}>Menu</span>
              <button
                type="button"
                className={s['header-drawer-close']}
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Fechar menu"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            </div>
            <div className={s['header-drawer-body']}>
              {!user ? (
                <>
                  <button
                    className={`${s['header-drawer-item']} ${s.primary}`}
                    onClick={() => { setIsMobileMenuOpen(false); navigate(ROUTES.SELLER_SIGNUP); }}
                  >
                    Vender
                  </button>
                  <button
                    className={`${s['header-drawer-item']} ${s.primary}`}
                    onClick={() => { setIsMobileMenuOpen(false); openLoginModal(); }}
                  >
                    Entrar
                  </button>
                </>
              ) : (
                <>
                  <div className={s['header-drawer-user']}>Olá, {userName}</div>
                  {isAdmin && (
                    <button className={s['header-drawer-item']} onClick={() => { setIsMobileMenuOpen(false); handleNavigateToAdminDashboard(); }}>
                      <FiHome size={20} /> Painel admin
                    </button>
                  )}
                  {isSeller && (
                    <>
                      <button className={s['header-drawer-item']} onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSellerDashboard(); }}>
                        <FiHome size={20} /> Dashboard
                      </button>
                      <button className={s['header-drawer-item']} onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSellerOrders(); }}>
                        <FiShoppingBag size={20} /> Pedidos
                      </button>
                      <button className={s['header-drawer-item']} onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSellerProducts(); }}>
                        <RiShirtLine size={20} /> Produtos
                      </button>
                      <button className={s['header-drawer-item']} onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSellerGuide(); }}>
                        <FiBook size={20} /> Guia
                      </button>
                      <button className={s['header-drawer-item']} onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSellerSupport(); }}>
                        <FiHelpCircle size={20} /> Suporte
                      </button>
                    </>
                  )}
                  {!isAdmin && !isSeller && (
                    <>
                      <button className={s['header-drawer-item']} onClick={() => { setIsMobileMenuOpen(false); handleNavigateToPersonalData(); }}>
                        <FiUser size={20} /> Meus dados
                      </button>
                      <button className={s['header-drawer-item']} onClick={() => { setIsMobileMenuOpen(false); handleNavigateToOrders(); }}>
                        <FiShoppingBag size={20} /> Pedidos
                      </button>
                      <button className={s['header-drawer-item']} onClick={() => { setIsMobileMenuOpen(false); handleNavigateToGuide(); }}>
                        <FiBook size={20} /> Guia
                      </button>
                      <button className={s['header-drawer-item']} onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSupport(); }}>
                        <FiHelpCircle size={20} /> Ajuda
                      </button>
                    </>
                  )}
                  <button className={`${s['header-drawer-item']} ${s.logout}`} onClick={() => { setIsMobileMenuOpen(false); handleLogout(); }}>
                    <FiLogOut size={20} /> Sair
                  </button>
                </>
              )}
            </div>
          </div>
        </>,
        document.body
      )}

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
        className={s['mobile-cat-overlay']}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={s['mobile-cat-sheet']}
        role="dialog"
        aria-label={`Subcategorias de ${category.name}`}
      >
        <div className={s['mobile-cat-sheet-handle']} />
        <div className={s['mobile-cat-sheet-header']}>
          <span className={s['mobile-cat-sheet-title']}>{category.name}</span>
          <button
            type="button"
            className={s['mobile-cat-sheet-close']}
            onClick={onClose}
            aria-label="Fechar"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className={s['mobile-cat-sheet-body']}>
          <Link
            to={`/category/${category.slug}`}
            className={s['mobile-cat-sheet-all']}
            onClick={onClose}
          >
            Ver todos em {category.name}
          </Link>
          {subcategoriesByGender.FEMININO.length > 0 && (
            <div className={s['mobile-cat-sheet-section']}>
              <h4 className={s['mobile-cat-sheet-section-title']}>Feminino</h4>
              <ul className={s['mobile-cat-sheet-list']}>
                {subcategoriesByGender.FEMININO.map((sub: any) => (
                  <li key={sub.id}>
                    <Link
                      to={`/category/${category.slug}/${sub.slug}`}
                      className={s['mobile-cat-sheet-link']}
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
            <div className={s['mobile-cat-sheet-section']}>
              <h4 className={s['mobile-cat-sheet-section-title']}>Masculino</h4>
              <ul className={s['mobile-cat-sheet-list']}>
                {subcategoriesByGender.MASCULINO.map((sub: any) => (
                  <li key={sub.id}>
                    <Link
                      to={`/category/${category.slug}/${sub.slug}`}
                      className={s['mobile-cat-sheet-link']}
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
