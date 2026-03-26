import React, { useState, useCallback } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ROUTES } from '@constants/routes';
import { FiHome, FiShoppingBag, FiLogOut, FiPackage, FiUsers, FiUser, FiTag } from 'react-icons/fi';
import modifyLogo from '@assets/Logos/LOGO_MODIFAY_FINAL.png';
import { supabase } from '@lib/supabase';
import { AlertModal } from '@components/common/AlertModal';
import './AdminLayout.css';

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
      <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-header">
          <button
            type="button"
            className="admin-sidebar-logo-btn"
            onClick={() => navigate(ROUTES.HOME)}
            title="Voltar ao site"
          >
            <img src={modifyLogo} alt="Modify" className="admin-sidebar-logo" />
          </button>
          <span className="admin-sidebar-title">Admin</span>
        </div>
        <nav className="admin-sidebar-nav">
          <NavLink
            to={ROUTES.ADMIN_DASHBOARD}
            className={({ isActive }) => `admin-sidebar-link${isActive ? ' active' : ''}`}
          >
            <FiHome size={20} />
            <span>Dashboard</span>
          </NavLink>
          <NavLink
            to={ROUTES.ADMIN_PRODUCTS}
            className={({ isActive }) => `admin-sidebar-link${isActive ? ' active' : ''}`}
          >
            <FiPackage size={20} />
            <span>Produtos</span>
          </NavLink>
          <NavLink
            to={ROUTES.ADMIN_SALES}
            className={({ isActive }) => `admin-sidebar-link${isActive ? ' active' : ''}`}
          >
            <FiShoppingBag size={20} />
            <span>Vendas</span>
          </NavLink>
          <NavLink
            to={ROUTES.ADMIN_SELLERS}
            className={({ isActive }) => `admin-sidebar-link${isActive ? ' active' : ''}`}
          >
            <FiUsers size={20} />
            <span>Vendedores</span>
          </NavLink>
          <NavLink
            to={ROUTES.ADMIN_USERS}
            className={({ isActive }) => `admin-sidebar-link${isActive ? ' active' : ''}`}
          >
            <FiUser size={20} />
            <span>Usuários</span>
          </NavLink>
          <NavLink
            to={ROUTES.ADMIN_COUPONS}
            className={({ isActive }) => `admin-sidebar-link${isActive ? ' active' : ''}`}
          >
            <FiTag size={20} />
            <span>Cupons</span>
          </NavLink>
        </nav>
        <div className="admin-sidebar-footer">
          <button
            type="button"
            className="admin-sidebar-link admin-sidebar-logout"
            onClick={() => setShowLogoutConfirm(true)}
          >
            <FiLogOut size={20} />
            <span>Sair</span>
          </button>
        </div>
      </aside>
      <main className="admin-main">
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
