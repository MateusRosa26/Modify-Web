import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@hooks/auth';
import { supabase } from '@lib/supabase';
import { ROUTES } from '@constants/routes';

interface UserProtectedRouteProps {
  children: React.ReactNode;
}

export const UserProtectedRoute: React.FC<UserProtectedRouteProps> = ({ children }) => {
  const { user, loading } = useAuth();
  const [userType, setUserType] = useState<string | null>(null);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const checkUserType = async () => {
      if (loading) return;
      if (!user) {
        setUserType(null);
        setChecking(false);
        return;
      }

      try {
        const { data: userData, error } = await supabase
          .from('users')
          .select('user_type, is_email_verified')
          .eq('id', user.id)
          .maybeSingle();

        if (error) {
          console.error('❌ Erro ao verificar tipo de usuário:', error);
          setUserType(null);
          setChecking(false);
          return;
        }

        setUserType(userData?.user_type ?? null);
        setNeedsEmailVerification(
          userData?.user_type === 'CLIENT' && userData?.is_email_verified === false
        );
      } catch (error) {
        console.error('❌ Erro ao verificar tipo de usuário:', error);
        setUserType(null);
      } finally {
        setChecking(false);
      }
    };

    checkUserType();
  }, [user, loading]);

  // user_type nulo é tratado como cliente (consistente com LoginPage.tsx:69 e
  // redirect-after-login.ts). Evita lockout de usuários antigos sem user_type
  // populado, que conseguem fazer checkout mas eram bloqueados aqui.
  const isUser = userType === 'CLIENT' || !userType;

  if (loading || checking) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh'
      }}>
        <p>Carregando...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (!isUser) {
    if (userType === 'ADMIN') return <Navigate to={ROUTES.ADMIN} replace />;
    if (userType === 'SELLER') return <Navigate to={ROUTES.SELLER} replace />;
    return <Navigate to={ROUTES.HOME} replace />;
  }

  if (needsEmailVerification) {
    return <Navigate to={ROUTES.SIGNUP_VERIFY} replace />;
  }

  return <>{children}</>;
};

