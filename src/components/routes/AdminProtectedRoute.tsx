import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@hooks/auth';
import { supabase } from '@lib/supabase';
import { ROUTES } from '@constants/routes';

interface AdminProtectedRouteProps {
  children: React.ReactNode;
}

export const AdminProtectedRoute: React.FC<AdminProtectedRouteProps> = ({ children }) => {
  const { user, loading } = useAuth();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const checkUserType = async () => {
      if (loading) {
        return;
      }

      if (!user) {
        setIsAdmin(false);
        setChecking(false);
        return;
      }

      try {
        const { data: userData, error } = await supabase
          .from('users')
          .select('user_type')
          .eq('id', user.id)
          .single();

        if (error) {
          console.error('❌ Erro ao verificar tipo de usuário:', error);
          setIsAdmin(false);
          setChecking(false);
          return;
        }

        setIsAdmin(userData?.user_type === 'ADMIN');
      } catch (error) {
        console.error('❌ Erro ao verificar tipo de usuário:', error);
        setIsAdmin(false);
      } finally {
        setChecking(false);
      }
    };

    checkUserType();
  }, [user, loading]);

  if (loading || checking) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
      }}>
        <p>Carregando...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={ROUTES.USER_LOGIN} replace />;
  }

  if (!isAdmin) {
    return <Navigate to={ROUTES.HOME} replace />;
  }

  return <>{children}</>;
};
