import React, { useState, useCallback } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ROUTES } from '@constants/routes';
import { FiHome, FiShoppingBag, FiLogOut, FiPackage, FiUsers, FiUser, FiTag, FiShare2, FiBarChart2, FiCalendar, FiBell } from 'react-icons/fi';
import modifyLogo from '@assets/Logos/LOGO_MODIFAY_FINAL.png';
import { supabase } from '@lib/supabase';
import { AlertModal } from '@components/common/AlertModal';
import s from './AdminLayout.module.css';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const navigate = useNavigate();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const handleLogout = useCallback(async () => {
    setShowLogoutConfirm(false);
    try {
      await supabase.auth.signOut({ scope: 'local' });
      const keys = Object.keys(localStorage);
      keys.forEach(key => {
        if (key.includes('supabase') || key.includes('sb-')) localStorage.removeItem(key);
      });
      // Cart cleanup (server-authoritative — local cache must go)
      localStorage.removeItem('modify_cart');
      localStorage.removeItem('modify:shipping-selection');
      sessionStorage.clear();
      navigate(ROUTES.HOME);
      setTimeout(() => window.location.reload(), 100);
    } catch (error) {
      console.error('Erro ao fazer logout:', error);
      navigate(ROUTES.HOME);
    }
  }, [navigate]);

  return (
    <>
      <Helmet>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className={s['admin-layout']}>
      <aside className={s['admin-sidebar']}>
        <div className={s['admin-sidebar-header']}>
          <button
            type="button"
            className={s['admin-sidebar-logo-btn']}
            onClick={() => navigate(ROUTES.HOME)}
            title="Voltar ao site"
          >
            <img src={modifyLogo} alt="Modify" className={s['admin-sidebar-logo']} />
          </button>
          <span className={s['admin-sidebar-title']}>Admin</span>
        </div>
        <nav className={s['admin-sidebar-nav']}>
          <NavLink
            to={ROUTES.ADMIN}
            className={({ isActive }) => `${s['admin-sidebar-link']}${isActive ? ` ${s.active}` : ''}`}
          >
            <FiHome size={20} />
            <span>Dashboard</span>
          </NavLink>
          <NavLink
            to={ROUTES.ADMIN_PRODUCTS}
            className={({ isActive }) => `${s['admin-sidebar-link']}${isActive ? ` ${s.active}` : ''}`}
          >
            <FiPackage size={20} />
            <span>Produtos</span>
          </NavLink>
          <NavLink
            to={ROUTES.ADMIN_SALES}
            className={({ isActive }) => `${s['admin-sidebar-link']}${isActive ? ` ${s.active}` : ''}`}
          >
            <FiShoppingBag size={20} />
            <span>Vendas</span>
          </NavLink>
          <NavLink
            to={ROUTES.ADMIN_SELLERS}
            className={({ isActive }) => `${s['admin-sidebar-link']}${isActive ? ` ${s.active}` : ''}`}
          >
            <FiUsers size={20} />
            <span>Vendedores</span>
          </NavLink>
          <NavLink
            to={ROUTES.ADMIN_USERS}
            className={({ isActive }) => `${s['admin-sidebar-link']}${isActive ? ` ${s.active}` : ''}`}
          >
            <FiUser size={20} />
            <span>Usuários</span>
          </NavLink>
          <NavLink
            to={ROUTES.ADMIN_COUPONS}
            className={({ isActive }) => `${s['admin-sidebar-link']}${isActive ? ` ${s.active}` : ''}`}
          >
            <FiTag size={20} />
            <span>Cupons</span>
          </NavLink>
          <NavLink
            to={ROUTES.ADMIN_ANALYTICS}
            className={({ isActive }) => `${s['admin-sidebar-link']}${isActive ? ` ${s.active}` : ''}`}
          >
            <FiBarChart2 size={20} />
            <span>Analytics</span>
          </NavLink>
          <NavLink
            to={ROUTES.ADMIN_AFFILIATES}
            className={({ isActive }) => `${s['admin-sidebar-link']}${isActive ? ` ${s.active}` : ''}`}
          >
            <FiShare2 size={20} />
            <span>Afiliados</span>
          </NavLink>
          <NavLink
            to="/admin/campanhas"
            className={({ isActive }) => `${s['admin-sidebar-link']}${isActive ? ` ${s.active}` : ''}`}
          >
            <FiCalendar size={20} />
            <span>Campanhas</span>
          </NavLink>
          <NavLink
            to={ROUTES.ADMIN_NOTIFICATIONS}
            className={({ isActive }) => `${s['admin-sidebar-link']}${isActive ? ` ${s.active}` : ''}`}
          >
            <FiBell size={20} />
            <span>Notificações</span>
          </NavLink>
        </nav>
        <div className={s['admin-sidebar-footer']}>
          <button
            type="button"
            className={`${s['admin-sidebar-link']} ${s['admin-sidebar-logout']}`}
            onClick={() => setShowLogoutConfirm(true)}
          >
            <FiLogOut size={20} />
            <span>Sair</span>
          </button>
        </div>
      </aside>
      <main className={s['admin-main']}>
        {children}
      </main>
    </div>

    <AlertModal
      isOpen={showLogoutConfirm}
      type="warning"
      title="Sair da área admin"
      message="Tem certeza que deseja sair da sua conta?"
      onClose={() => setShowLogoutConfirm(false)}
      buttonText="Sair"
      onAction={handleLogout}
      secondaryButtonText="Cancelar"
      onSecondaryAction={() => setShowLogoutConfirm(false)}
    />
    </>
  );
};
