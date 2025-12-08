import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../hooks/auth/useAuth';
import { supabase } from '../../lib/supabase';

interface SellerProtectedRouteProps {
  children: React.ReactNode;
}

export const SellerProtectedRoute: React.FC<SellerProtectedRouteProps> = ({ children }) => {
  const { user, loading } = useAuth();
  const [isSeller, setIsSeller] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const checkUserType = async () => {
      if (loading) {
        return;
      }

      if (!user) {
        setIsSeller(false);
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
          setIsSeller(false);
          setChecking(false);
          return;
        }

        setIsSeller(userData?.user_type === 'SELLER');
      } catch (error) {
        console.error('❌ Erro ao verificar tipo de usuário:', error);
        setIsSeller(false);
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

  if (!isSeller) {
    // Usuário não é SELLER, redirecionar para home
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

