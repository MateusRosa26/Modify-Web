import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@hooks/auth';
import { supabase } from '@lib/supabase';

interface UserProtectedRouteProps {
  children: React.ReactNode;
}

export const UserProtectedRoute: React.FC<UserProtectedRouteProps> = ({ children }) => {
  const { user, loading } = useAuth();
  const [isUser, setIsUser] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const checkUserType = async () => {
      if (loading) {
        return;
      }

      if (!user) {
        setIsUser(false);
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
          setIsUser(false);
          setChecking(false);
          return;
        }

        // Permitir acesso se não for SELLER (usuário comum ou outro tipo)
        setIsUser(userData?.user_type !== 'SELLER');
      } catch (error) {
        console.error('❌ Erro ao verificar tipo de usuário:', error);
        setIsUser(false);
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
    // Usuário é SELLER, redirecionar para dashboard do vendedor
    return <Navigate to="/area-do-vendedor" replace />;
  }

  return <>{children}</>;
};

