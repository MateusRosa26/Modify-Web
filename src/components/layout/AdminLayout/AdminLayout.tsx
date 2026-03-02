import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ROUTES } from '@constants/routes';
import { FiHome, FiShoppingBag, FiLogOut } from 'react-icons/fi';
import modifyLogo from '@assets/Logos/LOGO_MODIFAY_FINAL.png';
import { supabase } from '@lib/supabase';
import './AdminLayout.css';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const navigate = useNavigate();

  const handleLogout = async () => {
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
  };

  return (
    <>
      <Helmet>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-header">
          <img src={modifyLogo} alt="Modify" className="admin-sidebar-logo" />
          <span className="admin-sidebar-title">Admin</span>
        </div>
        <nav className="admin-sidebar-nav">
          <Link
            to={ROUTES.ADMIN_DASHBOARD}
            className="admin-sidebar-link"
          >
            <FiHome size={20} />
            <span>Dashboard</span>
          </Link>
          <Link
            to={ROUTES.ADMIN_SALES}
            className="admin-sidebar-link"
          >
            <FiShoppingBag size={20} />
            <span>Vendas</span>
          </Link>
        </nav>
        <div className="admin-sidebar-footer">
          <button type="button" className="admin-sidebar-link admin-sidebar-logout" onClick={handleLogout}>
            <FiLogOut size={20} />
            <span>Sair</span>
          </button>
        </div>
      </aside>
      <main className="admin-main">
        {children}
      </main>
    </div>
    </>
  );
};
