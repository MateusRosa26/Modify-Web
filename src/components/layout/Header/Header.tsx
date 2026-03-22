import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useProductSubcategories } from '@hooks/product/use-product-categories';
import { ROUTES } from '@constants/routes';
import { LoginModal } from '@components/auth/LoginModal';
import { MarketplaceNavigation } from '@components/marketplace/MarketplaceNavigation';
import { supabase } from '@lib/supabase';
import { redirectSellerOrAdminAfterLogin } from '@utils/auth/redirect-after-login';
import { useCart } from '@contexts/CartContext';
import { useWishlistActiveCount } from '@hooks/user/use-wishlist-active-count';
import { useAuth } from '@hooks/auth';
import {
  FiShoppingBag, FiMapPin, FiHelpCircle, FiBook,
  FiUser, FiLogOut, FiBell, FiHeart, FiSearch,
  FiHome, FiStar, FiMenu, FiTruck, FiTag, FiZap, FiChevronDown
} from 'react-icons/fi';
import { RiShirtLine } from 'react-icons/ri';
import { BsGenderFemale, BsGenderMale } from 'react-icons/bs';
import modifyLogo from '@assets/Logos/LOGO_MODIFAY_FINAL.png';
import './Header.css';

interface Subcategory {
  id: string;
  name: string;
  slug: string;
  gender?: 'FEMININO' | 'MASCULINO' | 'UNISEX';
}

export const Header: React.FC = () => {
  const navigate = useNavigate();
  const { totalItems, setIsCartOpen } = useCart();
  const wishlistCount = useWishlistActiveCount();
  const { user } = useAuth();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [pendingRedirectAfterLogin, setPendingRedirectAfterLogin] = useState<string | null>(null);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isStuck, setIsStuck] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 768px)').matches);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [mobileSheetCategory, setMobileSheetCategory] = useState<{ id: string; name: string; slug: string; gender?: 'FEMININO' | 'MASCULINO' | 'UNISEX' } | null>(null);
  const profileButtonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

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
        .select('first_name, last_name, username, user_type, brand_name')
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

  const chipName = isSeller
    ? (userData?.brand_name || userData?.first_name || 'Loja')
    : (userData?.first_name || 'Você');

  const chipInitial = (userData?.first_name?.[0] || '?').toUpperCase();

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
    }
  };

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

  // IntersectionObserver: adiciona sombra quando sticky wrapper está colado no topo
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsStuck(!entry.isIntersecting);
      },
      { threshold: 0, rootMargin: '0px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return (
    <header className="marketplace-header" role="banner">

      {/* ── NÍVEL 1: Promo bar — NÃO sticky ── */}
      <div className="header-promo-bar">
        <div className="promo-items">
          <div className="promo-item">
            <FiTruck size={13} />
            Frete grátis acima de R$400
          </div>
          <div className="promo-sep" aria-hidden="true" />
          <div className="promo-item">
            <FiTag size={13} />
            Cupom BEMVINDO10 — 10% na 1ª compra
          </div>
        </div>
      </div>

      {/* Sentinela de 1px — quando sai da viewport, o sticky wrapper ganha sombra */}
      <div ref={sentinelRef} style={{ height: 1, pointerEvents: 'none' }} aria-hidden="true" />

      {/* ── NÍVEIS 2+3: Sticky wrapper ── */}
      <div
        className={`header-sticky-wrapper${isStuck ? ' is-stuck' : ''}`}
      >

        {/* ── NÍVEL 2: Linha principal ── */}
        <div className="header-main-row">

          {/* Esquerda — logo */}
          <div className="header-main-left">
            <div className="marketplace-logo">
              <Link to="/" className="marketplace-logo-link" onClick={handleLogoClick}>
                <img
                  src={modifyLogo}
                  alt="MODIFY"
                  className="logo-image"
                  onError={(e) => {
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
            </div>
          </div>

          {/* Centro — barra de busca */}
          <form className="header-search-pill" onSubmit={handleSearch} role="search">
            <input
              type="text"
              className="header-search-input"
              placeholder={isMobile ? 'Buscar' : 'Buscar por peça, marca ou estilo...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Campo de busca"
            />
            <button
              type="submit"
              className="header-search-icon-btn"
              aria-label="Buscar"
            >
              <FiSearch size={20} />
            </button>
          </form>

          {/* Direita — CTAs + hamburguer */}
          <div className="header-main-right">
            {/* CTAs — desktop */}
            <div className="header-cta-group">
            {!user ? (
              /* ── A) Visitante deslogado ── */
              <>
                {/* Botão Vender */}
                <button
                  type="button"
                  className="header-btn-sell"
                  onClick={() => navigate(ROUTES.SELLER_SIGNUP)}
                >
                  Vender
                </button>

                {/* Divider */}
                <div className="header-cta-divider" aria-hidden="true" />

                {/* Favoritos */}
                <button
                  type="button"
                  className="header-cta-btn header-cta-btn--desktop-only"
                  onClick={() => openLoginModal('/wishlist')}
                  aria-label="Favoritos"
                >
                  <FiHeart size={20} />
                  <span className="cta-label">Favoritos</span>
                </button>

                {/* Carrinho */}
                <button
                  type="button"
                  className="header-cta-btn header-cta-btn--desktop-only"
                  onClick={() => setIsCartOpen(true)}
                  aria-label="Carrinho"
                >
                  <FiShoppingBag size={20} />
                  <span className="cta-label">Carrinho</span>
                  {totalItems > 0 && (
                    <span className="header-cta-badge header-cta-badge--peach">
                      {totalItems > 99 ? '99+' : totalItems}
                    </span>
                  )}
                </button>

                {/* Entrar */}
                <button
                  type="button"
                  className="header-cta-btn header-cta-btn--desktop-only"
                  onClick={() => openLoginModal()}
                  aria-label="Entrar"
                >
                  <FiUser size={20} />
                  <span className="cta-label">Entrar</span>
                </button>
              </>
            ) : (
              /* ── B) Comprador logado  C) Vendedor logado (mesmo layout, avatar diferente) ── */
              <>
                {/* Avisos */}
                <button
                  type="button"
                  className="header-cta-btn header-cta-btn--desktop-only"
                  aria-label="Avisos"
                >
                  <FiBell size={20} />
                  <span className="cta-label">Avisos</span>
                </button>

                {/* Favoritos — ícone preenchido quando há itens */}
                <Link
                  to="/wishlist"
                  className={`header-cta-btn header-cta-btn--desktop-only${wishlistCount > 0 ? ' header-cta-btn--heart-active' : ''}`}
                  aria-label="Favoritos"
                >
                  {wishlistCount > 0 ? (
                    <FiHeart size={20} fill="#e6a57e" stroke="#e6a57e" />
                  ) : (
                    <FiHeart size={20} />
                  )}
                  <span className="cta-label">Favoritos</span>
                  {wishlistCount > 0 && (
                    <span className="header-cta-badge header-cta-badge--peach">
                      {wishlistCount > 99 ? '99+' : wishlistCount}
                    </span>
                  )}
                </Link>

                {/* Carrinho */}
                <button
                  type="button"
                  className="header-cta-btn header-cta-btn--desktop-only"
                  onClick={() => setIsCartOpen(true)}
                  aria-label="Carrinho"
                >
                  <FiShoppingBag size={20} />
                  <span className="cta-label">Carrinho</span>
                  {totalItems > 0 && (
                    <span className="header-cta-badge header-cta-badge--peach">
                      {totalItems > 99 ? '99+' : totalItems}
                    </span>
                  )}
                </button>

                {/* Divider */}
                <div className="header-cta-divider" aria-hidden="true" />

                {/* Chip de perfil */}
                <div style={{ position: 'relative' }}>
                  <button
                    ref={profileButtonRef}
                    type="button"
                    className="header-profile-chip"
                    onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                    aria-label="Abrir menu do perfil"
                    aria-expanded={isProfileDropdownOpen}
                    aria-haspopup="menu"
                  >
                    {/* Avatar: peach para comprador, escuro com FiHome para vendedor */}
                    <div className={`header-profile-avatar${isSeller ? ' header-profile-avatar--seller' : ''}`}>
                      {isSeller ? (
                        <FiHome size={14} color="#ffffff" />
                      ) : (
                        chipInitial
                      )}
                    </div>
                    <span className="header-profile-name">{chipName}</span>
                    <FiChevronDown
                      size={13}
                      className={`header-profile-chevron${isProfileDropdownOpen ? ' open' : ''}`}
                    />
                  </button>

                  {/* Profile Dropdown — mantido sem alterações visuais */}
                  {isProfileDropdownOpen && (
                    <div className="profile-dropdown" ref={dropdownRef}>
                      <div className="dropdown-header">
                        <h3>Olá, {chipName}</h3>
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
              </>
            )}
            </div>

            {/* Hamburguer — visível apenas em ≤1024px */}
            <button
              type="button"
              className="header-hamburger"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Abrir menu"
            >
              <FiMenu size={24} />
            </button>
          </div>{/* fim header-main-right */}
        </div>

        {/* ── NÍVEL 3: Navbar de categorias ── */}
        <MarketplaceNavigation />

      </div>

      {/* ── Drawer mobile (portal fora do header para evitar stacking context) ── */}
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
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6L6 18M6 6l12 12"/>
                </svg>
              </button>
            </div>
            <div className="header-drawer-body">
              {!user ? (
                <>
                  {/* CTAs compactos */}
                  <div className="header-drawer-cta-row">
                    <button
                      className="header-drawer-cta header-drawer-cta--enter"
                      onClick={() => { setIsMobileMenuOpen(false); openLoginModal(); }}
                    >
                      Entrar
                    </button>
                    <button
                      className="header-drawer-cta header-drawer-cta--sell"
                      onClick={() => { setIsMobileMenuOpen(false); navigate(ROUTES.SELLER_SIGNUP); }}
                    >
                      Vender
                    </button>
                  </div>

                  {/* Navegação */}
                  <p className="header-drawer-section-label">Explorar</p>
                  <button className="header-drawer-nav-item" onClick={() => { setIsMobileMenuOpen(false); navigate(`${ROUTES.EXPLORE_PRODUCTS}?gender=MASCULINO`); }}>
                    <BsGenderMale size={15} /><span>Masculino</span><FiChevronDown size={14} className="header-drawer-nav-chevron" />
                  </button>
                  <button className="header-drawer-nav-item" onClick={() => { setIsMobileMenuOpen(false); navigate(`${ROUTES.EXPLORE_PRODUCTS}?gender=FEMININO`); }}>
                    <BsGenderFemale size={15} /><span>Feminino</span><FiChevronDown size={14} className="header-drawer-nav-chevron" />
                  </button>
                  <button className="header-drawer-nav-item" onClick={() => { setIsMobileMenuOpen(false); navigate(`${ROUTES.EXPLORE_PRODUCTS}?sort=trending`); }}>
                    <FiStar size={15} /><span>Recomendados</span><FiChevronDown size={14} className="header-drawer-nav-chevron" />
                  </button>
                  <button className="header-drawer-nav-item" onClick={() => { setIsMobileMenuOpen(false); navigate(`${ROUTES.EXPLORE_PRODUCTS}?sort=discount_desc`); }}>
                    <FiZap size={15} /><span>Promoções</span><FiChevronDown size={14} className="header-drawer-nav-chevron" />
                  </button>
                  <button className="header-drawer-nav-item" onClick={() => { setIsMobileMenuOpen(false); navigate(ROUTES.EXPLORE_STORES); }}>
                    <FiUser size={15} /><span>Lojas</span><FiChevronDown size={14} className="header-drawer-nav-chevron" />
                  </button>
                </>
              ) : (
                <>
                  <div className="header-drawer-user">Olá, {chipName}</div>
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

      {/* MobileCategorySheet — sem alterações */}
      {mobileSheetCategory && (
        <MobileCategorySheet
          category={mobileSheetCategory}
          onClose={() => setMobileSheetCategory(null)}
        />
      )}

      {/* LoginModal — sem alterações */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={closeLoginModal}
        onSuccess={handleLoginSuccess}
      />

    </header>
  );
};

interface Category {
  id: string;
  name: string;
  slug: string;
  gender?: 'FEMININO' | 'MASCULINO' | 'UNISEX';
}

interface MobileCategorySheetProps {
  category: Category;
  onClose: () => void;
}

const MobileCategorySheet: React.FC<MobileCategorySheetProps> = ({ category, onClose }) => {
  const { data: subcategories = [] } = useProductSubcategories(category.id);

  const subcategoriesByGender = {
    FEMININO: (subcategories as Subcategory[]).filter((sub: Subcategory) => {
      const subGender = sub.gender || category.gender;
      return subGender === 'FEMININO' || subGender === 'UNISEX';
    }),
    MASCULINO: (subcategories as Subcategory[]).filter((sub: Subcategory) => {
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
                {subcategoriesByGender.FEMININO.map((sub: Subcategory) => (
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
                {subcategoriesByGender.MASCULINO.map((sub: Subcategory) => (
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
