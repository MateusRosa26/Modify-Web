import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ROUTES } from '@constants/routes';
import { LoginModal } from '@components/auth/LoginModal';
import { MarketplaceNavigation } from '@components/marketplace/MarketplaceNavigation';
import { SearchAutocomplete } from '@components/search/SearchAutocomplete';
import { supabase } from '@lib/supabase';
import { redirectSellerOrAdminAfterLogin } from '@utils/auth/redirect-after-login';
import { useCart } from '@contexts/CartContext';
import { useWishlistActiveCount } from '@hooks/user/use-wishlist-active-count';
import { useAuth } from '@hooks/auth';
import { useAffiliateProfile } from '@hooks/referral/use-affiliate-profile';
import {
  FiShoppingBag, FiMapPin, FiHelpCircle, FiBook,
  FiUser, FiLogOut, FiBell, FiHeart,
  FiHome, FiStar, FiMenu, FiTruck, FiTag, FiZap, FiChevronDown, FiBarChart2, FiShield, FiAlertCircle, FiCheckCircle
} from 'react-icons/fi';
import { RiShirtLine } from 'react-icons/ri';
import { BsGenderFemale, BsGenderMale } from 'react-icons/bs';
import modifyLogo from '@assets/Logos/LOGO_MODIFAY_FINAL.png';
import s from './Header.module.css';

export const Header: React.FC = () => {
  const navigate = useNavigate();
  const { totalItems, setIsCartOpen } = useCart();
  const wishlistCount = useWishlistActiveCount();
  const { user } = useAuth();
  const { isApproved: isAffiliateApproved, isPending: isAffiliatePending } = useAffiliateProfile();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [pendingRedirectAfterLogin, setPendingRedirectAfterLogin] = useState<string | null>(null);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isStuck, setIsStuck] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);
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
        .select('first_name, last_name, user_type, is_email_verified, mp_connected')
        .eq('id', user.id)
        .single();
      if (error) throw error;

      // brand_name e profile_image ficam em seller_profiles, não em users
      let brand_name: string | null = null;
      let profile_image: string | null = null;
      if (data?.user_type === 'SELLER') {
        const { data: sp } = await supabase
          .from('seller_profiles')
          .select('brand_name, profile_image')
          .eq('user_id', user.id)
          .single();
        brand_name = sp?.brand_name ?? null;
        profile_image = sp?.profile_image ?? null;
      }

      return { ...data, brand_name, profile_image };
    },
    enabled: !!user?.id,
  });

  // Verificar se é vendedor ou admin
  const isSeller = userData?.user_type === 'SELLER';
  const isAdmin = userData?.user_type === 'ADMIN';

  // Seller com cadastro incompleto (email não verificado OU MP não conectado)
  const sellerNeedsEmailVerification = isSeller && userData?.is_email_verified === false;
  const sellerNeedsMPConnection = isSeller && userData?.is_email_verified === true && userData?.mp_connected === false;
  const sellerSignupIncomplete = sellerNeedsEmailVerification || sellerNeedsMPConnection;

  // URL para retomar o cadastro
  const sellerResumeUrl = sellerNeedsEmailVerification
    ? '/vender/verificar-email'
    : sellerNeedsMPConnection
      ? '/vender?step=3'
      : '/vendedor';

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
      // Cart cleanup (server-authoritative — local cache must go)
      localStorage.removeItem('modify_cart');
      localStorage.removeItem('modify:shipping-selection');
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
    navigate(ROUTES.ACCOUNT_ORDERS);
    setIsProfileDropdownOpen(false);
  };

  const handleNavigateToAddresses = () => {
    navigate(ROUTES.ACCOUNT_ADDRESSES);
    setIsProfileDropdownOpen(false);
  };

  const handleNavigateToSupport = () => {
    navigate(ROUTES.ACCOUNT_SUPPORT);
    setIsProfileDropdownOpen(false);
  };

  const handleNavigateToPersonalData = () => {
    navigate(ROUTES.ACCOUNT_PERSONAL);
    setIsProfileDropdownOpen(false);
  };

  // Handler para Guia
  const handleNavigateToGuide = () => {
    navigate(ROUTES.ACCOUNT_GUIDE);
    setIsProfileDropdownOpen(false);
  };

  const handleNavigateToAffiliate = () => {
    if (isAffiliateApproved) {
      navigate('/user/affiliate');
    } else if (user) {
      navigate('/user/affiliate/signup');
    } else {
      navigate('/afiliados');
    }
    setIsProfileDropdownOpen(false);
  };

  // Handler de navegação para admin
  const handleNavigateToAdminDashboard = () => {
    navigate(ROUTES.ADMIN);
    setIsProfileDropdownOpen(false);
  };

  // Handlers de navegação para vendedor
  const handleNavigateToSellerDashboard = () => {
    navigate(ROUTES.SELLER);
    setIsProfileDropdownOpen(false);
  };

  const handleNavigateToSellerAnalytics = () => {
    navigate(ROUTES.SELLER_ANALYTICS);
    setIsProfileDropdownOpen(false);
  };

  const handleNavigateToSellerOrders = () => {
    navigate(ROUTES.SELLER_ORDERS);
    setIsProfileDropdownOpen(false);
  };

  const handleNavigateToSellerReviews = () => {
    navigate(ROUTES.SELLER_REVIEWS);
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

  return (
    <header className={s['marketplace-header']} role="banner">

      {/* ── NÍVEL 1: Promo bar — NÃO sticky ── */}
      <div className={s['header-promo-bar']}>
        <div className={s['promo-items']}>
          <div className={s['promo-item']}>
            <FiTruck size={13} />
            Frete grátis acima de R$400
          </div>
          <div className={s['promo-sep']} aria-hidden="true" />
          <div className={s['promo-item']}>
            <FiTag size={13} />
            Cupom BEMVINDO10 — 10% na primeira compra
          </div>
          <div className={s['promo-sep']} aria-hidden="true" />
          <div className={s['promo-item']}>
            <FiShield size={13} />
            Garantia Modify em todas as compras
          </div>
        </div>
      </div>

      {/* Sentinela de 1px — quando sai da viewport, o sticky wrapper ganha sombra */}
      <div ref={sentinelRef} style={{ height: 1, pointerEvents: 'none' }} aria-hidden="true" />

      {/* ── NÍVEIS 2+3: Sticky wrapper ── */}
      <div
        className={`${s['header-sticky-wrapper']}${isStuck ? ` ${s['is-stuck']}` : ''}`}
        data-header-sticky
      >

        {/* ── NÍVEL 2: Linha principal ── */}
        <div className={s['header-main-row']}>

          {/* Esquerda — logo */}
          <div className={s['header-main-left']}>
            <div className={s['marketplace-logo']}>
              <Link to="/" className={s['marketplace-logo-link']} onClick={handleLogoClick}>
                <img
                  src={modifyLogo}
                  alt="MODIFY"
                  className={s['logo-image']}
                  width={110}
                  height={39}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = 'none';
                    const parent = target.parentElement;
                    if (parent && !parent.querySelector('[data-logo-text]')) {
                      const fallback = document.createElement('span');
                      fallback.className = s['logo-text'];
                      fallback.setAttribute('data-logo-text', '');
                      fallback.textContent = 'MODIFY';
                      parent.appendChild(fallback);
                    }
                  }}
                />
              </Link>
            </div>
          </div>

          {/* Centro — barra de busca com autocomplete */}
          <SearchAutocomplete onNavigate={() => setIsMobileMenuOpen(false)} />

          {/* Direita — CTAs + hamburguer */}
          <div className={s['header-main-right']}>
            {/* CTAs — desktop */}
            <div className={s['header-cta-group']}>
            {!user ? (
              /* ── A) Visitante deslogado ── */
              <>
                {/* Botão Vender */}
                <button
                  type="button"
                  className={s['header-btn-sell']}
                  onClick={() => navigate(ROUTES.SELL)}
                >
                  Vender
                </button>

                {/* Divider */}
                <div className={s['header-cta-divider']} aria-hidden="true" />

                {/* Favoritos */}
                <button
                  type="button"
                  className={`${s['header-cta-btn']} ${s['header-cta-btn--desktop-only']}`}
                  onClick={() => openLoginModal('/minha-conta/favoritos')}
                  aria-label="Favoritos"
                >
                  <FiHeart size={20} />
                  <span className={s['cta-label']}>Favoritos</span>
                </button>

                {/* Carrinho */}
                <button
                  type="button"
                  className={`${s['header-cta-btn']} ${s['header-cta-btn--desktop-only']}`}
                  onClick={() => setIsCartOpen(true)}
                  aria-label="Carrinho"
                >
                  <FiShoppingBag size={20} />
                  <span className={s['cta-label']}>Carrinho</span>
                  {totalItems > 0 && (
                    <span className={`${s['header-cta-badge']} ${s['header-cta-badge--peach']}`}>
                      {totalItems > 99 ? '99+' : totalItems}
                    </span>
                  )}
                </button>

                {/* Entrar */}
                <button
                  type="button"
                  className={`${s['header-cta-btn']} ${s['header-cta-btn--desktop-only']}`}
                  onClick={() => openLoginModal()}
                  aria-label="Entrar"
                >
                  <FiUser size={20} />
                  <span className={s['cta-label']}>Entrar</span>
                </button>
              </>
            ) : (
              /* ── B) Comprador logado  C) Vendedor logado (mesmo layout, avatar diferente) ── */
              <>
                {/* Avisos */}
                <button
                  type="button"
                  className={`${s['header-cta-btn']} ${s['header-cta-btn--desktop-only']}`}
                  aria-label="Avisos"
                >
                  <FiBell size={20} />
                  <span className={s['cta-label']}>Avisos</span>
                </button>

                {/* Favoritos — ícone preenchido quando há itens */}
                <Link
                  to="/minha-conta/favoritos"
                  className={`${s['header-cta-btn']} ${s['header-cta-btn--desktop-only']}${wishlistCount > 0 ? ` ${s['header-cta-btn--heart-active']}` : ''}`}
                  aria-label="Favoritos"
                >
                  {wishlistCount > 0 ? (
                    <FiHeart size={20} fill="#e6a57e" stroke="#e6a57e" />
                  ) : (
                    <FiHeart size={20} />
                  )}
                  <span className={s['cta-label']}>Favoritos</span>
                  {wishlistCount > 0 && (
                    <span className={`${s['header-cta-badge']} ${s['header-cta-badge--peach']}`}>
                      {wishlistCount > 99 ? '99+' : wishlistCount}
                    </span>
                  )}
                </Link>

                {/* Carrinho */}
                <button
                  type="button"
                  className={`${s['header-cta-btn']} ${s['header-cta-btn--desktop-only']}`}
                  onClick={() => setIsCartOpen(true)}
                  aria-label="Carrinho"
                >
                  <FiShoppingBag size={20} />
                  <span className={s['cta-label']}>Carrinho</span>
                  {totalItems > 0 && (
                    <span className={`${s['header-cta-badge']} ${s['header-cta-badge--peach']}`}>
                      {totalItems > 99 ? '99+' : totalItems}
                    </span>
                  )}
                </button>

                {/* Divider */}
                <div className={s['header-cta-divider']} aria-hidden="true" />

                {/* Chip de perfil */}
                <div style={{ position: 'relative' }}>
                  <button
                    ref={profileButtonRef}
                    type="button"
                    className={s['header-profile-chip']}
                    onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                    aria-label="Abrir menu do perfil"
                    aria-expanded={isProfileDropdownOpen}
                    aria-haspopup="menu"
                  >
                    {/* Avatar: logo do vendedor (ou ícone fallback), inicial para comprador */}
                    <div className={`${s['header-profile-avatar']}${isSeller ? ` ${s['header-profile-avatar--seller']}` : ''}${isSeller && userData?.profile_image ? ` ${s['header-profile-avatar--logo']}` : ''}`}>
                      {isSeller ? (
                        userData?.profile_image ? (
                          <img src={userData.profile_image} alt={chipName} className={s['header-profile-avatar__img']} width={28} height={28} loading="lazy" decoding="async" />
                        ) : (
                          <FiHome size={14} color="#ffffff" />
                        )
                      ) : (
                        chipInitial
                      )}
                    </div>
                    <span className={s['header-profile-name']}>{chipName}</span>
                    <FiChevronDown
                      size={13}
                      className={`${s['header-profile-chevron']}${isProfileDropdownOpen ? ` ${s['open']}` : ''}`}
                    />
                  </button>

                  {/* Profile Dropdown — mantido sem alterações visuais */}
                  {isProfileDropdownOpen && (
                    <div className={s['profile-dropdown']} ref={dropdownRef}>
                      <div className={s['dropdown-header']}>
                        <h3>Olá, {chipName}</h3>
                      </div>
                      <div className={s['dropdown-menu']}>
                        {isAdmin ? (
                          <>
                            <button className={s['dropdown-item']} onClick={handleNavigateToAdminDashboard}>
                              <FiHome size={18} />
                              <span>Painel admin</span>
                            </button>
                          </>
                        ) : isSeller && sellerSignupIncomplete ? (
                          <>
                            <div className={s['dropdown-incomplete-notice']}>
                              <FiAlertCircle size={16} />
                              <span>
                                {sellerNeedsEmailVerification
                                  ? 'Verifique seu email para continuar'
                                  : 'Conecte o Mercado Pago para finalizar'}
                              </span>
                            </div>
                            <button
                              className={`${s['dropdown-item']} ${s['dropdown-item-resume']}`}
                              onClick={() => { setIsProfileDropdownOpen(false); navigate(sellerResumeUrl); }}
                            >
                              <FiCheckCircle size={18} />
                              <span>Completar cadastro</span>
                            </button>
                          </>
                        ) : isSeller ? (
                          <>
                            <button className={s['dropdown-item']} onClick={handleNavigateToSellerDashboard}>
                              <FiHome size={18} />
                              <span>Início</span>
                            </button>
                            <button className={s['dropdown-item']} onClick={handleNavigateToSellerAnalytics}>
                              <FiBarChart2 size={18} />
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
                            <button className={s['dropdown-item']} onClick={handleNavigateToAffiliate}>
                              <FiTag size={18} />
                              <span>{isAffiliateApproved ? 'Painel de Afiliado' : isAffiliatePending ? 'Afiliado (em analise)' : 'Programa de Afiliados'}</span>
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
              </>
            )}
            </div>

            {/* Ícones mobile — visíveis apenas em ≤1024px (ao lado do hamburguer) */}
            <div className={s['header-mobile-icons']}>
              <Link
                to={user ? '/minha-conta/favoritos' : '#'}
                className={s['header-mobile-icon-btn']}
                onClick={e => { if (!user) { e.preventDefault(); openLoginModal('/minha-conta/favoritos'); } }}
                aria-label="Favoritos"
              >
                {wishlistCount > 0 ? (
                  <FiHeart size={22} fill="#e6a57e" stroke="#e6a57e" />
                ) : (
                  <FiHeart size={22} />
                )}
                {wishlistCount > 0 && (
                  <span className={`${s['header-cta-badge']} ${s['header-cta-badge--peach']}`}>
                    {wishlistCount > 99 ? '99+' : wishlistCount}
                  </span>
                )}
              </Link>
              <button
                type="button"
                className={s['header-mobile-icon-btn']}
                onClick={() => setIsCartOpen(true)}
                aria-label="Carrinho"
              >
                <FiShoppingBag size={22} />
                {totalItems > 0 && (
                  <span className={`${s['header-cta-badge']} ${s['header-cta-badge--peach']}`}>
                    {totalItems > 99 ? '99+' : totalItems}
                  </span>
                )}
              </button>
            </div>

            {/* Hamburguer — visível apenas em ≤1024px */}
            <button
              type="button"
              className={s['header-hamburger']}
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
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6L6 18M6 6l12 12"/>
                </svg>
              </button>
            </div>
            <div className={s['header-drawer-body']}>
              {!user ? (
                <>
                  {/* CTAs compactos */}
                  <div className={s['header-drawer-cta-row']}>
                    <button
                      className={`${s['header-drawer-cta']} ${s['header-drawer-cta--enter']}`}
                      onClick={() => { setIsMobileMenuOpen(false); openLoginModal(); }}
                    >
                      Entrar
                    </button>
                    <button
                      className={`${s['header-drawer-cta']} ${s['header-drawer-cta--sell']}`}
                      onClick={() => { setIsMobileMenuOpen(false); navigate(ROUTES.SELL); }}
                    >
                      Vender
                    </button>
                  </div>

                  {/* Navegação */}
                  <p className={s['header-drawer-section-label']}>Explorar</p>
                  <button className={s['header-drawer-nav-item']} onClick={() => { setIsMobileMenuOpen(false); navigate('/moda-masculina'); }}>
                    <BsGenderMale size={15} /><span>Masculino</span><FiChevronDown size={14} className={s['header-drawer-nav-chevron']} />
                  </button>
                  <button className={s['header-drawer-nav-item']} onClick={() => { setIsMobileMenuOpen(false); navigate('/moda-feminina'); }}>
                    <BsGenderFemale size={15} /><span>Feminino</span><FiChevronDown size={14} className={s['header-drawer-nav-chevron']} />
                  </button>
                  <button className={s['header-drawer-nav-item']} onClick={() => { setIsMobileMenuOpen(false); navigate(`${ROUTES.NEWS}`); }}>
                    <FiStar size={15} /><span>Recomendados</span><FiChevronDown size={14} className={s['header-drawer-nav-chevron']} />
                  </button>
                  <button className={s['header-drawer-nav-item']} onClick={() => { setIsMobileMenuOpen(false); navigate(`${ROUTES.PROMOTIONS}`); }}>
                    <FiZap size={15} /><span>Promoções</span><FiChevronDown size={14} className={s['header-drawer-nav-chevron']} />
                  </button>
                  <button className={s['header-drawer-nav-item']} onClick={() => { setIsMobileMenuOpen(false); navigate(ROUTES.STORES); }}>
                    <FiUser size={15} /><span>Lojas</span><FiChevronDown size={14} className={s['header-drawer-nav-chevron']} />
                  </button>
                </>
              ) : (
                <>
                  <div className={s['header-drawer-user']}>Olá, {chipName}</div>
                  {isAdmin && (
                    <button className={s['header-drawer-item']} onClick={() => { setIsMobileMenuOpen(false); handleNavigateToAdminDashboard(); }}>
                      <FiHome size={20} /> Painel admin
                    </button>
                  )}
                  {isSeller && sellerSignupIncomplete && (
                    <>
                      <div className={s['drawer-incomplete-notice']}>
                        <FiAlertCircle size={16} />
                        <span>
                          {sellerNeedsEmailVerification
                            ? 'Verifique seu email para continuar'
                            : 'Conecte o Mercado Pago para finalizar'}
                        </span>
                      </div>
                      <button
                        className={`${s['header-drawer-item']} ${s['header-drawer-item--resume']}`}
                        onClick={() => { setIsMobileMenuOpen(false); navigate(sellerResumeUrl); }}
                      >
                        <FiCheckCircle size={20} /> Completar cadastro
                      </button>
                    </>
                  )}
                  {isSeller && !sellerSignupIncomplete && (
                    <>
                      <button className={s['header-drawer-item']} onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSellerDashboard(); }}>
                        <FiHome size={20} /> Início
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
                      <button className={s['header-drawer-item']} onClick={() => { setIsMobileMenuOpen(false); handleNavigateToAffiliate(); }}>
                        <FiTag size={20} /> {isAffiliateApproved ? 'Painel de Afiliado' : isAffiliatePending ? 'Afiliado (em analise)' : 'Programa de Afiliados'}
                      </button>
                    </>
                  )}
                  <button className={`${s['header-drawer-item']} ${s['logout']}`} onClick={() => { setIsMobileMenuOpen(false); handleLogout(); }}>
                    <FiLogOut size={20} /> Sair
                  </button>
                </>
              )}
            </div>
          </div>
        </>,
        document.body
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
