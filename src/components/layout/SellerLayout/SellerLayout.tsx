import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { supabase } from '@lib/supabase';
import { hasValidPaymentCredentials } from '@utils/auth/check-payment-credentials';
import { SellerSidebar } from '../SellerSidebar';
import { FiMenu, FiX } from 'react-icons/fi';
import s from './SellerLayout.module.css';

interface SellerLayoutProps {
  children: React.ReactNode;
}

export const SellerLayout: React.FC<SellerLayoutProps> = ({ children }) => {
  const navigate = useNavigate();
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Verificar se Mercado Pago está conectado
  useEffect(() => {
    const checkMercadoPagoConnection = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
          console.log('⚠️ Usuário não autenticado, redirecionando para home...');
          navigate('/', { replace: true });
          return;
        }

        // Buscar dados do usuário
        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('user_type, is_email_verified, mp_connected')
          .eq('id', user.id)
          .single();

        if (userError) {
          console.error('❌ Erro ao buscar dados do usuário:', userError);
          setIsCheckingAuth(false);
          return;
        }

        // Verificar se é vendedor
        if (userData?.user_type !== 'SELLER') {
          console.log('⚠️ Usuário não é SELLER, redirecionando para home...');
          navigate('/', { replace: true });
          return;
        }

        // Verificar se email está verificado
        if (!userData.is_email_verified) {
          console.log('⚠️ Email não verificado, redirecionando para verificação...');
          navigate('/seller/verify-email', { replace: true });
          return;
        }

        // Verificar se tem payment credentials válidas
        const hasValidCredentials = await hasValidPaymentCredentials(user.id);

        if (!hasValidCredentials) {
          console.log('⚠️ Não tem payment credentials válidas, redirecionando para vinculação...');
          navigate('/seller/signup?step=3', { replace: true });
          return;
        }

        setIsCheckingAuth(false);
      } catch (error) {
        console.error('❌ Erro ao verificar conexão MP:', error);
        setIsCheckingAuth(false);
      }
    };

    checkMercadoPagoConnection();
  }, [navigate]);

  // Mostrar loading enquanto verifica autenticação
  if (isCheckingAuth) {
    return (
      <div className={s['seller-layout-loading']}>
        <div className={s['loading-spinner']}></div>
        <h2>Verificando conexão...</h2>
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className={s['seller-layout']}>
      {/* Mobile Header with Hamburger */}
      <header className={s['seller-mobile-header']}>
        <button
          className={s['mobile-menu-toggle']}
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          aria-label="Toggle menu"
        >
          {isSidebarOpen ? <FiX size={24} /> : <FiMenu size={24} />}
        </button>
        <h1 className={s['mobile-header-title']}>MODIFY</h1>
        <div className={s['mobile-header-spacer']}></div>
      </header>

      {/* Overlay for mobile */}
      {isSidebarOpen && (
        <div
          className={s['sidebar-overlay']}
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <SellerSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />
      <main className={s['seller-main-content']}>
        {children}
      </main>
    </div>
    </>
  );
};


